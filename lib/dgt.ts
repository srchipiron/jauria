import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import type { Punto } from "@/lib/gpx";
import { cercaDeLaRuta, kmEntre, type AvisoEnMapa } from "@/lib/peligros";
import { leerRadares, radaresEnLaRuta, type RadarEnRuta } from "@/lib/radares";

// Cortes, obras y tramos de riesgo para motos de la DGT (punto 11 del compendio). Datos abiertos y gratis del Punto de
// Acceso Nacional (nap.dgt.es), licencia CC-BY: donde se enseñen hay que poner «Datos: DGT». No traen País Vasco ni
// Cataluña (tienen sus propios servicios).
//
// - Incidencias: un XML DATEX II de unos 3 MB que cambia cada minuto. Se lee aquí, en el servidor, y se guarda ya
//   resumido 10 minutos (la caché de Next no guarda más de 2 MB: el XML entero no cabe).
// - Tramos de riesgo para motos: 97 tramos casi fijos. Se guardan un día.
// - Radares fijos y de tramo: unos 740 (2 MB de XML). La DGT los publica de tarde en tarde. Se guardan un día.
//
// Sin librerías: el XML se lee con expresiones regulares sobre las etiquetas que hacen falta. Si la DGT falla o tarda,
// no pasa nada: sale una lista vacía.
//
// Para las pruebas (y sin red): `JAURIA_DGT_FICHEROS` apunta a una carpeta con `incidencias.xml`, `tramos-motos.xml` y
// `radares.xml`.

const URL_INCIDENCIAS = "https://nap.dgt.es/datex2/v3/dgt/SituationPublication/datex2_v37.xml";
const URL_TRAMOS = "https://nap.dgt.es/datex2/dgt/PredefinedLocationsPublication/tramosriesgomotos/content.xml";
const URL_RADARES = "https://nap.dgt.es/datex2/dgt/PredefinedLocationsPublication/radares/content.xml";
const ESPERA_MS = 8000;

export type IncidenciaDgt = {
  id: string;
  /** Qué pasa, en llano: «Obras · carril cortado», «Accidente», «Niebla»… */
  que: string;
  /** Es un corte total (carretera o calzada cortada). */
  cortada: boolean;
  carretera: string | null;
  km: string | null;
  pueblo: string | null;
  provincia: string | null;
  /** Los puntos del tramo afectado (uno, o el principio y el final). */
  puntos: Punto[];
  /** Hasta cuándo, si la DGT lo dice. */
  hasta: string | null;
};

export type TramoDeMotos = {
  id: string;
  carretera: string;
  provincia: string | null;
  km: string | null;
  puntos: Punto[];
};

// ---------------------------------------------------------------------------------------------- Lectura del XML

const ETIQUETA = (nombre: string) => new RegExp(`<${nombre}(?:\\s[^>]*)?>([^<]*)</${nombre}>`, "g");

function todos(xml: string, nombre: string): string[] {
  return [...xml.matchAll(ETIQUETA(nombre))].map((m) => m[1]!.trim());
}

function primero(xml: string, nombre: string): string | null {
  const m = ETIQUETA(nombre).exec(xml);
  return m ? m[1]!.trim() || null : null;
}

function bloques(xml: string, nombre: string): string[] {
  return [...xml.matchAll(new RegExp(`<${nombre}[\\s>][\\s\\S]*?</${nombre}>`, "g"))].map((m) => m[0]);
}

/** Los pares de coordenadas de un trozo de XML, en orden. */
function coordenadas(xml: string): Punto[] {
  const lat = todos(xml, "loc:latitude").map(Number);
  const lon = todos(xml, "loc:longitude").map(Number);
  const puntos: Punto[] = [];
  for (let i = 0; i < Math.min(lat.length, lon.length); i++) {
    if (Number.isFinite(lat[i]) && Number.isFinite(lon[i])) puntos.push([lat[i]!, lon[i]!]);
  }
  return puntos;
}

const desentidades = (t: string) =>
  t.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

// Qué ha pasado (la causa). Lo que no está aquí (un coche averiado, retenciones, límites de velocidad sueltos) no se
// enseña: para quien prepara una ruta en moto es ruido y dura minutos.
const CAUSA: Record<string, string> = {
  roadworks: "Obras",
  accident: "Accidente",
  vehicleOnFire: "Vehículo ardiendo",
  objectOnTheRoad: "Objeto en la calzada",
  obstructionOnTheRoad: "Obstáculo en la calzada",
  fog: "Niebla",
  visibilityReduced: "Poca visibilidad",
  snowfall: "Nieve",
  frost: "Hielo",
  smokeHazard: "Humo",
  badWeather: "Mal tiempo",
  rockfalls: "Desprendimientos",
  flooding: "Inundación",
  damagedRoadSurface: "Firme en mal estado",
  roadSurfaceInPoorCondition: "Firme en mal estado",
  slipperyRoad: "Calzada deslizante",
};

// Cómo queda la carretera.
const GESTION: Record<string, string> = {
  roadClosed: "carretera cortada",
  carriagewayClosures: "calzada cortada",
  laneClosures: "carril cortado",
  doNotUseSpecifiedLanesOrCarriageways: "carril cortado",
  singleAlternateLineTraffic: "paso alternativo",
  narrowLanes: "carriles estrechos",
  lanesDeviated: "desvío",
  newRoadworksLayout: "desvío",
  intermittentShortTermClosures: "cortes intermitentes",
};

/** Las incidencias del XML de la DGT, ya resumidas. */
export function leerIncidencias(xml: string): IncidenciaDgt[] {
  const salida: IncidenciaDgt[] = [];
  for (const situacion of bloques(xml, "sit:situation")) {
    const id = /<sit:situation\s+id="([^"]+)"/.exec(situacion)?.[1];
    if (!id) continue;
    const registros = bloques(situacion, "sit:situationRecord");
    if (!registros.length || registros.every((r) => primero(r, "com:validityStatus") === "suspended")) continue;

    const detalles = [
      "sit:roadMaintenanceType",
      "sit:accidentType",
      "sit:vehicleObstructionType",
      "sit:obstructionType",
      "sit:poorEnvironmentType",
      "sit:environmentalObstructionType",
      "sit:infrastructureDamageType",
      "sit:nonWeatherRelatedRoadConditionType",
    ].flatMap((e) => todos(situacion, e));
    const causa = detalles.map((d) => CAUSA[d]).find(Boolean) ?? null;
    const gestion = todos(situacion, "sit:roadOrCarriagewayOrLaneManagementType");
    const corte = gestion.map((g) => GESTION[g]).find(Boolean) ?? null;
    if (!causa && !corte) continue;

    // La ubicación, del primer registro que la tenga.
    const conSitio = registros.find((r) => r.includes("<loc:latitude>")) ?? registros[0]!;
    const puntos = coordenadas(conSitio);
    if (!puntos.length) continue;
    // En los tramos la DGT pone primero el final («to») y luego el principio («from»): se les da la vuelta.
    if (puntos.length > 1) puntos.reverse();
    const kms = todos(conSitio, "lse:kilometerPoint").reverse().map((k) => k.replace(".", ","));
    const km = kms.length > 1 && kms[0] !== kms[kms.length - 1] ? `${kms[0]} al ${kms[kms.length - 1]}` : kms[0] ?? null;
    const fin = todos(situacion, "com:overallEndTime").sort().pop() ?? null;

    salida.push({
      id,
      que: causa && corte ? `${causa} · ${corte}` : causa ?? `${corte!.charAt(0).toUpperCase()}${corte!.slice(1)}`,
      cortada: gestion.some((g) => g === "roadClosed" || g === "carriagewayClosures"),
      carretera: primero(conSitio, "loc:roadName"),
      km,
      pueblo: (() => {
        const p = primero(conSitio, "lse:municipality");
        return p ? desentidades(p) : null;
      })(),
      provincia: (() => {
        const p = primero(conSitio, "lse:province");
        return p ? desentidades(p) : null;
      })(),
      puntos: [puntos[0]!, ...(puntos.length > 1 ? [puntos[puntos.length - 1]!] : [])],
      hasta: fin,
    });
  }
  return salida;
}

/** Los tramos de riesgo para motos. Su id es «Provincia_Carretera_PK», que es lo que se enseña. */
export function leerTramosDeMotos(xml: string): TramoDeMotos[] {
  const salida: TramoDeMotos[] = [];
  for (const tramo of bloques(xml, "loc:predefinedLocationReference")) {
    const id = /<loc:predefinedLocationReference[^>]*\sid="([^"]+)"/.exec(tramo)?.[1];
    if (!id) continue;
    const puntos = coordenadas(tramo);
    if (!puntos.length) continue;
    const [provincia, carretera, pk] = desentidades(id).split("_");
    const km = pk ? String(Math.round(Number(pk) / 100) / 10).replace(".", ",") : null;
    salida.push({
      id,
      carretera: carretera || "Carretera",
      provincia: provincia || null,
      km: km && km !== "NaN" ? km : null,
      puntos: [puntos[puntos.length - 1]!, ...(puntos.length > 1 ? [puntos[0]!] : [])],
    });
  }
  return salida;
}

// ---------------------------------------------------------------------------------------------- Traerlos

async function traer(url: string, fichero: string): Promise<string | null> {
  const carpeta = process.env.JAURIA_DGT_FICHEROS;
  try {
    if (carpeta) return await readFile(path.resolve(process.cwd(), carpeta, fichero), "utf8");
    const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(ESPERA_MS) });
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

// Si la DGT falla se lanza un error: así la caché no guarda la lista vacía. Para que cada visita no espere otra vez los
// 8 segundos, durante un minuto después de un fallo ni se intenta.
// Cada fichero lleva su cuenta: si fallan los radares, los cortes de carretera siguen saliendo.
const falloHasta = new Map<string, number>();
async function sinEsperarSiFalla<T>(fichero: string, traerlo: () => Promise<T>): Promise<T | null> {
  if (Date.now() < (falloHasta.get(fichero) ?? 0)) return null;
  try {
    return await traerlo();
  } catch {
    falloHasta.set(fichero, Date.now() + 60_000);
    return null;
  }
}

const incidenciasGuardadas = unstable_cache(
  async () => {
    const xml = await traer(URL_INCIDENCIAS, "incidencias.xml");
    if (!xml) throw new Error("DGT sin respuesta");
    return leerIncidencias(xml);
  },
  ["dgt-incidencias-v1"],
  { revalidate: 600 },
);

const tramosGuardados = unstable_cache(
  async () => {
    const xml = await traer(URL_TRAMOS, "tramos-motos.xml");
    if (!xml) throw new Error("DGT sin respuesta");
    return leerTramosDeMotos(xml);
  },
  ["dgt-tramos-motos-v1"],
  { revalidate: 86_400 },
);

const radaresGuardados = unstable_cache(
  async () => {
    const xml = await traer(URL_RADARES, "radares.xml");
    const radares = xml ? leerRadares(xml) : null;
    if (!radares?.lista.length) throw new Error("DGT sin radares");
    return radares;
  },
  ["dgt-radares-v1"],
  { revalidate: 86_400 },
);

export type RadaresDeLaRuta = { fecha: string | null; radares: RadarEnRuta[] };

/** Los radares fijos y de tramo por los que pasa la ruta. Si la DGT falla, vacío. Solo para preparar la salida. */
export async function radaresDeLaRuta(ruta: Punto[] | null): Promise<RadaresDeLaRuta> {
  if (!ruta?.length) return { fecha: null, radares: [] };
  const todos = await sinEsperarSiFalla("radares", radaresGuardados);
  return todos ? { fecha: todos.fecha, radares: radaresEnLaRuta(todos.lista, ruta) } : { fecha: null, radares: [] };
}

/** Puntos de una incidencia o un tramo para medir si cae cerca: uno cada medio kilómetro (como mucho 200), y los extremos. */
function puntosParaMedir(puntos: Punto[]): Punto[] {
  const salida: Punto[] = puntos.slice(0, 1);
  for (let i = 1; i < puntos.length; i++) {
    const [a, b] = [puntos[i - 1]!, puntos[i]!];
    const trozos = Math.min(200, Math.max(1, Math.ceil(kmEntre(a, b) / 0.5)));
    for (let k = 1; k <= trozos; k++) salida.push([a[0] + ((b[0] - a[0]) * k) / trozos, a[1] + ((b[1] - a[1]) * k) / trozos]);
  }
  return salida;
}

function cercanos<T extends { id: string; puntos: Punto[] }>(lista: T[], ruta: Punto[] | null, punto: Punto | null): T[] {
  const sueltos = lista.flatMap((x) => puntosParaMedir(x.puntos).map(([lat, lon]) => ({ id: x.id, lat, lon })));
  const ids = new Set(cercaDeLaRuta(sueltos, ruta, punto).map((s) => s.id));
  return lista.filter((x) => ids.has(x.id));
}

export type DgtEnLaRuta = { incidencias: IncidenciaDgt[]; tramos: TramoDeMotos[] };

/** Lo de la DGT que cae a menos de 1 km de la ruta o del punto de encuentro. Si la DGT falla, vacío. */
export async function dgtCercaDe(ruta: Punto[] | null, punto: Punto | null): Promise<DgtEnLaRuta> {
  if (!ruta?.length && !punto) return { incidencias: [], tramos: [] };
  const [incidencias, tramos] = await Promise.all([sinEsperarSiFalla("incidencias", incidenciasGuardadas), sinEsperarSiFalla("tramos", tramosGuardados)]);
  return {
    // Primero los cortes totales.
    incidencias: cercanos(incidencias ?? [], ruta, punto).sort((a, b) => Number(b.cortada) - Number(a.cortada)),
    tramos: cercanos(tramos ?? [], ruta, punto),
  };
}

/** Lo de la DGT como triángulos para el mapa: cada corte u obra en su principio y cada tramo de motos en su mitad. */
export function avisosDeLaDgt({ incidencias, tramos }: DgtEnLaRuta): AvisoEnMapa[] {
  const medio = (p: Punto[]): Punto => (p.length > 1 ? [(p[0]![0] + p[1]![0]) / 2, (p[0]![1] + p[1]![1]) / 2] : p[0]!);
  return [
    ...incidencias.map((i) => ({
      id: `dgt-${i.id}`,
      tipo: "otro" as const,
      nota: null,
      lat: i.puntos[0]![0],
      lon: i.puntos[0]![1],
      origen: "dgt" as const,
      rotulo: `DGT: ${i.que}${i.carretera ? ` · ${i.carretera}` : ""}`,
    })),
    ...tramos.map((t) => {
      const [lat, lon] = medio(t.puntos);
      return { id: `motos-${t.id}`, tipo: "otro" as const, nota: null, lat, lon, origen: "motos" as const, rotulo: `Tramo de riesgo para motos · ${t.carretera}` };
    }),
  ];
}
