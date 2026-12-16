import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import type { Punto } from "@/lib/gpx";
import { CERCA_DE_LA_RUTA_KM, kmEntre } from "@/lib/peligros";

// Gasolineras con el precio del día a lo largo de la ruta (idea sacada de Motoruta, pedida por el dueño el 15/12/2026).
// Datos abiertos y gratis del Ministerio (Geoportal de gasolineras): un JSON de toda España con unas 12.000
// gasolineras que se actualiza cada media hora. Se lee aquí, en el servidor, y se guarda ya resumido una hora (la caché
// de Next no guarda más de 2 MB: el JSON entero pesa unos 12).
//
// Si el Ministerio falla o tarda, no pasa nada: no sale la sección.
//
// Para las pruebas (y sin red): `JAURIA_GASOLINERAS_FICHERO` apunta a un JSON con la misma forma que el del Ministerio.

const URL_GASOLINERAS = "https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/";
const ESPERA_MS = 10_000;

/** A partir de cuántos km seguidos sin gasolinera cerca de la ruta se avisa (motos de depósito pequeño, trail, 125). */
export const TRAMO_LARGO_KM = 70;
/** Cada cuántos km de ruta se enseña una gasolinera (la más barata de ese trozo), para que la lista no sea eterna. */
const TROZO_KM = 15;
const MAXIMO_EN_LISTA = 10;

/** Una gasolinera, ya resumida: [id, lat, lon, rótulo, pueblo, precio 95, precio 98, abre 24 h]. */
type Resumida = [string, number, number, string, string, number | null, number | null, boolean];

export type Gasolinera = {
  id: string;
  punto: Punto;
  nombre: string;
  pueblo: string;
  /** Precio de la gasolina 95 y 98, en euros por litro. */
  g95: number | null;
  g98: number | null;
  /** Abre las 24 horas todos los días. */
  siempre: boolean;
  /** Por qué km de la ruta queda. */
  km: number;
};

export type TramoSinGasolinera = { desde: number; hasta: number };

export type GasolinerasEnLaRuta = {
  /** Cuántas hay a menos de 1 km de la ruta. */
  total: number;
  /** Las que se enseñan: la más barata de cada trozo, en el orden de la ruta. */
  lista: Gasolinera[];
  /** La más barata de toda la ruta (id), si hay precios. */
  masBarata: string | null;
  /** Tramos largos sin ninguna cerca. */
  sinGasolinera: TramoSinGasolinera[];
  kmTotales: number;
};

// ---------------------------------------------------------------------------------------------- Lectura del JSON

const numero = (v: unknown): number | null => {
  if (typeof v !== "string" || !v.trim()) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n !== 0 ? n : null;
};

/** «REPSOL» → «Repsol»; «E.S. LOS LLANOS» → «E.s. Los Llanos». */
function capitalizar(texto: string): string {
  return texto
    .trim()
    .toLocaleLowerCase("es-ES")
    .replace(/(^|[\s\-/(])(\p{L})/gu, (_, antes: string, letra: string) => antes + letra.toLocaleUpperCase("es-ES"));
}

/** Lo que trae el Ministerio, resumido a lo que hace falta. Exportada para probarla sin red. */
export function leerGasolineras(json: unknown): Resumida[] {
  const lista = (json as { ListaEESSPrecio?: unknown })?.ListaEESSPrecio;
  if (!Array.isArray(lista)) return [];
  const salida: Resumida[] = [];
  for (const e of lista as Record<string, unknown>[]) {
    const lat = numero(e["Latitud"]);
    const lon = numero(e["Longitud (WGS84)"]);
    const id = typeof e["IDEESS"] === "string" ? e["IDEESS"] : null;
    if (lat === null || lon === null || !id) continue;
    // Solo las que venden al público («P»): las de «R» son de flotas o cooperativas.
    if (e["Tipo Venta"] === "R") continue;
    const g95 = numero(e["Precio Gasolina 95 E5"]) ?? numero(e["Precio Gasolina 95 E10"]);
    const g98 = numero(e["Precio Gasolina 98 E5"]) ?? numero(e["Precio Gasolina 98 E10"]);
    // Una moto no echa gasóleo: las que no tienen gasolina no sirven.
    if (g95 === null && g98 === null) continue;
    const horario = typeof e["Horario"] === "string" ? e["Horario"] : "";
    salida.push([
      id,
      Math.round(lat * 1e5) / 1e5,
      Math.round(lon * 1e5) / 1e5,
      capitalizar(String(e["Rótulo"] ?? "Gasolinera")) || "Gasolinera",
      capitalizar(String(e["Localidad"] ?? e["Municipio"] ?? "")),
      g95,
      g98,
      /^L-D:\s*24H$/i.test(horario.trim()),
    ]);
  }
  return salida;
}

// ---------------------------------------------------------------------------------------------- Traerlas

async function traer(): Promise<unknown | null> {
  const fichero = process.env.JAURIA_GASOLINERAS_FICHERO;
  try {
    if (fichero) return JSON.parse(await readFile(path.resolve(process.cwd(), fichero), "utf8"));
    const r = await fetch(URL_GASOLINERAS, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

// Si falla se lanza un error: así la caché no guarda la lista vacía. Para que cada visita no espere otra vez, durante
// cinco minutos después de un fallo ni se intenta.
let falloHasta = 0;
const guardadas = unstable_cache(
  async () => {
    const lista = leerGasolineras(await traer());
    if (!lista.length) throw new Error("Ministerio sin respuesta");
    return lista;
  },
  ["gasolineras-v1"],
  { revalidate: 3600 },
);

async function todas(): Promise<Resumida[]> {
  if (Date.now() < falloHasta) return [];
  try {
    return await guardadas();
  } catch {
    falloHasta = Date.now() + 300_000;
    return [];
  }
}

// ---------------------------------------------------------------------------------------------- Las de la ruta

/**
 * Las gasolineras que quedan a menos de 1 km de la ruta, con el km por el que se pasa, y los tramos largos sin
 * ninguna. Exportada para probarla sin red.
 */
export function gasolinerasDeLaRuta(lista: Resumida[], ruta: Punto[]): GasolinerasEnLaRuta | null {
  if (ruta.length < 2) return null;
  const acumulado = [0];
  for (let i = 1; i < ruta.length; i++) acumulado.push(acumulado[i - 1]! + kmEntre(ruta[i - 1]!, ruta[i]!));
  const kmTotales = acumulado[acumulado.length - 1]!;

  // Primero, una caja alrededor de la ruta (descarta casi todas sin medir nada).
  const margen = 0.02;
  const lats = ruta.map((p) => p[0]);
  const lons = ruta.map((p) => p[1]);
  const [latMin, latMax, lonMin, lonMax] = [Math.min(...lats) - margen, Math.max(...lats) + margen, Math.min(...lons) - margen, Math.max(...lons) + margen];

  const cerca: Gasolinera[] = [];
  for (const [id, lat, lon, nombre, pueblo, g95, g98, siempre] of lista) {
    if (lat < latMin || lat > latMax || lon < lonMin || lon > lonMax) continue;
    // La distancia a la ruta: a cada tramo, no solo a sus puntos (un GPX con puntos separados dejaría huecos).
    let mejor = Infinity;
    let km = 0;
    for (let i = 1; i < ruta.length; i++) {
      const [d, f] = distanciaATramo([lat, lon], ruta[i - 1]!, ruta[i]!);
      if (d < mejor) {
        mejor = d;
        km = acumulado[i - 1]! + f * (acumulado[i]! - acumulado[i - 1]!);
      }
    }
    if (mejor <= CERCA_DE_LA_RUTA_KM) cerca.push({ id, punto: [lat, lon], nombre, pueblo, g95, g98, siempre, km: Math.round(km) });
  }
  cerca.sort((a, b) => a.km - b.km);

  // Tramos largos sin ninguna: desde la salida hasta la primera, entre una y otra y desde la última hasta el final.
  const sinGasolinera: TramoSinGasolinera[] = [];
  const marcas = [0, ...cerca.map((g) => g.km), Math.round(kmTotales)];
  for (let i = 1; i < marcas.length; i++) {
    if (marcas[i]! - marcas[i - 1]! >= TRAMO_LARGO_KM) sinGasolinera.push({ desde: marcas[i - 1]!, hasta: marcas[i]! });
  }

  // La más barata de cada trozo de la ruta (por la 95; si no tiene, por la 98).
  const precio = (g: Gasolinera) => g.g95 ?? g.g98 ?? Infinity;
  const porTrozo = new Map<number, Gasolinera>();
  for (const g of cerca) {
    const trozo = Math.floor(g.km / TROZO_KM);
    const otra = porTrozo.get(trozo);
    if (!otra || precio(g) < precio(otra)) porTrozo.set(trozo, g);
  }
  let elegidas = [...porTrozo.values()];
  if (elegidas.length > MAXIMO_EN_LISTA) {
    // Demasiados trozos (ruta muy larga): las más baratas, y luego otra vez en el orden de la ruta.
    elegidas = [...elegidas].sort((a, b) => precio(a) - precio(b)).slice(0, MAXIMO_EN_LISTA);
  }
  elegidas.sort((a, b) => a.km - b.km);
  const barata = cerca.reduce<Gasolinera | null>((m, g) => (precio(g) < (m ? precio(m) : Infinity) ? g : m), null);
  // La más barata de toda la ruta sale siempre en la lista.
  if (barata && !elegidas.some((g) => g.id === barata.id)) {
    elegidas = [...elegidas.slice(0, MAXIMO_EN_LISTA - 1), barata].sort((a, b) => a.km - b.km);
  }

  return {
    total: cerca.length,
    lista: elegidas,
    masBarata: barata && precio(barata) !== Infinity ? barata.id : null,
    sinGasolinera,
    kmTotales: Math.round(kmTotales),
  };
}

/** Distancia en km de un punto a un tramo recto y en qué parte del tramo cae (0 al principio, 1 al final). */
function distanciaATramo(p: Punto, a: Punto, b: Punto): [number, number] {
  // En un tramo corto vale aplanar: x hacia el este, y hacia el norte, en km.
  const kmLat = 111.32;
  const kmLon = 111.32 * Math.cos((p[0] * Math.PI) / 180);
  const [ax, ay] = [(a[1] - p[1]) * kmLon, (a[0] - p[0]) * kmLat];
  const [bx, by] = [(b[1] - p[1]) * kmLon, (b[0] - p[0]) * kmLat];
  const [dx, dy] = [bx - ax, by - ay];
  const largo = dx * dx + dy * dy;
  const f = largo > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / largo)) : 0;
  return [Math.hypot(ax + f * dx, ay + f * dy), f];
}

/** Las gasolineras de una ruta con el precio de hoy. `null` si no hay ruta o el Ministerio no contesta. */
export async function gasolinerasEnLaRuta(ruta: Punto[] | null): Promise<GasolinerasEnLaRuta | null> {
  if (!ruta || ruta.length < 2) return null;
  const lista = await todas();
  if (!lista.length) return null;
  return gasolinerasDeLaRuta(lista, ruta);
}
