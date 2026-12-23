import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import type { Punto } from "@/lib/gpx";
import { CERCA_DE_LA_RUTA_KM, distanciaATramo, kmEntre } from "@/lib/peligros";
import { PROVINCIAS } from "@/lib/provincias";

// Gasolineras con el precio del día a lo largo de la ruta (idea sacada de Motoruta, pedida por el dueño el 15/12/2026).
// Datos abiertos y gratis del Ministerio (Geoportal de gasolineras).
//
// Los servidores de la app (Vercel) no consiguen respuesta del Ministerio: ni del JSON de toda España
// (sedeaplicaciones.minetur.gob.es, 503) ni del buscador del Geoportal (Javi no veía la sección, 17/12/2026). Por eso
// las baja GitHub dos veces al día (`scripts/gasolineras.mjs`) al almacén de las fotos, `datos/gasolineras.json`
// (~800 KB, ya resumido), y la app lo lee de ahí, guardado una hora. Si no está, se prueba el buscador del Geoportal
// con las provincias de la ruta (desde el ordenador sí contesta).
//
// Si nada contesta, no pasa nada: no sale la sección.
//
// Para las pruebas (y sin red): `JAURIA_GASOLINERAS_FICHERO` apunta a un JSON con la forma del de toda España del
// Ministerio (`ListaEESSPrecio`).

const URL_ALMACEN = process.env.NEXT_PUBLIC_FOTOS_URL ? `${process.env.NEXT_PUBLIC_FOTOS_URL.replace(/\/+$/, "")}/datos/gasolineras.json` : null;
const URL_GEOPORTAL = "https://geoportalgasolineras.es/geoportal/rest/busquedaEstaciones";
/** Productos del Geoportal: gasolina 95 E5 y 98 E5. */
const PRODUCTO_95 = 1;
const PRODUCTO_98 = 3;
const ESPERA_MS = 8000;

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
function capitalizar(texto: string, lugar = false): string {
  const bonito = texto
    .trim()
    .toLocaleLowerCase("es-ES")
    .replace(/(^|[\s\-/(])(\p{L})/gu, (_, antes: string, letra: string) => antes + letra.toLocaleUpperCase("es-ES"));
  // En un pueblo, «Alhama de Almería» y no «Alhama De Almería» (en un rótulo, «Cepsa Los Llanos» se deja).
  return lugar ? bonito.replace(/(?<=\S\s)(De|Del|La|Las|Los|El|Y)(?=\s)/gu, (p: string) => p.toLocaleLowerCase("es-ES")) : bonito;
}

/** Lo que trae el JSON de toda España del Ministerio (el de las pruebas), resumido. Exportada para probarla sin red. */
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
      capitalizar(String(e["Localidad"] ?? e["Municipio"] ?? ""), true),
      g95,
      g98,
      /^L-D:\s*24H$/i.test(horario.trim()),
    ]);
  }
  return salida;
}

/** Una gasolinera tal como la da el buscador del Geoportal (solo lo que se usa). */
type DelGeoportal = {
  precio?: number | null;
  estacion?: {
    id?: number | string | null;
    rotulo?: string | null;
    localidad?: string | null;
    municipio?: string | null;
    tipoVenta?: string | null;
    horario?: string | null;
    coordenadaX_dec?: number | null;
    coordenadaY_dec?: number | null;
  } | null;
};

/** Lo que trae el Geoportal de una provincia (la 95 y la 98 por separado), resumido. Exportada para probarla sin red. */
export function leerGeoportal(json95: unknown, json98: unknown): Resumida[] {
  const lista = (json: unknown): DelGeoportal[] => {
    const e = (json as { estaciones?: unknown })?.estaciones;
    return Array.isArray(e) ? (e as DelGeoportal[]) : [];
  };
  const precioValido = (p: unknown) => (typeof p === "number" && Number.isFinite(p) && p > 0 ? p : null);
  const por98 = new Map<string, number>();
  for (const g of lista(json98)) {
    const id = g.estacion?.id;
    const precio = precioValido(g.precio);
    if (id != null && precio !== null) por98.set(String(id), precio);
  }
  const salida = new Map<string, Resumida>();
  const anadir = (g: DelGeoportal, g95: number | null) => {
    const e = g.estacion;
    if (!e || e.id == null || e.tipoVenta === "R") return;
    const lat = typeof e.coordenadaY_dec === "number" ? e.coordenadaY_dec : null;
    const lon = typeof e.coordenadaX_dec === "number" ? e.coordenadaX_dec : null;
    if (lat === null || lon === null) return;
    const id = String(e.id);
    if (salida.has(id)) return;
    const g98 = por98.get(id) ?? null;
    if (g95 === null && g98 === null) return;
    salida.set(id, [
      id,
      Math.round(lat * 1e5) / 1e5,
      Math.round(lon * 1e5) / 1e5,
      capitalizar(e.rotulo ?? "Gasolinera") || "Gasolinera",
      capitalizar(e.localidad ?? e.municipio ?? "", true),
      g95,
      g98,
      /^L-D:\s*24H$/i.test((e.horario ?? "").trim()),
    ]);
  };
  for (const g of lista(json95)) anadir(g, precioValido(g.precio));
  // Las que tienen 98 pero no 95 (pocas, pero existen).
  for (const g of lista(json98)) anadir(g, null);
  return [...salida.values()];
}

// Códigos de provincia (los del INE), por el nombre que usa `lib/provincias.ts`.
const CODIGO_DE_PROVINCIA: Record<string, string> = {
  "Álava": "01", Albacete: "02", Alicante: "03", "Almería": "04", "Ávila": "05", Badajoz: "06", "Illes Balears": "07",
  Barcelona: "08", Burgos: "09", "Cáceres": "10", "Cádiz": "11", "Castellón": "12", "Ciudad Real": "13", "Córdoba": "14",
  "A Coruña": "15", Cuenca: "16", Girona: "17", Granada: "18", Guadalajara: "19", Gipuzkoa: "20", Huelva: "21",
  Huesca: "22", "Jaén": "23", "León": "24", Lleida: "25", "La Rioja": "26", Lugo: "27", Madrid: "28", "Málaga": "29",
  Murcia: "30", Navarra: "31", Ourense: "32", Asturias: "33", Palencia: "34", "Las Palmas": "35", Pontevedra: "36",
  Salamanca: "37", "Santa Cruz de Tenerife": "38", Cantabria: "39", Segovia: "40", Sevilla: "41", Soria: "42",
  Tarragona: "43", Teruel: "44", Toledo: "45", Valencia: "46", Valladolid: "47", Bizkaia: "48", Zamora: "49",
  Zaragoza: "50", Ceuta: "51", Melilla: "52",
};

/**
 * Las provincias por las que puede pasar la ruta, por cercanía a su centro: para cada punto de la ruta (uno cada ~10
 * km), la provincia con el centro más cerca y las que están casi igual de cerca (las fronteras no son redondas). Como
 * mucho 8. Exportada para probarla sin red.
 */
export function provinciasDeLaRuta(ruta: Punto[]): string[] {
  const muestras: Punto[] = [ruta[0]!];
  let andado = 0;
  for (let i = 1; i < ruta.length; i++) {
    andado += kmEntre(ruta[i - 1]!, ruta[i]!);
    if (andado >= 10 || i === ruta.length - 1) {
      muestras.push(ruta[i]!);
      andado = 0;
    }
  }
  const cuenta = new Map<string, number>();
  for (const p of muestras) {
    const distancias = PROVINCIAS.filter((x) => CODIGO_DE_PROVINCIA[x.nombre]).map((x) => ({ codigo: CODIGO_DE_PROVINCIA[x.nombre]!, km: kmEntre(p, [x.lat, x.lon]) }));
    const cerca = Math.min(...distancias.map((d) => d.km));
    for (const d of distancias) if (d.km <= cerca + 50) cuenta.set(d.codigo, (cuenta.get(d.codigo) ?? 0) + (d.km === cerca ? 100 : 1));
  }
  return [...cuenta.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c]) => c);
}

async function pedirAlGeoportal(provincia: string, producto: number): Promise<unknown> {
  const r = await fetch(URL_GEOPORTAL, {
    method: "POST",
    cache: "no-store",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ tipoEstacion: "EESS", idProvincia: provincia, idProducto: producto }),
    signal: AbortSignal.timeout(ESPERA_MS),
  });
  if (!r.ok) throw new Error(`Geoportal ${r.status}`);
  return r.json();
}

// Si falla se lanza un error: así la caché no guarda la lista vacía.
const deLaProvincia = unstable_cache(
  async (provincia: string) => {
    const [g95, g98] = await Promise.all([pedirAlGeoportal(provincia, PRODUCTO_95), pedirAlGeoportal(provincia, PRODUCTO_98)]);
    const lista = leerGeoportal(g95, g98);
    if (!lista.length) throw new Error("Geoportal sin gasolineras");
    return lista;
  },
  ["gasolineras-provincia-v1"],
  { revalidate: 3600 },
);

// Para que cada visita no espere otra vez, durante cinco minutos después de un fallo ni se intenta.
let falloHasta = 0;

// Las de toda España, del almacén (las deja ahí GitHub). Si falla se lanza un error: así la caché no guarda la lista vacía.
const delAlmacen = unstable_cache(
  async () => {
    if (!URL_ALMACEN) throw new Error("Sin almacén");
    const r = await fetch(URL_ALMACEN, { cache: "no-store", signal: AbortSignal.timeout(ESPERA_MS) });
    if (!r.ok) throw new Error(`Almacén ${r.status}`);
    const datos = (await r.json()) as { fecha?: string; gasolineras?: unknown };
    // Si la tarea que lo rehace lleva dos días parada, mejor el Geoportal que unos precios viejos como si fueran de hoy.
    if (datos.fecha && Date.now() - Date.parse(datos.fecha) > 48 * 3600_000) throw new Error("Almacén con precios viejos");
    const lista = Array.isArray(datos.gasolineras) ? (datos.gasolineras as Resumida[]).filter((g) => Array.isArray(g) && g.length === 8) : [];
    if (!lista.length) throw new Error("Almacén sin gasolineras");
    return lista;
  },
  ["gasolineras-almacen-v1"],
  { revalidate: 3600 },
);

async function lasDeLaRuta(ruta: Punto[]): Promise<Resumida[]> {
  const fichero = process.env.JAURIA_GASOLINERAS_FICHERO;
  if (fichero) {
    try {
      return leerGasolineras(JSON.parse(await readFile(path.resolve(process.cwd(), fichero), "utf8")));
    } catch {
      return [];
    }
  }
  if (Date.now() < falloHasta) return [];
  try {
    return await delAlmacen();
  } catch {
    // Sin el fichero del almacén, directamente al Geoportal.
  }
  const provincias = provinciasDeLaRuta(ruta);
  const listas = await Promise.all(provincias.map((p) => deLaProvincia(p).catch(() => null)));
  if (listas.every((l) => l === null)) {
    falloHasta = Date.now() + 300_000;
    return [];
  }
  return listas.flatMap((l) => l ?? []);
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
  /** Cada vez que se pasa por una (km). */
  const pasos: number[] = [];
  for (const [id, lat, lon, nombre, pueblo, g95, g98, siempre] of lista) {
    if (lat < latMin || lat > latMax || lon < lonMin || lon > lonMax) continue;
    // La distancia a la ruta: a cada tramo, no solo a sus puntos (un GPX con puntos separados dejaría huecos).
    let mejor = Infinity;
    let km = 0;
    let ultimoPaso = -Infinity;
    for (let i = 1; i < ruta.length; i++) {
      const [d, f] = distanciaATramo([lat, lon], ruta[i - 1]!, ruta[i]!);
      if (d < mejor) {
        mejor = d;
        km = acumulado[i - 1]! + f * (acumulado[i]! - acumulado[i - 1]!);
      }
      // Si se vuelve por el mismo sitio, se pasa dos veces por ella: las dos cuentan para los tramos sin gasolinera.
      if (d <= CERCA_DE_LA_RUTA_KM) {
        const aqui = acumulado[i - 1]! + f * (acumulado[i]! - acumulado[i - 1]!);
        if (aqui - ultimoPaso > 2) pasos.push(Math.round(aqui));
        ultimoPaso = aqui;
      }
    }
    if (mejor <= CERCA_DE_LA_RUTA_KM) cerca.push({ id, punto: [lat, lon], nombre, pueblo, g95, g98, siempre, km: Math.round(km) });
  }
  cerca.sort((a, b) => a.km - b.km);

  // Tramos largos sin ninguna: desde la salida hasta la primera, entre una y otra y desde la última hasta el final.
  const sinGasolinera: TramoSinGasolinera[] = [];
  const marcas = [0, ...pasos.sort((a, b) => a - b), Math.round(kmTotales)];
  // Donde no hay datos (Portugal, Francia, una provincia que no ha contestado) no se puede decir que no haya ninguna.
  const conDatos = (desde: number, hasta: number) => {
    for (let km = desde + 10; km < hasta; km += 10) {
      const i = acumulado.findIndex((a) => a >= km);
      const p = ruta[i < 0 ? ruta.length - 1 : i]!;
      if (!lista.some(([, lat, lon]) => Math.abs(lat - p[0]) < 0.4 && Math.abs(lon - p[1]) < 0.5)) return false;
    }
    return true;
  };
  if (!cerca.length && !conDatos(-10, kmTotales)) return null;
  for (let i = 1; i < marcas.length; i++) {
    if (marcas[i]! - marcas[i - 1]! >= TRAMO_LARGO_KM && conDatos(marcas[i - 1]!, marcas[i]!)) sinGasolinera.push({ desde: marcas[i - 1]!, hasta: marcas[i]! });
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

/** Las gasolineras de una ruta con el precio de hoy. `null` si no hay ruta o el Ministerio no contesta. */
export async function gasolinerasEnLaRuta(ruta: Punto[] | null): Promise<GasolinerasEnLaRuta | null> {
  if (!ruta || ruta.length < 2) return null;
  const lista = await lasDeLaRuta(ruta);
  if (!lista.length) return null;
  return gasolinerasDeLaRuta(lista, ruta);
}
