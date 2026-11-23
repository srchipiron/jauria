import "server-only";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CUBO } from "@/lib/fotos";

// Subida de imágenes al almacén. El servidor NUNCA guarda lo que le llega tal cual: lo abre, lo reduce y lo
// vuelve a escribir en WebP. Así una foto de 8 MB se queda en unos 150-300 KB, un fichero que no sea una imagen
// no pasa, y de paso se van los datos ocultos de la foto (entre ellos, dónde se hizo).
// El almacén, por su parte, no admite más de 1 MB por fichero ni más imágenes que el tope del club (migración 8).

/** Para qué es la imagen: decide a qué tamaño se queda. */
export type ClaseDeImagen = "foto" | "portada" | "logo";

const AJUSTES: Record<ClaseDeImagen, { lado: number; calidad: number }> = {
  foto: { lado: 1600, calidad: 76 },
  portada: { lado: 1920, calidad: 74 },
  logo: { lado: 512, calidad: 88 },
};

/** Lo máximo que se acepta de entrada por fichero (ya llega reducido desde el móvil; esto es por si no). */
const TOPE_DE_ENTRADA = 4 * 1024 * 1024;

async function preparar(fichero: File, clase: ClaseDeImagen): Promise<Buffer | null> {
  const { lado, calidad } = AJUSTES[clase];
  try {
    return await sharp(Buffer.from(await fichero.arrayBuffer()), { limitInputPixels: 50_000_000, failOn: "error" })
      .rotate() // la endereza según venga del móvil, antes de quitarle los datos ocultos
      .resize({ width: lado, height: lado, fit: "inside", withoutEnlargement: true })
      .webp({ quality: calidad })
      .toBuffer();
  } catch {
    return null; // no es una imagen que se pueda abrir
  }
}

/** Reduce y sube imágenes a la carpeta del club. Devuelve sus rutas, o el motivo si algo no vale. */
export async function subirFotos(
  supabase: SupabaseClient,
  clubId: string,
  ficheros: File[],
  clase: ClaseDeImagen = "foto",
): Promise<{ rutas: string[] } | { error: string }> {
  if (!ficheros.length) return { rutas: [] };
  if (ficheros.some((f) => f.size > TOPE_DE_ENTRADA)) return { error: "Alguna imagen pesa demasiado. Prueba con otra o hazle una captura." };

  const preparadas: Buffer[] = [];
  for (const fichero of ficheros) {
    const lista = await preparar(fichero, clase);
    if (!lista) return { error: "Alguno de los ficheros no es una foto que se pueda abrir (vale JPG, PNG o WebP)." };
    preparadas.push(lista);
  }

  // Antes de subir nada: ¿caben? (El almacén lo vuelve a comprobar fichero a fichero.)
  const { data: uso } = await supabase.rpc("uso_de_imagenes", { p_club: clubId });
  const { usadas, limite } = ((uso as { usadas: number; limite: number }[] | null)?.[0]) ?? { usadas: 0, limite: 0 };
  if (usadas + preparadas.length > limite) {
    return { error: `El club tiene ${usadas} imágenes guardadas y su tope es ${limite}. Borra noticias antiguas con fotos para hacer sitio.` };
  }

  const rutas: string[] = [];
  for (const datos of preparadas) {
    const ruta = `${clubId}/${crypto.randomUUID()}.webp`;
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
