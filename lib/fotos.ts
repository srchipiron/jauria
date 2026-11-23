// Imágenes del club (logo, portada y fotos de noticias) en el almacén de Supabase, cubo público «club».
// Cada fichero va en `<id del club>/<nombre al azar>.webp`; quién puede subir y borrar lo decide la base de datos.
// La subida (que reduce cada imagen en el servidor) está en lib/fotos-servidor.ts.

export const CUBO = "club";
export const MAXIMO_DE_FOTOS = 6;

/** Dirección pública de una imagen guardada, o `null` si no hay. */
export function urlDeFoto(ruta: string | null | undefined): string | null {
  return ruta ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${CUBO}/${ruta}` : null;
}

/** Los ficheros de verdad que vienen en un campo del formulario (un campo de fichero vacío manda uno de 0 bytes). */
export function ficherosDe(datos: FormData, campo: string): File[] {
  return datos.getAll(campo).filter((f): f is File => f instanceof File && f.size > 0);
}
