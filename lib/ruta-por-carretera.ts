import type { Punto } from "@/lib/gpx";

/**
 * Une los puntos que se marcan en el mapa siguiendo las carreteras, con el servidor de rutas gratuito de FOSSGIS
 * (OSRM sobre OpenStreetMap, perfil de coche: para la moto vale). Sus condiciones: como mucho una petición por
 * segundo, nada de uso intensivo, decir de dónde salen los datos con un enlace para corregir el mapa, y que la
 * petición diga desde qué web va (el navegador manda el origen). Se usa solo al dibujar una ruta: unas pocas
 * peticiones al preparar una salida.
 */
export const SERVIDOR_DE_RUTAS = "https://routing.openstreetmap.de";
export const ATRIBUCION_RUTAS =
  'Rutas: <a href="https://routing.openstreetmap.de/about.html">FOSSGIS</a> (<a href="https://www.openstreetmap.org/fixthemap">corregir el mapa</a>)';

/** Cuántos puntos se pueden marcar: de sobra para una ruta de un día, y peticiones ligeras. */
export const MAXIMO_DE_MARCAS = 40;

export type Camino = { puntos: Punto[]; km: number; porCarretera: boolean };

/** La dirección de la petición: el servidor quiere longitud y latitud, al revés que Leaflet. */
export function urlDeRuta(marcas: Punto[]) {
  const coordenadas = marcas.map(([lat, lon]) => `${lon.toFixed(5)},${lat.toFixed(5)}`).join(";");
  return `${SERVIDOR_DE_RUTAS}/routed-car/route/v1/driving/${coordenadas}?overview=full&geometries=geojson&continue_straight=false`;
}

/** Lee la respuesta del servidor; `null` si no trae ruta. */
export function leerRuta(respuesta: unknown): Camino | null {
  const r = respuesta as { code?: string; routes?: { distance?: number; geometry?: { coordinates?: [number, number][] } }[] };
  const ruta = r?.code === "Ok" ? r.routes?.[0] : undefined;
  const coordenadas = ruta?.geometry?.coordinates;
  if (!ruta || !Array.isArray(coordenadas) || coordenadas.length < 2) return null;
  const puntos = coordenadas
    .filter((c) => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]))
    .map(([lon, lat]) => [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5] as Punto);
  if (puntos.length < 2) return null;
  return { puntos, km: Math.round((ruta.distance ?? 0) / 100) / 10, porCarretera: true };
}

let ultima = 0;
/** Las últimas contestadas: al aceptar una propuesta o deshacer, no se vuelve a preguntar lo mismo. */
const contestadas = new Map<string, Camino>();

/**
 * Pide el camino por carretera entre las marcas. Respeta el «una por segundo» esperando lo que falte. Si el servidor
 * no responde, devuelve `null` y quien llama dibuja líneas rectas.
 */
export async function caminoPorCarretera(marcas: Punto[], senal?: AbortSignal): Promise<Camino | null> {
  if (marcas.length < 2) return null;
  const url = urlDeRuta(marcas);
  const guardada = contestadas.get(url);
  if (guardada) return guardada;
  const espera = ultima + 1100 - Date.now();
  if (espera > 0) await new Promise((r) => setTimeout(r, espera));
  if (senal?.aborted) return null;
  ultima = Date.now();
  // Sin AbortSignal.any: los iPhone algo viejos no lo tienen.
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), 12000);
  const alCancelar = () => corte.abort();
  senal?.addEventListener("abort", alCancelar);
  try {
    const r = await fetch(url, { signal: corte.signal, referrerPolicy: "strict-origin-when-cross-origin" });
    if (!r.ok) return null;
    const camino = leerRuta(await r.json());
    if (camino) {
      if (contestadas.size >= 15) contestadas.delete(contestadas.keys().next().value!);
      contestadas.set(url, camino);
    }
    return camino;
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
    senal?.removeEventListener("abort", alCancelar);
  }
}
