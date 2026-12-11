// El mapa de España en trocitos («teselas»), servido desde Cloudflare y guardado cerca de cada usuario.
//
// El fichero entero (`espana.pmtiles`, casi 2 GB en R2) es demasiado grande para que Cloudflare lo guarde en su caché,
// así que cada trocito que pedía el móvil viajaba hasta el almacén. Aquí el Worker saca el trocito del fichero una vez
// y lo deja en la caché de Cloudflare con su propia dirección: la siguiente persona que mira esa zona lo recibe al
// momento. Lo de dentro del fichero (cabecera e índices) se queda además en la memoria del Worker.

import { PMTiles, ResolvedValueCache, type RangeResponse, type Source } from "pmtiles";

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
    if (!("body" in obj)) throw new Error("El mapa ha cambiado mientras se leía");
    return { data: await obj.arrayBuffer(), etag: obj.etag };
  }
}

// Vive mientras viva el Worker: cabecera e índices del fichero, para no volver a pedirlos en cada trocito.
const memoria = new ResolvedValueCache(50, undefined, async (buf, compresion) => {
  if (compresion === 1 || compresion === 0) return buf; // 0: no se sabe; 1: sin comprimir
  if (compresion === 2) return new Response(new Response(buf).body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  throw new Error("Compresión del mapa que no se conoce");
});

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
  const r = await fetch(url, { cf: { cacheEverything: true, cacheTtl: 2592000 } });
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

    const r = RELIEVE.exec(url.pathname);
    if (r) return relieve(Number(r[1]), Number(r[2]), Number(r[3]));
    const sa = SATELITE.exec(url.pathname);
    if (sa) return satelite(Number(sa[1]), Number(sa[2]), Number(sa[3]));

    const m = TESELA.exec(url.pathname);
    if (!m) return new Response("No existe", { status: 404 });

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
