// Las fotos (logo, portada, noticias, perfiles, galerías y carteles) en el almacén de fotos: Cloudflare R2 en la nube,
// el almacén del Supabase local en el ordenador. Cada fichero va en `<id del club>/<nombre al azar>.webp` o en
// `u/<id del socio>/…`; quién puede subir y borrar lo decide la base de datos (tabla `imagenes`).
// De cada foto se guardan dos tamaños: el grande (`….webp`) y uno pequeño para listas y avatares (`….p.webp`).
// La subida (que rehace cada imagen en el servidor) está en lib/fotos-servidor.ts.

export const MAXIMO_DE_FOTOS = 6;

/**
 * Dónde se ven las fotos: `NEXT_PUBLIC_FOTOS_URL` (el dominio del cubo de R2, p. ej. https://fotos.jauria.club) o, si no
 * está, el cubo público del Supabase de cada sitio (el ordenador y las fotos de antes de pasar a R2).
 */
const BASE = (process.env.NEXT_PUBLIC_FOTOS_URL || `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/club`).replace(/\/+$/, "");

/** Clave de la versión pequeña de una foto. */
export const clavePequena = (ruta: string) => ruta.replace(/\.webp$/, ".p.webp");

/**
 * Dirección pública de una imagen guardada, o `null` si no hay. `pequena` para listas, tarjetas y avatares
 * (unos 30 KB en vez de 200): la grande solo cuando se abre la foto o va a lo ancho de la pantalla.
 */
export function urlDeFoto(ruta: string | null | undefined, tamano: "grande" | "pequena" = "grande"): string | null {
  if (!ruta) return null;
  return `${BASE}/${tamano === "pequena" && ruta.endsWith(".webp") ? clavePequena(ruta) : ruta}`;
}

/** Los ficheros de verdad que vienen en un campo del formulario (un campo de fichero vacío manda uno de 0 bytes). */
export function ficherosDe(datos: FormData, campo: string): File[] {
  return datos.getAll(campo).filter((f): f is File => f instanceof File && f.size > 0);
}
