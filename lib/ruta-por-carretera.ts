import type { Punto } from "@/lib/gpx";

/**
 * Une los puntos que se marcan en el mapa siguiendo las carreteras, con el servidor de rutas gratuito de FOSSGIS
 * (OSRM sobre OpenStreetMap, perfil de coche: para la moto vale). Sus condiciones: como mucho una petición por
 * segundo, nada de uso intensivo, decir de dónde salen los datos con un enlace para corregir el mapa, y que la
 * petición diga desde qué web va (el navegador manda el origen). Se usa solo al dibujar una ruta: unas pocas
 * peticiones al preparar una salida.
 *
 * «Sin autovías» no lo sabe hacer ese: va al otro servidor de la misma asociación (Valhalla, con perfil de moto y las
 * mismas condiciones). La idea es de MisRutas. Es una preferencia: si no hay otro camino, pisa la autovía y lo dice.
 */
export const SERVIDOR_DE_RUTAS = "https://routing.openstreetmap.de";
export const SERVIDOR_SIN_AUTOVIAS = "https://valhalla1.openstreetmap.de";
export const ATRIBUCION_RUTAS =
  'Rutas: <a href="https://routing.openstreetmap.de/about.html">FOSSGIS</a> (<a href="https://www.openstreetmap.org/fixthemap">corregir el mapa</a>)';

/** Cuántos puntos se pueden marcar: de sobra para una ruta de un día, y peticiones ligeras. */
export const MAXIMO_DE_MARCAS = 40;

export type Camino = { puntos: Punto[]; km: number; porCarretera: boolean; /** Solo si se pidió sin autovías: `true` si aun así pisa alguna. */ autovias?: boolean };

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

/** Lo mismo, con el servidor que sabe esquivar: sin autovías y sin pasar por los sitios de `evitar`. Va por dirección (y
 *  no en el cuerpo) para que el navegador no pregunte antes de pedir. */
export function urlEsquivando(marcas: Punto[], sinAutovias: boolean, evitar: Punto[] = []) {
  const sitio = ([lat, lon]: Punto) => ({ lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)) });
  const peticion = {
    locations: marcas.map(sitio),
    costing: "motorcycle",
    costing_options: { motorcycle: { ...(sinAutovias ? { use_highways: 0 } : {}), use_trails: 0 } },
    directions_type: "none",
    ...(evitar.length ? { exclude_locations: evitar.map(sitio) } : {}),
  };
  return `${SERVIDOR_SIN_AUTOVIAS}/route?json=${encodeURIComponent(JSON.stringify(peticion))}`;
}

/** El trazado viene comprimido en texto («polyline» de seis decimales), un trozo por cada par de marcas. */
function descomprimir(texto: string): Punto[] {
  const puntos: Punto[] = [];
  let i = 0;
  const suma = [0, 0];
  while (i < texto.length) {
    for (const eje of [0, 1] as const) {
      let valor = 0;
      let paso = 0;
      let c = 0;
      do {
        c = texto.charCodeAt(i++) - 63;
        if (!(c >= 0)) return [];
        valor += (c & 31) * 2 ** paso;
        paso += 5;
      } while (c >= 32);
      suma[eje]! += valor % 2 ? -(valor + 1) / 2 : valor / 2;
    }
    puntos.push([Math.round(suma[0]! / 10) / 1e5, Math.round(suma[1]! / 10) / 1e5]);
  }
  return puntos;
}

type Tramo = { puntos: Punto[]; km: number; autovias: boolean };

/** Lee la respuesta de ese servidor, un tramo por cada par de marcas; `null` si no trae ruta. */
export function leerViaje(respuesta: unknown): Tramo[] | null {
  const viaje = (respuesta as { trip?: { status?: number; legs?: { shape?: string; summary?: { length?: number; has_highway?: boolean } }[] } })?.trip;
  if (viaje?.status !== 0 || !Array.isArray(viaje.legs) || !viaje.legs.length) return null;
  const tramos = viaje.legs.map((l) => ({ puntos: descomprimir(l.shape ?? ""), km: l.summary?.length ?? 0, autovias: Boolean(l.summary?.has_highway) }));
  return tramos.some((t) => !t.puntos.length) ? null : tramos;
}

/** Ese servidor no admite más marcas de una vez: con más, se pide por trozos. */
const MARCAS_POR_PETICION = 10;
/** Tramos que se vuelven a pedir para no repetir carretera, como mucho: el servidor es prestado. */
const TRAMOS_A_CAMBIAR = 5;
/** Km entre dos puntos, sin redondear: en un puerto van cada 20 m y redondeados sumarían cero. */
const entre = (a: Punto, b: Punto) => Math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.2 * Math.cos((a[0] * Math.PI) / 180));
export const claveDeSitio = (p: Punto) => `${p[0]},${p[1]}`;

/**
 * Los sitios por los que `tramo` pisa carretera ya andada (la misma carretera trae los mismos puntos, también al revés),
 * repartidos y lejos de sus extremos, que hay que poder salir y llegar. Vacío si repite poco: lo justo de un cruce.
 */
export function dondeRepite(tramo: Punto[], andados: Set<string>): Punto[] {
  const acumulado = [0];
  let repetidos = 0;
  for (let i = 1; i < tramo.length; i++) {
    const d = entre(tramo[i - 1]!, tramo[i]!);
    acumulado.push(acumulado[i - 1]! + d);
    if (andados.has(claveDeSitio(tramo[i - 1]!)) && andados.has(claveDeSitio(tramo[i]!))) repetidos += d;
  }
  const total = acumulado[acumulado.length - 1]!;
  if (repetidos < Math.max(3, total * 0.15)) return [];
  const margen = Math.min(4, total / 4);
  const candidatos = tramo.filter((p, i) => andados.has(claveDeSitio(p)) && acumulado[i]! >= margen && total - acumulado[i]! >= margen);
  const cuantos = Math.min(12, candidatos.length);
  return Array.from({ length: cuantos }, (_, k) => candidatos[Math.floor(((k + 0.5) * candidatos.length) / cuantos)]!);
}

async function caminoEsquivando(marcas: Punto[], sinAutovias: boolean, sinRepetir: boolean, senal?: AbortSignal): Promise<Camino | null> {
  const tramos: Tramo[] = [];
  for (let i = 0; i < marcas.length - 1; i += MARCAS_POR_PETICION - 1) {
    const viaje = await pedir(urlEsquivando(marcas.slice(i, i + MARCAS_POR_PETICION), sinAutovias), leerViaje, senal);
    if (viaje?.length !== Math.min(MARCAS_POR_PETICION, marcas.length - i) - 1) return null;
    tramos.push(...viaje);
  }
  if (sinRepetir) {
    const andados = new Set<string>();
    let cambiados = 0;
    // Si el servidor va lento, se queda la que hay: no se puede guardar hasta que acabe.
    const hasta = Date.now() + 15_000;
    for (let i = 0; i < tramos.length; i++) {
      const evitar = i && cambiados < TRAMOS_A_CAMBIAR && Date.now() < hasta ? dondeRepite(tramos[i]!.puntos, andados) : [];
      if (evitar.length) {
        cambiados++;
        const otro = await pedir(urlEsquivando([marcas[i]!, marcas[i + 1]!], sinAutovias, evitar), leerViaje, senal);
        // Si no hay otra carretera, o es un rodeo enorme, se repite.
        if (otro?.length === 1 && otro[0]!.km < tramos[i]!.km * 2.5) tramos[i] = otro[0]!;
      }
      for (const p of tramos[i]!.puntos) andados.add(claveDeSitio(p));
    }
  }
  if (senal?.aborted) return null;
  const puntos = tramos.flatMap((t, n) => t.puntos.slice(n ? 1 : 0));
  if (puntos.length < 2) return null;
  return { puntos, km: Math.round(tramos.reduce((s, t) => s + t.km, 0) * 10) / 10, porCarretera: true, autovias: sinAutovias ? tramos.some((t) => t.autovias) : undefined };
}

let ultima = 0;
/** Las últimas contestadas: al aceptar una propuesta o deshacer, no se vuelve a preguntar lo mismo. */
const contestadas = new Map<string, unknown>();

/** Una petición a esos servidores, respetando el «una por segundo». `null` si no responde o no trae ruta (y no se recuerda). */
async function pedir<T>(url: string, leer: (respuesta: unknown) => T | null, senal?: AbortSignal): Promise<T | null> {
  const guardada = contestadas.get(url) as T | undefined;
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
    const respuesta = leer(await r.json());
    if (!respuesta) return null;
    if (contestadas.size >= 20) contestadas.delete(contestadas.keys().next().value!);
    contestadas.set(url, respuesta);
    return respuesta;
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
    senal?.removeEventListener("abort", alCancelar);
  }
}

/**
 * Pide el camino por carretera entre las marcas. Si el servidor no responde, devuelve `null` y quien llama dibuja líneas
 * rectas. `sinRepetir`: donde un tramo vuelve por una carretera ya andada, se busca otra si la hay.
 */
export async function caminoPorCarretera(marcas: Punto[], senal?: AbortSignal, sinAutovias = false, sinRepetir = false): Promise<Camino | null> {
  if (marcas.length < 2) return null;
  if (sinAutovias || sinRepetir) return caminoEsquivando(marcas, sinAutovias, sinRepetir, senal);
  return pedir(urlDeRuta(marcas), leerRuta, senal);
}
