import "server-only";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CUBO } from "@/lib/fotos";

// Subida de imágenes al almacén. El servidor NUNCA guarda lo que le llega tal cual: lo abre, lo reduce y lo
// vuelve a escribir en WebP. Así una foto de 8 MB se queda en unos 150-300 KB, un fichero que no sea una imagen
// no pasa, y de paso se van los datos ocultos de la foto (entre ellos, dónde se hizo).
// El almacén, por su parte, no admite más de 1 MB por fichero ni más imágenes que el tope del club (migración 8).

/** Para qué es la imagen: decide a qué tamaño se queda. */
export type ClaseDeImagen = "foto" | "portada" | "logo" | "cara" | "moto" | "cartel";

const AJUSTES: Record<ClaseDeImagen, { lado: number; calidad: number }> = {
  foto: { lado: 1600, calidad: 76 },
  portada: { lado: 1920, calidad: 74 },
  logo: { lado: 512, calidad: 88 },
  cara: { lado: 512, calidad: 80 },
  moto: { lado: 1280, calidad: 76 },
  cartel: { lado: 1600, calidad: 78 },
};

/** Carpeta del almacén donde cada socio guarda su foto y la de su moto. */
export const carpetaDeUsuario = (usuarioId: string) => `u/${usuarioId}`;

/** Lo máximo que se acepta de entrada por fichero (ya llega reducido desde el móvil; esto es por si no). */
const TOPE_DE_ENTRADA = 4 * 1024 * 1024;

async function preparar(fichero: File, clase: ClaseDeImagen): Promise<Buffer | null> {
  const { lado, calidad } = AJUSTES[clase];
  try {
    // 24 megapíxeles bastan para cualquier foto de móvil y no dejan agotar la memoria con imágenes gigantes.
    const entrada = sharp(Buffer.from(await fichero.arrayBuffer()), { limitInputPixels: 24_000_000, failOn: "error" });
    // Solo fotos de verdad: nada de SVG, PDF u otros formatos que la librería sabría abrir.
    const { format } = await entrada.metadata();
    if (!format || !["jpeg", "png", "webp", "heif", "avif"].includes(format)) return null;
    return await entrada
      .rotate() // la endereza según venga del móvil, antes de quitarle los datos ocultos
      .resize({ width: lado, height: lado, fit: "inside", withoutEnlargement: true })
      .webp({ quality: calidad })
      .toBuffer();
  } catch {
    return null; // no es una imagen que se pueda abrir
  }
}

/**
 * Reduce y sube imágenes a una carpeta del almacén: la de un club (su id) o la de un socio (`carpetaDeUsuario`).
 * Devuelve sus rutas, o el motivo si algo no vale.
 */
export async function subirFotos(
  supabase: SupabaseClient,
  carpeta: string,
  ficheros: File[],
  clase: ClaseDeImagen = "foto",
  /** Principio del nombre del fichero (las fotos de galería llevan «g.<id del socio>.»). */
  prefijo = "",
): Promise<{ rutas: string[] } | { error: string }> {
  const deUnSocio = carpeta.startsWith("u/");
  if (!ficheros.length) return { rutas: [] };
  if (ficheros.some((f) => f.size > TOPE_DE_ENTRADA)) return { error: "Alguna imagen pesa demasiado. Prueba con otra o hazle una captura." };

  const preparadas: Buffer[] = [];
  for (const fichero of ficheros) {
    const lista = await preparar(fichero, clase);
    if (!lista) return { error: "Alguno de los ficheros no es una foto que se pueda abrir (vale JPG, PNG o WebP)." };
    preparadas.push(lista);
  }

  // Antes de subir nada al club: ¿caben? (El almacén lo vuelve a comprobar fichero a fichero, también para los socios.)
  if (!deUnSocio) {
    const { data: uso } = await supabase.rpc("uso_de_imagenes", { p_club: carpeta });
    const { usadas, limite } = ((uso as { usadas: number; limite: number }[] | null)?.[0]) ?? { usadas: 0, limite: 0 };
    if (usadas + preparadas.length > limite) {
      return { error: `El club tiene ${usadas} imágenes guardadas y su tope es ${limite}. Borra noticias antiguas con fotos para hacer sitio.` };
    }
  }

  const rutas: string[] = [];
  for (const datos of preparadas) {
    const ruta = `${carpeta}/${prefijo}${crypto.randomUUID()}.webp`;
    const { error } = await supabase.storage.from(CUBO).upload(ruta, datos, { contentType: "image/webp", cacheControl: "31536000" });
    if (error) {
      await borrarFotos(supabase, rutas);
      return { error: "No se han podido subir las imágenes. Comprueba que tienes permiso e inténtalo de nuevo." };
    }
    rutas.push(ruta);
  }
  return { rutas };
}

/** Quita imágenes del almacén. Si falla no se corta nada: como mucho queda un fichero suelto. */
export async function borrarFotos(supabase: SupabaseClient, rutas: (string | null | undefined)[]) {
  const validas = rutas.filter((r): r is string => Boolean(r));
  if (validas.length) await supabase.storage.from(CUBO).remove(validas);
}
