import "server-only";
import { AwsClient } from "aws4fetch";

// El almacén de las fotos, por el protocolo S3: en la nube es Cloudflare R2 (guardar 10 GB, gratis; servirlas, gratis
// siempre) y en el ordenador, el almacén S3 del Supabase local. El mismo código para los dos.
//
//   ALMACEN_URL            R2: https://<cuenta>.r2.cloudflarestorage.com · local: http://127.0.0.1:56321/storage/v1/s3
//   ALMACEN_CUBO           el cubo (local: «club»)
//   ALMACEN_REGION         R2: «auto» · local: «local»
//   ALMACEN_CLAVE_ID / ALMACEN_CLAVE_SECRETA   las claves de acceso (solo en el servidor)
//
// Quién puede subir o borrar cada foto lo decide la base de datos (tabla `imagenes`): este módulo solo mueve ficheros.

type Ajustes = { url: string; cubo: string; cliente: AwsClient };
let ajustes: Ajustes | null | undefined;

function leer(): Ajustes | null {
  if (ajustes !== undefined) return ajustes;
  const url = (process.env.ALMACEN_URL ?? "").trim().replace(/\/+$/, "");
  const id = (process.env.ALMACEN_CLAVE_ID ?? "").trim();
  const secreto = (process.env.ALMACEN_CLAVE_SECRETA ?? "").trim();
  if (!url || !id || !secreto) return (ajustes = null);
  ajustes = {
    url,
    cubo: (process.env.ALMACEN_CUBO ?? "club").trim(),
    cliente: new AwsClient({ accessKeyId: id, secretAccessKey: secreto, service: "s3", region: (process.env.ALMACEN_REGION ?? "auto").trim() }),
  };
  return ajustes;
}

/** ¿Está configurado el almacén? Sin él no se pueden subir fotos. */
export function almacenListo() {
  return leer() !== null;
}

// Ninguna clave con trozos vacíos, «.» o «..»: así no se puede salir de la carpeta de un club (ni del cubo).
const direccion = (a: Ajustes, clave: string) => {
  const trozos = clave.split("/");
  if (!clave || trozos.some((t) => t === "" || t.startsWith("."))) throw new Error("Ruta de fichero no válida.");
  return `${a.url}/${a.cubo}/${trozos.map(encodeURIComponent).join("/")}`;
};

/** Guarda un fichero. Las fotos no cambian nunca (cada una tiene su nombre al azar): se guardan para un año en caché. */
export async function guardar(clave: string, datos: Uint8Array, tipo = "image/webp", cache = "public, max-age=31536000, immutable") {
  const a = leer();
  if (!a) throw new Error("El almacén de fotos no está configurado.");
  const respuesta = await a.cliente.fetch(direccion(a, clave), {
    method: "PUT",
    // De una pieza y diciendo cuánto pesa: R2 rechaza los envíos «a trozos» (sin Content-Length).
    body: datos.slice().buffer as ArrayBuffer,
    headers: { "Content-Type": tipo, "Content-Length": String(datos.byteLength), "Cache-Control": cache },
  });
  if (!respuesta.ok) {
    // El almacén explica el motivo en su respuesta (código y mensaje; nunca lleva la clave).
    const cuerpo = await respuesta.text().catch(() => "");
    const motivo = [/<Code>([^<]*)<\/Code>/.exec(cuerpo)?.[1], /<Message>([^<]*)<\/Message>/.exec(cuerpo)?.[1]].filter(Boolean).join(": ");
    throw new Error(`No se ha podido guardar la foto (${respuesta.status}${motivo ? ` · ${motivo.slice(0, 200)}` : ""}).`);
  }
}

/** ¿Está ya guardado ese fichero? */
export async function existe(clave: string) {
  const a = leer();
  if (!a) return false;
  const r = await a.cliente.fetch(direccion(a, clave), { method: "HEAD" }).catch(() => null);
  return Boolean(r?.ok);
}

/** Borra ficheros. Si alguno ya no estaba, no pasa nada: como mucho queda un fichero suelto. */
export async function quitar(claves: string[]) {
  const a = leer();
  if (!a || !claves.length) return;
  await Promise.all(claves.map((clave) => a.cliente.fetch(direccion(a, clave), { method: "DELETE" }).catch(() => undefined)));
}

/** Lee un fichero del almacén (para los documentos, que se sirven a través de la app). null si no está. */
export async function leerFichero(clave: string): Promise<Response | null> {
  const a = leer();
  if (!a) return null;
  const r = await a.cliente.fetch(direccion(a, clave), { method: "GET" }).catch(() => null);
  return r?.ok ? r : null;
}
