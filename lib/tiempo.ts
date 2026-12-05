// Previsión del tiempo para el día de una salida, con Open-Meteo (gratis, sin clave ni cuenta: regla de la hucha).
// Se pide desde el servidor (no desde el móvil de nadie) y solo con las coordenadas del punto de encuentro y la fecha:
// a Open-Meteo no le llega ningún dato de las personas. Se guarda una hora (`revalidate`) para no pedirla en cada
// visita. Si tarda o falla, no pasa nada: la previsión simplemente no sale.

import { isoAFechaLocal, ZONA } from "@/lib/formato";

/** Para probar sin red (en local o en las pruebas): otra dirección que conteste igual que Open-Meteo. */
const DIRECCION = process.env.JAURIA_TIEMPO_URL || "https://api.open-meteo.com/v1/forecast";
/** Open-Meteo da hasta 16 días; más allá de dos semanas la previsión no sirve de mucho. */
const DIAS_DE_PREVISION = 14;
const ESPERA_MS = 2500;

export type HoraDelTiempo = {
  /** Hora del día en hora peninsular (0 a 23). */
  hora: number;
  /** Grados, redondeados. */
  temperatura: number;
  /** Probabilidad de lluvia (0 a 100), si la da. */
  lluvia: number | null;
  /** Código del tiempo de la OMM (0 despejado, 61 lluvia, 95 tormenta…). */
  codigo: number;
};

export type Prevision = {
  /** Las 24 horas del día de la salida. */
  horas: HoraDelTiempo[];
  /** La máxima del día. */
  maxima: number;
};

/** Las horas a partir de la de salida, de dos en dos (9, 11, 13…), como mucho `cuantas`. */
export const horasDesde = (p: Prevision, horaDeSalida: number, cuantas = 5) =>
  p.horas.filter((x) => x.hora >= horaDeSalida && (x.hora - horaDeSalida) % 2 === 0).slice(0, cuantas);

/** El tiempo a la hora de salida (o la primera hora que haya después). */
export const alSalir = (p: Prevision, horaDeSalida: number) => p.horas.find((x) => x.hora >= horaDeSalida) ?? null;

type Respuesta = {
  hourly?: { time?: string[]; temperature_2m?: (number | null)[]; precipitation_probability?: (number | null)[]; weather_code?: (number | null)[] };
};

/** «2026-12-11» en hora peninsular. */
const diaDe = (iso: string) => isoAFechaLocal(iso, ZONA).slice(0, 10);

/** La hora (0-23) de una salida en hora peninsular. */
export const horaPeninsular = (iso: string) => Number(isoAFechaLocal(iso, ZONA).slice(11, 13));

/**
 * La previsión por horas del día de la salida, o `null` si no hay punto de encuentro en el mapa, si la salida ya pasó
 * o queda a más de dos semanas, o si Open-Meteo no contesta a tiempo.
 */
export async function previsionDeSalida(lat: number | null, lon: number | null, fechaIso: string): Promise<Prevision | null> {
  if (lat === null || lon === null || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const dia = diaDe(fechaIso);
  const hoy = diaDe(new Date().toISOString());
  const dias = (Date.parse(`${dia}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000;
  if (!(dias >= 0 && dias <= DIAS_DE_PREVISION)) return null;

  // Dos decimales (algo más de 1 km): de sobra para el tiempo, y así varias salidas del mismo sitio comparten la consulta.
  const url = new URL(DIRECCION);
  url.searchParams.set("latitude", lat.toFixed(2));
  url.searchParams.set("longitude", lon.toFixed(2));
  url.searchParams.set("hourly", "temperature_2m,precipitation_probability,weather_code");
  url.searchParams.set("timezone", ZONA);
  url.searchParams.set("start_date", dia);
  url.searchParams.set("end_date", dia);

  try {
    const respuesta = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(ESPERA_MS) });
    if (!respuesta.ok) return null;
    return leerPrevision((await respuesta.json()) as Respuesta, dia);
  } catch {
    // Sin red, tarda demasiado o contesta otra cosa: sin previsión.
    return null;
  }
}

/** De la respuesta de Open-Meteo a nuestras horas (exportada para probarla sin red). */
export function leerPrevision(datos: Respuesta, dia: string): Prevision | null {
  const h = datos.hourly;
  if (!h?.time?.length || !h.temperature_2m || !h.weather_code) return null;
  const horas: HoraDelTiempo[] = [];
  h.time.forEach((t, i) => {
    const temperatura = h.temperature_2m?.[i];
    const codigo = h.weather_code?.[i];
    if (!t.startsWith(dia) || typeof temperatura !== "number" || typeof codigo !== "number") return;
    const lluvia = h.precipitation_probability?.[i];
    horas.push({ hora: Number(t.slice(11, 13)), temperatura: Math.round(temperatura), lluvia: typeof lluvia === "number" ? lluvia : null, codigo });
  });
  if (!horas.length) return null;
  return { horas, maxima: Math.max(...horas.map((x) => x.temperatura)) };
}

/** Qué tiempo es cada código de la OMM, en palabras (para quien no ve el icono). */
export function nombreDelTiempo(codigo: number): string {
  if (codigo <= 1) return "Despejado";
  if (codigo === 2) return "Algo nuboso";
  if (codigo === 3) return "Nublado";
  if (codigo === 45 || codigo === 48) return "Niebla";
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86) return "Nieve";
  if (codigo >= 95) return "Tormenta";
  if (codigo >= 51) return "Lluvia";
  return "Nublado";
}
