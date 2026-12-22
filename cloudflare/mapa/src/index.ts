// El mapa de España en trocitos («teselas»), servido desde Cloudflare y guardado cerca de cada usuario.
//
// El fichero entero (`espana.pmtiles`, casi 2 GB en R2) es demasiado grande para que Cloudflare lo guarde en su caché,
// así que cada trocito que pedía el móvil viajaba hasta el almacén. Aquí el Worker saca el trocito del fichero una vez
// y lo deja en la caché de Cloudflare con su propia dirección: la siguiente persona que mira esa zona lo recibe al
// momento. Lo de dentro del fichero (cabecera e índices) se queda además en la memoria del Worker.

import { EtagMismatch, PMTiles, ResolvedValueCache, type RangeResponse, type Source } from "pmtiles";

type Entorno = {
  CUBO: R2Bucket;
  FICHERO: string;
  ORIGENES: string;
};

/** Lee trozos del fichero directamente del cubo de R2 (sin pasar por internet). */
class FuenteR2 implements Source {
  constructor(
    private readonly cubo: R2Bucket,
    private readonly clave: string,
  ) {}
  getKey() {
    return this.clave;
  }
  async getBytes(offset: number, length: number, _signal?: AbortSignal, etag?: string): Promise<RangeResponse> {
    const obj = await this.cubo.get(this.clave, { range: { offset, length }, onlyIf: etag ? { etagMatches: etag } : undefined });
    if (!obj) throw new Error("No está el mapa en el cubo");
    // Con este error (y no uno cualquiera) la librería tira lo que recordaba del fichero de antes y vuelve a leerlo.
    if (!("body" in obj)) throw new EtagMismatch("El mapa ha cambiado mientras se leía");
    return { data: await obj.arrayBuffer(), etag: obj.etag };
  }
}

// Vive mientras viva el Worker: cabecera e índices del fichero, para no volver a pedirlos en cada trocito.
const memoria = new ResolvedValueCache(50, undefined, async (buf, compresion) => {
  if (compresion === 1 || compresion === 0) return buf; // 0: no se sabe; 1: sin comprimir
  if (compresion === 2) return new Response(new Response(buf).body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  throw new Error("Compresión del mapa que no se conoce");
});

/** España con Canarias, Baleares, Ceuta y Melilla, con algo de margen: fuera de aquí no hay nada que servir. */
const ESPANA = { sur: 27.3, norte: 44.3, oeste: -18.7, este: 4.7 };

/**
 * Si el trocito pedido tiene sentido: «no» (x o y que no existen en ese zoom), «fuera» (no toca España) o «vale».
 * Se mira antes de leer el cubo o de pedir al IGN, para que nadie gaste nuestra cuota pidiendo trocitos al azar.
 */
function comoEs(z: number, x: number, y: number): "no" | "fuera" | "vale" {
  const n = 2 ** z;
  if (z > 22 || x >= n || y >= n) return "no";
  const lon = (i: number) => (i / n) * 360 - 180;
  const lat = (j: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * j) / n))) * 180) / Math.PI;
  const [oeste, este, norte, sur] = [lon(x), lon(x + 1), lat(y), lat(y + 1)];
  return este < ESPANA.oeste || oeste > ESPANA.este || norte < ESPANA.sur || sur > ESPANA.norte ? "fuera" : "vale";
}

/** Respuesta a un trocito que no hay que buscar: vacío (guardable) o mal pedido. */
function sinBuscar(como: "no" | "fuera", cors: Record<string, string> = {}) {
  return como === "no"
    ? new Response("Ese trozo de mapa no existe", { status: 400, headers: cors })
    : new Response(null, { status: 204, headers: { ...cors, "Cache-Control": "public, max-age=604800" } });
}

/**
 * Las fotos del IGN (relieve y satélite) se piden con <img>, que no mira CORS: para que otra web no las sirva a
 * costa de nuestra cuota, si el navegador dice desde qué web viene (Referer) tiene que ser una de las nuestras. Sin
 * Referer se deja pasar (hay navegadores y ajustes de privacidad que no lo mandan).
 */
function deOtraWeb(peticion: Request, entorno: Entorno) {
  const referer = peticion.headers.get("Referer");
  if (!referer) return false;
  try {
    const origen = new URL(referer).origin;
    return !entorno.ORIGENES.split(",").map((o) => o.trim()).includes(origen);
  } catch {
    return true;
  }
}

const TESELA = /^\/espana\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.mvt$/;
const RELIEVE = /^\/relieve\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.jpg$/;
const SATELITE = /^\/satelite\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.jpg$/;

/**
 * El relieve de España (sombreado del terreno) del Instituto Geográfico Nacional (CC BY 4.0, servicios.idee.es),
 * pasado por aquí para que Cloudflare lo guarde un mes cerca de cada usuario: el IGN no pone tiempo de caché.
 */
async function relieve(z: number, x: number, y: number): Promise<Response> {
  if (z < 5 || z > 14) return new Response(null, { status: 204 });
  return delIgn(
    "https://servicios.idee.es/wmts/mdt?service=WMTS&request=GetTile&version=1.0.0&layer=Relieve&style=default" +
      `&tilematrixset=GoogleMapsCompatible&tilematrix=${z}&tilerow=${y}&tilecol=${x}&format=image/jpeg`,
  );
}

/** La foto aérea de España (PNOA, del IGN, CC BY 4.0), igual que el relieve: guardada un mes cerca de cada usuario. */
async function satelite(z: number, x: number, y: number): Promise<Response> {
  if (z < 4 || z > 19) return new Response(null, { status: 204 });
  return delIgn(
    "https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default" +
      `&tilematrixset=GoogleMapsCompatible&tilematrix=${z}&tilerow=${y}&tilecol=${x}&format=image/jpeg`,
  );
}

async function delIgn(url: string): Promise<Response> {
  // Un mes lo bueno; los errores del IGN, solo un minuto (si no, un fallo suyo se quedaría un mes).
  const r = await fetch(url, { cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 2592000, "300-599": 60 } } });
  if (!r.ok || !(r.headers.get("Content-Type") ?? "").startsWith("image/")) return new Response(null, { status: 204 });
  return new Response(r.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=2592000" } });
}

function cabecerasCors(peticion: Request, entorno: Entorno): Record<string, string> {
  const origen = peticion.headers.get("Origin") ?? "";
  const vale = entorno.ORIGENES.split(",").map((o) => o.trim());
  return vale.includes(origen) ? { "Access-Control-Allow-Origin": origen, Vary: "Origin" } : {};
}

export default {
  async fetch(peticion: Request, entorno: Entorno, ctx: ExecutionContext): Promise<Response> {
    const cors = cabecerasCors(peticion, entorno);
    if (peticion.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "GET" } });
    if (peticion.method !== "GET") return new Response("Solo GET", { status: 405 });

    const url = new URL(peticion.url);
    const fuente = new FuenteR2(entorno.CUBO, entorno.FICHERO);
    const mapa = new PMTiles(fuente, memoria);

    // Para que la app sepa que el mapa está (y hasta qué zoom tiene datos).
    if (url.pathname === "/espana.json") {
      const h = await mapa.getHeader();
      return Response.json({ minzoom: h.minZoom, maxzoom: h.maxZoom }, { headers: { ...cors, "Cache-Control": "public, max-age=3600" } });
    }

    const foto = RELIEVE.exec(url.pathname) ?? SATELITE.exec(url.pathname);
    if (foto) {
      if (deOtraWeb(peticion, entorno)) return new Response("Solo para Jauría", { status: 403 });
      const [z, x, y] = [Number(foto[1]), Number(foto[2]), Number(foto[3])];
      const como = comoEs(z, x, y);
      if (como !== "vale") return sinBuscar(como);
      return url.pathname.startsWith("/relieve/") ? relieve(z, x, y) : satelite(z, x, y);
    }

    const m = TESELA.exec(url.pathname);
    if (!m) return new Response("No existe", { status: 404 });
    const como = comoEs(Number(m[1]), Number(m[2]), Number(m[3]));
    if (como !== "vale") return sinBuscar(como, cors);

    // Sin la cabecera Origin en la clave: la caché es la misma para todos; el CORS se pone al responder.
    const clave = new Request(`${url.origin}${url.pathname}`);
    const cache = caches.default;
    let respuesta = await cache.match(clave);
    if (!respuesta) {
      const [z, x, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const tesela = await mapa.getZxy(z, x, y);
      // Un trozo vacío (mar, o fuera de España) también se guarda: así no se vuelve a buscar.
      const cuerpo = tesela?.data && tesela.data.byteLength > 0 ? tesela.data : null;
      respuesta = new Response(cuerpo, {
        status: cuerpo ? 200 : 204,
        headers: {
          "Content-Type": "application/x-protobuf",
          // Una semana en el móvil y en Cloudflare: el fichero se rehace una vez al mes.
          "Cache-Control": "public, max-age=604800",
        },
      });
      ctx.waitUntil(cache.put(clave, respuesta.clone()));
    }
    const conCors = new Response(respuesta.body, respuesta);
    for (const [k, v] of Object.entries(cors)) conCors.headers.set(k, v);
    return conCors;
  },
} satisfies ExportedHandler<Entorno>;
