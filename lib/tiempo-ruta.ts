// El tiempo a lo largo de toda la ruta, a la hora a la que el grupo pasará por cada sitio, contando las paradas
// (pedido por el dueño el 5/12/2026). Se reparten unos puntos por el trazado (cada 20-35 km), se calcula a qué hora se
// llega a cada uno desde la hora de salida —rodando a una media y sumando lo que se tarda en desayunar, en el café, en
// repostar o en comer— y se le pide a Open-Meteo el tiempo de todos de una vez (gratis, sin clave: regla de la hucha).
// A Open-Meteo solo le llegan coordenadas del trazado y el día; nada de las personas. Si no contesta, no sale nada.

import { isoAFechaLocal, ZONA } from "@/lib/formato";
import type { Punto } from "@/lib/gpx";
import { nombreDelTiempo } from "@/lib/tiempo";

const DIRECCION = process.env.JAURIA_TIEMPO_URL || "https://api.open-meteo.com/v1/forecast";
const DIAS_DE_PREVISION = 14;
const ESPERA_MS = 3000;

/** Media rodando de un grupo en moto por carreteras de curvas, sin contar paradas (km/h). */
export const VELOCIDAD_MEDIA = 60;
/** Para fiarse de la hora de vuelta: fuera de esto, la hora de vuelta no cuadra con la ruta y las paradas. */
const VELOCIDAD_MINIMA = 30;
const VELOCIDAD_MAXIMA = 100;

export const TIPOS_DE_PARADA = [
  { tipo: "desayuno", nombre: "Desayuno", minutos: 45, icono: "☕" },
  { tipo: "cafe", nombre: "Café", minutos: 20, icono: "☕" },
  { tipo: "repostaje", nombre: "Repostaje", minutos: 15, icono: "⛽" },
  { tipo: "comida", nombre: "Comida", minutos: 90, icono: "🍽️" },
] as const;
export type TipoDeParada = (typeof TIPOS_DE_PARADA)[number]["tipo"];
export const MAXIMO_DE_PARADAS = 4;

export type Parada = {
  tipo: TipoDeParada;
  /** Km desde la salida. */
  km: number;
  minutos: number;
  sitio: string | null;
  /** La calcula la app (nadie la ha puesto): se dice «más o menos». */
  estimada?: boolean;
};

export const datosDeParada = (tipo: TipoDeParada) => TIPOS_DE_PARADA.find((t) => t.tipo === tipo)!;

/** Las paradas guardadas en la salida (`salidas.paradas`), ordenadas por km. Lo que no tenga forma, fuera. */
export function leerParadas(valor: unknown): Parada[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .filter(
      (p): p is Parada =>
        typeof p === "object" &&
        p !== null &&
        TIPOS_DE_PARADA.some((t) => t.tipo === (p as Parada).tipo) &&
        typeof (p as Parada).km === "number" &&
        typeof (p as Parada).minutos === "number",
    )
    .map((p) => ({ tipo: p.tipo, km: p.km, minutos: p.minutos, sitio: typeof p.sitio === "string" && p.sitio.trim() ? p.sitio.trim() : null }))
    .slice(0, MAXIMO_DE_PARADAS)
    .sort((a, b) => a.km - b.km);
}

export type PuntoDelTiempo = {
  /** «Salida», «Km 45», «Llegada», «Vuelta al inicio» o el de la parada («Desayuno»). */
  nombre: string;
  km: number;
  lat: number;
  lon: number;
  /** Cuándo se llega ahí (ISO). */
  llegada: string;
  /** «10:45», en hora peninsular. */
  hora: string;
  /** En una parada: a qué hora se vuelve a la moto. */
  hasta: string | null;
  parada: Parada | null;
  temperatura: number;
  /** Sensación térmica (con el viento, que en moto se nota). */
  sensacion: number | null;
  /** Probabilidad de lluvia (0-100). */
  lluvia: number | null;
  /** Litros por m² esa hora. */
  litros: number | null;
  codigo: number;
  /** km/h. */
  viento: number | null;
  rachas: number | null;
  /** Metros sobre el mar del punto (lo da Open-Meteo). */
  altitud: number | null;
};

export type AvisoDelTiempo = { tipo: "lluvia" | "tormenta" | "nieve" | "frio" | "calor" | "viento" | "niebla"; texto: string };

export type TiempoDeRuta = {
  puntos: PuntoDelTiempo[];
  avisos: AvisoDelTiempo[];
  /** La media rodando que se ha usado (km/h). */
  velocidad: number;
  /** Si la media sale de la hora de vuelta que puso quien organiza. */
  conHoraDeVuelta: boolean;
  kmTotales: number;
  /** Hora de llegada calculada, «17:40». */
  llegada: string;
  /** Minutos parados en total. */
  minutosParados: number;
};

const rad = (g: number) => (g * Math.PI) / 180;
function distancia([lat1, lon1]: Punto, [lat2, lon2]: Punto) {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** El trazado con los km acumulados, para sacar el punto exacto a unos km cualesquiera. */
export function medirRuta(ruta: Punto[]) {
  const acumulado = [0];
  for (let i = 1; i < ruta.length; i++) acumulado.push(acumulado[i - 1]! + distancia(ruta[i - 1]!, ruta[i]!));
  const total = acumulado[acumulado.length - 1]!;
  const puntoEn = (km: number): Punto => {
    if (km <= 0) return ruta[0]!;
    if (km >= total) return ruta[ruta.length - 1]!;
    let j = 1;
    while (j < acumulado.length - 1 && acumulado[j]! < km) j++;
    const [a, b] = [ruta[j - 1]!, ruta[j]!];
    const largo = acumulado[j]! - acumulado[j - 1]!;
    const f = largo > 0 ? Math.min(1, Math.max(0, (km - acumulado[j - 1]!) / largo)) : 0;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  return { total, puntoEn };
}

/** Los km donde se mira el tiempo: la salida, la llegada y, entre medias, uno cada 20-35 km (como mucho 8 en total). */
export function kmDeControl(total: number): number[] {
  if (total < 1) return [0];
  const tramos = Math.min(7, Math.max(1, Math.round(total / 30)));
  return Array.from({ length: tramos + 1 }, (_, t) => Math.round((total * t) / tramos));
}

/**
 * La hora de vuelta que escribió quien organiza («18:30», «sobre las 18 h», «a las 6 y media»…), como instante del
 * mismo día de la salida. `null` si no se entiende o queda antes de salir.
 */
export function horaDeVuelta(texto: string | null, salidaIso: string): Date | null {
  if (!texto) return null;
  const m = /(\d{1,2})\s*(?:[:.h]\s*(\d{2})|\s*(?:h\b|horas?\b))|\blas\s+(\d{1,2})\b/i.exec(texto);
  if (!m) return null;
  let h = Number(m[1] ?? m[3]);
  const min = Number(m[2] ?? (/y media/i.test(texto) ? 30 : 0));
  if (!(h >= 0 && h <= 23 && min >= 0 && min <= 59)) return null;
  const local = isoAFechaLocal(salidaIso, ZONA);
  // «A las 6» después de salir a las 9 de la mañana es por la tarde.
  if (h < 12 && h <= Number(local.slice(11, 13))) h += 12;
  // El desfase de hora peninsular de ese día sale de la propia salida, que es el mismo día.
  const desfase = Date.parse(`${local}:00Z`) - Date.parse(salidaIso);
  const vuelta = new Date(Date.parse(`${local.slice(0, 10)}T${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}:00Z`) - desfase);
  return vuelta.getTime() > Date.parse(salidaIso) ? vuelta : null;
}

const HORA = 3_600_000;
const MINUTO = 60_000;

/** Minutos del día en hora peninsular de un instante (9:30 → 570). */
const minutosDelDia = (instante: number) => {
  const l = isoAFechaLocal(new Date(instante).toISOString(), ZONA);
  return Number(l.slice(11, 13)) * 60 + Number(l.slice(14, 16));
};

/**
 * El plan de la ruta: la media rodando y las paradas (las que puso quien organiza y, si faltan, las que tocan por la
 * hora: desayuno si se sale temprano y la ruta es larga, comida si a las dos se sigue rodando).
 */
export function planDeRuta({
  total,
  salidaIso,
  paradas,
  vuelta,
  comida,
}: {
  total: number;
  salidaIso: string;
  paradas: Parada[];
  vuelta: string | null;
  /** Lo que se escribió en «Dónde se come», para ponerle nombre a la comida si no hay parada de comida. */
  comida: string | null;
}): { velocidad: number; conHoraDeVuelta: boolean; paradas: Parada[] } {
  const inicio = Date.parse(salidaIso);
  const vueltaEn = horaDeVuelta(vuelta, salidaIso);
  const lista: Parada[] = paradas.filter((p) => p.km <= total + 1).map((p) => ({ ...p, km: Math.min(p.km, Math.floor(total)) }));

  const calcular = (todas: Parada[]) => {
    const parado = todas.reduce((s, p) => s + p.minutos, 0);
    const media = vueltaEn ? total / ((vueltaEn.getTime() - inicio - parado * MINUTO) / HORA) : null;
    const conHoraDeVuelta = media !== null && media >= VELOCIDAD_MINIMA && media <= VELOCIDAD_MAXIMA;
    return { velocidad: conHoraDeVuelta ? media! : VELOCIDAD_MEDIA, conHoraDeVuelta };
  };

  // Desayuno: si nadie ha puesto paradas, se sale antes de las 9:30 y la ruta pasa de 120 km, a la hora y cuarto.
  let { velocidad } = calcular(lista);
  if (!paradas.length && minutosDelDia(inicio) < 9 * 60 + 30 && total >= 120) {
    lista.push({ tipo: "desayuno", km: Math.round(Math.min(velocidad * 1.25, total * 0.4)), minutos: 40, sitio: null, estimada: true });
    ({ velocidad } = calcular(lista));
  }
  // Comida: si no hay parada de comida y a las 14:00 aún se está rodando, se come donde se esté a esa hora.
  if (!lista.some((p) => p.tipo === "comida")) {
    const antes = lista.reduce((s, p) => s + p.minutos, 0);
    const fin = inicio + (total / velocidad) * HORA + antes * MINUTO;
    const minutosHastaLasDos = 14 * 60 - minutosDelDia(inicio);
    if (minutosHastaLasDos > 30 && fin > inicio + (minutosHastaLasDos + 30) * MINUTO) {
      const km = Math.round(Math.min(total - 5, Math.max(10, kmA(inicio + minutosHastaLasDos * MINUTO, inicio, velocidad, lista))));
      const sitio = comida?.trim() ? comida.trim().slice(0, 60) : null;
      lista.push({ tipo: "comida", km, minutos: 90, sitio, estimada: true });
    }
  }
  lista.sort((a, b) => a.km - b.km);
  return { ...calcular(lista), paradas: lista };
}

/** Por qué km se va a una hora, rodando a la media y contando las paradas de antes. */
function kmA(instante: number, inicio: number, velocidad: number, paradas: Parada[]): number {
  let t = inicio;
  let km = 0;
  for (const p of [...paradas].sort((a, b) => a.km - b.km)) {
    const llega = t + ((p.km - km) / velocidad) * HORA;
    if (llega >= instante) break;
    t = llega + p.minutos * MINUTO;
    km = p.km;
    if (t >= instante) return km;
  }
  return km + ((instante - t) / HORA) * velocidad;
}

/** Cuándo se llega a unos km: rodando a la media y sumando las paradas que quedan antes. */
export function llegadaA(km: number, salidaIso: string, velocidad: number, paradas: Parada[]): number {
  const parado = paradas.filter((p) => p.km < km).reduce((s, p) => s + p.minutos, 0);
  return Date.parse(salidaIso) + (km / velocidad) * HORA + parado * MINUTO;
}

type Horas = {
  time?: string[];
  temperature_2m?: (number | null)[];
  apparent_temperature?: (number | null)[];
  precipitation_probability?: (number | null)[];
  precipitation?: (number | null)[];
  weather_code?: (number | null)[];
  wind_speed_10m?: (number | null)[];
  wind_gusts_10m?: (number | null)[];
};
export type LugarDelTiempo = { elevation?: number; hourly?: Horas };

const numero = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
const horaLocal = (instante: number) => isoAFechaLocal(new Date(instante).toISOString(), ZONA).slice(11, 16);

/** La hora en punto más cercana a un instante, como la escribe Open-Meteo con `timezone` («2026-12-11T11:00»). */
function horaRedonda(instante: number) {
  return `${isoAFechaLocal(new Date(Math.round(instante / HORA) * HORA).toISOString(), ZONA).slice(0, 13)}:00`;
}

export type SitioDeControl = { punto: Punto; km: number; parada: Parada | null };

/** Los sitios donde se mira el tiempo: los de control y las paradas (sin un control pegado a una parada). */
export function sitiosDeControl(ruta: Punto[], paradas: Parada[]): SitioDeControl[] {
  const { total, puntoEn } = medirRuta(ruta);
  const control = kmDeControl(total);
  const sitios: SitioDeControl[] = control
    .filter((km, i) => i === 0 || i === control.length - 1 || !paradas.some((p) => Math.abs(p.km - km) < 10))
    .map((km) => ({ punto: puntoEn(km), km, parada: null }));
  for (const p of paradas) sitios.push({ punto: puntoEn(p.km), km: p.km, parada: p });
  // A igualdad de km, primero el control (se llega) y luego la parada.
  return sitios.sort((a, b) => a.km - b.km || (a.parada ? 1 : 0) - (b.parada ? 1 : 0));
}

/** Lo que dice Open-Meteo, en nuestros sitios y con avisos (exportada para probarla sin red). `lugares`, en el orden de `sitios`. */
export function leerTiempoDeRuta(
  lugares: LugarDelTiempo[],
  sitios: SitioDeControl[],
  salidaIso: string,
  plan: { velocidad: number; conHoraDeVuelta: boolean; paradas: Parada[] },
  cierra: boolean,
): TiempoDeRuta | null {
  const ultimoKm = Math.max(...sitios.map((s) => s.km));
  const puntos: PuntoDelTiempo[] = [];
  sitios.forEach(({ punto, km, parada }, i) => {
    const h = lugares[i]?.hourly;
    if (!h?.time) return;
    const llega = llegadaA(km, salidaIso, plan.velocidad, plan.paradas);
    // En una parada, el tiempo de mitad de la parada (es cuando se está ahí).
    const k = h.time.indexOf(horaRedonda(parada ? llega + (parada.minutos / 2) * MINUTO : llega));
    const temperatura = numero(h.temperature_2m?.[k]);
    const codigo = numero(h.weather_code?.[k]);
    if (k < 0 || temperatura === null || codigo === null) return;
    const nombre = parada ? datosDeParada(parada.tipo).nombre : km === 0 ? "Salida" : km === ultimoKm ? (cierra ? "Vuelta al inicio" : "Llegada") : `Km ${km}`;
    puntos.push({
      nombre,
      km,
      lat: punto[0],
      lon: punto[1],
      llegada: new Date(llega).toISOString(),
      hora: horaLocal(llega),
      hasta: parada ? horaLocal(llega + parada.minutos * MINUTO) : null,
      parada,
      temperatura,
      sensacion: numero(h.apparent_temperature?.[k]),
      lluvia: numero(h.precipitation_probability?.[k]),
      litros: typeof h.precipitation?.[k] === "number" ? h.precipitation[k] : null,
      codigo,
      viento: numero(h.wind_speed_10m?.[k]),
      rachas: numero(h.wind_gusts_10m?.[k]),
      altitud: numero(lugares[i]?.elevation),
    });
  });
  if (!puntos.length) return null;
  const minutosParados = plan.paradas.reduce((s, p) => s + p.minutos, 0);
  return {
    puntos,
    avisos: avisosDe(puntos),
    velocidad: Math.round(plan.velocidad),
    conHoraDeVuelta: plan.conHoraDeVuelta,
    kmTotales: ultimoKm,
    llegada: horaLocal(llegadaA(ultimoKm + 0.001, salidaIso, plan.velocidad, plan.paradas)),
    minutosParados,
  };
}

const donde = (p: PuntoDelTiempo) =>
  p.parada ? `en ${p.parada.tipo === "comida" ? "la comida" : p.parada.tipo === "desayuno" ? "el desayuno" : p.parada.tipo === "cafe" ? "el café" : "el repostaje"}` : p.nombre === "Salida" ? "en la salida" : p.nombre === "Llegada" || p.nombre === "Vuelta al inicio" ? "al llegar" : `hacia el km ${p.km}`;
const conAltura = (p: PuntoDelTiempo) => (p.altitud !== null && p.altitud >= 600 ? `, a ${p.altitud.toLocaleString("es-ES")} m` : "");

/** Lo que conviene saber antes de salir, de lo más serio a lo menos. Como mucho uno de cada tipo. */
export function avisosDe(puntos: PuntoDelTiempo[]): AvisoDelTiempo[] {
  const avisos: AvisoDelTiempo[] = [];
  const primero = (f: (p: PuntoDelTiempo) => boolean) => puntos.find(f);
  const tormenta = primero((p) => nombreDelTiempo(p.codigo) === "Tormenta");
  if (tormenta) avisos.push({ tipo: "tormenta", texto: `Tormenta ${donde(tormenta)}, sobre las ${tormenta.hora}.` });
  const nieve = primero((p) => nombreDelTiempo(p.codigo) === "Nieve");
  if (nieve) avisos.push({ tipo: "nieve", texto: `Nieve ${donde(nieve)}${conAltura(nieve)}, sobre las ${nieve.hora}.` });
  // Lluvia: con un 40 % ya merece llevar el traje de agua.
  const lluvia = primero((p) => (p.lluvia ?? 0) >= 40 || nombreDelTiempo(p.codigo) === "Lluvia");
  if (lluvia && !tormenta) {
    const cuanta = lluvia.lluvia !== null ? ` (${lluvia.lluvia} %)` : "";
    avisos.push({ tipo: "lluvia", texto: `Puede llover ${donde(lluvia)}, sobre las ${lluvia.hora}${cuanta}: lleva el traje de agua.` });
  }
  const sensacion = (p: PuntoDelTiempo) => p.sensacion ?? p.temperatura;
  const frio = puntos.reduce<PuntoDelTiempo | null>((m, p) => (!m || sensacion(p) < sensacion(m) ? p : m), null);
  if (frio && sensacion(frio) <= 6) {
    const helada = frio.temperatura <= 2 ? " Ojo con el hielo en las sombras." : "";
    avisos.push({ tipo: "frio", texto: `Frío ${donde(frio)}${conAltura(frio)}: ${frio.temperatura}°, sensación de ${sensacion(frio)}°. Ropa de invierno.${helada}` });
  }
  const calor = puntos.reduce<PuntoDelTiempo | null>((m, p) => (!m || p.temperatura > m.temperatura ? p : m), null);
  if (calor && calor.temperatura >= 33) avisos.push({ tipo: "calor", texto: `Calor ${donde(calor)}: ${calor.temperatura}° sobre las ${calor.hora}. Agua y paradas a la sombra.` });
  const viento = puntos.reduce<PuntoDelTiempo | null>((m, p) => ((p.rachas ?? 0) > (m?.rachas ?? 0) ? p : m), null);
  if (viento && (viento.rachas ?? 0) >= 50) avisos.push({ tipo: "viento", texto: `Rachas de ${viento.rachas} km/h ${donde(viento)}: cuidado en puentes y al adelantar camiones.` });
  const niebla = primero((p) => nombreDelTiempo(p.codigo) === "Niebla");
  if (niebla) avisos.push({ tipo: "niebla", texto: `Niebla ${donde(niebla)}, sobre las ${niebla.hora}: luces y distancia.` });
  return avisos;
}

/**
 * El tiempo por toda la ruta a la hora a la que se pasa por cada sitio, paradas incluidas; o `null` si no hay
 * trazado, si la salida ya pasó o queda a más de dos semanas, o si Open-Meteo no contesta.
 */
export async function tiempoDeRuta({
  ruta,
  salidaIso,
  paradas,
  vuelta,
  comida,
}: {
  ruta: Punto[] | null;
  salidaIso: string;
  paradas: Parada[];
  vuelta: string | null;
  comida: string | null;
}): Promise<TiempoDeRuta | null> {
  if (!ruta || ruta.length < 2) return null;
  const dia = isoAFechaLocal(salidaIso, ZONA).slice(0, 10);
  const hoy = isoAFechaLocal(new Date().toISOString(), ZONA).slice(0, 10);
  const dias = (Date.parse(`${dia}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000;
  if (!(dias >= 0 && dias <= DIAS_DE_PREVISION)) return null;

  const { total } = medirRuta(ruta);
  const plan = planDeRuta({ total, salidaIso, paradas, vuelta, comida });
  const sitios = sitiosDeControl(ruta, plan.paradas);
  const fin = isoAFechaLocal(new Date(llegadaA(total + 1, salidaIso, plan.velocidad, plan.paradas) + HORA).toISOString(), ZONA).slice(0, 10);
  const cierra = distancia(ruta[0]!, ruta[ruta.length - 1]!) < 3;

  const url = new URL(DIRECCION);
  // Dos decimales (algo más de 1 km): de sobra para el tiempo y más fácil que dos salidas compartan consulta.
  url.searchParams.set("latitude", sitios.map((s) => s.punto[0].toFixed(2)).join(","));
  url.searchParams.set("longitude", sitios.map((s) => s.punto[1].toFixed(2)).join(","));
  url.searchParams.set("hourly", "temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m");
  url.searchParams.set("timezone", ZONA);
  url.searchParams.set("start_date", dia);
  url.searchParams.set("end_date", fin < dia ? dia : fin);
  try {
    const respuesta = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(ESPERA_MS) });
    if (!respuesta.ok) return null;
    const datos = (await respuesta.json()) as LugarDelTiempo | LugarDelTiempo[];
    // Con un solo sitio Open-Meteo contesta un objeto; con varios, una lista en el mismo orden.
    return leerTiempoDeRuta(Array.isArray(datos) ? datos : [datos], sitios, salidaIso, plan, cierra);
  } catch {
    return null;
  }
}
