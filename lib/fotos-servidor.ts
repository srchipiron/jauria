import "server-only";
import sharp, { type Sharp } from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { existe, guardar, quitar, almacenListo } from "@/lib/almacen";
import { clavePequena } from "@/lib/fotos";
import { todas } from "@/lib/supabase/todas";

// Subida de imágenes. El servidor NUNCA guarda lo que le llega tal cual: lo abre, lo reduce y lo vuelve a escribir en
// WebP (con los ajustes que más comprimen sin que se note). Así una foto de 8 MB se queda en unos 150 KB, un fichero
// que no sea una imagen no pasa, y de paso se van los datos ocultos de la foto (entre ellos, dónde se hizo).
//
// De cada foto se guardan dos tamaños en el almacén (Cloudflare R2): la grande y una pequeña (640 px, unos 30 KB) para
// listas, tarjetas y avatares. Antes de guardar nada, la foto se registra en `imagenes` con la sesión de quien sube:
// si la base de datos dice que no (sin permiso, o el club está lleno), no se guarda nada.

/** Para qué es la imagen: decide a qué tamaño se queda. */
export type ClaseDeImagen = "foto" | "portada" | "logo" | "cara" | "moto" | "cartel";

// El equilibrio (v0.46.0): nítidas a pantalla completa en un móvil y en un portátil, sin guardar más de lo que se ve.
// Una foto queda en unos 200-250 KB más 40 KB de la pequeña (antes, 150 + 30). El almacén (Cloudflare R2) regala 10 GB y
// no cobra por enseñarlas: caben unas 35.000 fotos; pasado eso son unos 0,015 $ por GB y mes. Subir de 1920 px apenas
// se nota y dobla el peso, así que no compensa.
const AJUSTES: Record<ClaseDeImagen, { lado: number; calidad: number }> = {
  foto: { lado: 1920, calidad: 78 },
  portada: { lado: 2200, calidad: 78 },
  logo: { lado: 512, calidad: 88 },
  cara: { lado: 512, calidad: 82 },
  moto: { lado: 1920, calidad: 78 },
  // Los carteles llevan letra: con menos compresión no salen bordes sucios alrededor del texto.
  cartel: { lado: 2048, calidad: 84 },
};
/** La versión pequeña: nítida en una tarjeta o un avatar también en móviles de pantalla muy densa. */
const PEQUENA = { lado: 720, calidad: 72 };
/** Lo que ocupa de media una foto guardada con sus dos tamaños, para las cuentas del almacén. */
export const PESO_MEDIO_MB = 0.27;
/** Lo que el almacén regala (Cloudflare R2). */
export const ALMACEN_GRATIS_GB = 10;
/** «effort» 6 es lo que más comprime (tarda algo más en el servidor, no en el móvil). */
const WEBP = { effort: 6, smartSubsample: true } as const;

/** Carpeta del almacén donde cada socio guarda su foto y la de su moto. */
export const carpetaDeUsuario = (usuarioId: string) => `u/${usuarioId}`;

/** Lo máximo que se acepta de entrada por fichero (ya llega reducido desde el móvil; esto es por si no). */
const TOPE_DE_ENTRADA = 4 * 1024 * 1024;

type Preparada = { grande: Buffer; pequena: Buffer };

/** Las dos versiones de una imagen ya abierta. */
async function versiones(entrada: Sharp, clase: ClaseDeImagen): Promise<Preparada> {
  const { lado, calidad } = AJUSTES[clase];
  const derecha = entrada.rotate(); // la endereza según venga del móvil, antes de quitarle los datos ocultos
  const [grande, pequena] = await Promise.all([
    derecha.clone().resize({ width: lado, height: lado, fit: "inside", withoutEnlargement: true }).webp({ quality: calidad, ...WEBP }).toBuffer(),
    derecha
      .clone()
      .resize({ width: PEQUENA.lado, height: PEQUENA.lado, fit: "inside", withoutEnlargement: true })
      .webp({ quality: PEQUENA.calidad, ...WEBP })
      .toBuffer(),
  ]);
  return { grande, pequena };
}

async function preparar(fichero: File, clase: ClaseDeImagen): Promise<Preparada | null> {
  try {
    // 24 megapíxeles bastan para cualquier foto de móvil y no dejan agotar la memoria con imágenes gigantes.
    const entrada = sharp(Buffer.from(await fichero.arrayBuffer()), { limitInputPixels: 24_000_000, failOn: "error" });
    // Solo fotos de verdad: nada de SVG, PDF u otros formatos que la librería sabría abrir.
    const { format } = await entrada.metadata();
    if (!format || !["jpeg", "png", "webp", "heif", "avif"].includes(format)) return null;
    return await versiones(entrada, clase);
  } catch {
    return null; // no es una imagen que se pueda abrir
  }
}

/** Guarda las dos versiones en el almacén; si falla, no deja ninguna. */
async function guardarVersiones(ruta: string, p: Preparada) {
  try {
    await Promise.all([guardar(ruta, p.grande), guardar(clavePequena(ruta), p.pequena)]);
  } catch (e) {
    await quitar([ruta, clavePequena(ruta)]);
    throw e;
  }
}

/**
 * Reduce, registra y guarda imágenes en una carpeta: la de un club (su id) o la de un socio (`carpetaDeUsuario`).
 * `supabase` es el cliente con la sesión de quien sube (la base de datos decide si puede). Devuelve sus rutas, o el
 * motivo si algo no vale.
 */
export async function subirFotos(
  supabase: SupabaseClient,
  carpeta: string,
  ficheros: File[],
  clase: ClaseDeImagen = "foto",
  /** Principio del nombre del fichero (las fotos de galería llevan «g.<id del socio>.», los carteles «cartel.»). */
  prefijo = "",
): Promise<{ rutas: string[] } | { error: string }> {
  const deUnSocio = carpeta.startsWith("u/");
  if (!ficheros.length) return { rutas: [] };
  if (!almacenListo()) return { error: "Ahora mismo no se pueden subir fotos. Avisa a la administración de Jauría." };
  if (ficheros.some((f) => f.size > TOPE_DE_ENTRADA)) return { error: "Alguna imagen pesa demasiado. Prueba con otra o hazle una captura." };

  const preparadas: Preparada[] = [];
  for (const fichero of ficheros) {
    const lista = await preparar(fichero, clase);
    if (!lista) return { error: "Alguno de los ficheros no es una foto que se pueda abrir (vale JPG, PNG o WebP)." };
    preparadas.push(lista);
  }

  // Antes de subir nada al club: ¿caben? (La base de datos lo vuelve a comprobar foto a foto, también para los socios.)
  if (!deUnSocio) {
    const { data: uso } = await supabase.rpc("uso_de_imagenes", { p_club: carpeta });
    const fila = (uso as { usadas: number; limite: number }[] | null)?.[0];
    if (!fila) return { error: "No puedes subir fotos aquí." };
    const { usadas, limite } = fila;
    if (usadas + preparadas.length > limite) {
      return { error: `Ya hay ${usadas} imágenes guardadas y el tope es ${limite}. Borra noticias antiguas con fotos para hacer sitio.` };
    }
  }

  const rutas: string[] = [];
  for (const p of preparadas) {
    const ruta = `${carpeta}/${prefijo}${crypto.randomUUID()}.webp`;
    // Primero se registra con la sesión de quien sube: si no puede (o no cabe), aquí se para.
    const { error: noPuede } = await supabase.from("imagenes").insert({ ruta });
    if (noPuede) {
      await borrarFotos(supabase, rutas);
      return { error: "No se han podido subir las imágenes. Comprueba que tienes permiso y que queda sitio, e inténtalo de nuevo." };
    }
    try {
      await guardarVersiones(ruta, p);
    } catch {
      await supabase.from("imagenes").delete().eq("ruta", ruta);
      await borrarFotos(supabase, rutas);
      return { error: "No se han podido guardar las imágenes. Inténtalo de nuevo en un momento." };
    }
    rutas.push(ruta);
  }
  return { rutas };
}

/**
 * Para la administración y el laboratorio (con la clave de servicio): registra y guarda una imagen ya hecha en una
 * ruta concreta, sin pasar por las reglas de los socios.
 */
export async function guardarImagenComoSistema(servicio: SupabaseClient, ruta: string, imagen: Buffer, clase: ClaseDeImagen = "foto") {
  const p = await versiones(sharp(imagen, { limitInputPixels: 24_000_000 }), clase);
  const { error } = await servicio.from("imagenes").insert({ ruta });
  if (error) throw new Error(error.message);
  try {
    await guardarVersiones(ruta, p);
  } catch (e) {
    await servicio.from("imagenes").delete().eq("ruta", ruta);
    throw e;
  }
}

/**
 * Quita imágenes: las borra del registro con la sesión de quien lo pide (solo las que puede borrar) y después sus
 * ficheros, los dos tamaños. Con el cliente de servicio, las borra todas. Si algo falla no se corta nada: como mucho
 * queda un fichero suelto.
 */
export async function borrarFotos(supabase: SupabaseClient, rutas: (string | null | undefined)[]) {
  const validas = [...new Set(rutas.filter((r): r is string => Boolean(r)))];
  if (!validas.length) return;
  // De 100 en 100: las rutas van en la dirección de la petición, que no puede ser tan larga como se quiera.
  for (let i = 0; i < validas.length; i += 100) {
    const { data, error } = await supabase.from("imagenes").delete().in("ruta", validas.slice(i, i + 100)).select("ruta");
    if (error) console.error(`[fotos] sin quitar del registro: ${error.message}`);
    await quitarFicheros((data ?? []).map((f) => f.ruta as string));
  }
}

/** Lo de `rutasDe({ usuario })` cuando la cuenta ya se ha borrado: sus fotos y sus voces (que no están en `imagenes`). */
export async function borrarFicherosDeCuenta(servicio: SupabaseClient, rutas: string[]) {
  await borrarFotos(servicio, rutas);
  await quitarFicheros(rutas.filter((r) => ES_VOZ.test(r)));
}
const ES_VOZ = /\/v\.[0-9a-f-]{36}\.\w+$/;

/** Solo los ficheros (los dos tamaños), cuando su registro ya se ha ido (al borrar un club, por ejemplo). */
export async function quitarFicheros(rutas: string[]) {
  for (let i = 0; i < rutas.length; i += 50) await quitar(rutas.slice(i, i + 50).flatMap((r) => [r, clavePequena(r)]));
}

/**
 * Para pasar a R2 las fotos que ya había en el almacén de Supabase de un sitio: copia de cada una la grande tal cual y
 * hace la pequeña. Por tandas (las que ya tienen sus dos tamaños en R2 se saltan), para no pasarse del tiempo del servidor.
 */
export async function copiarFotosAntiguas(servicio: SupabaseClient, tanda = 40) {
  const origen = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/club`;
  const rutas = (await todas<{ ruta: string }>((desde, hasta) => servicio.from("imagenes").select("ruta").order("ruta").range(desde, hasta))).map((f) => f.ruta);
  let copiadas = 0;
  let yaEstaban = 0;
  const fallos: string[] = [];
  for (const ruta of rutas) {
    if (copiadas + fallos.length >= tanda) break;
    if ((await existe(ruta)) && (await existe(clavePequena(ruta)))) {
      yaEstaban++;
      continue;
    }
    try {
      const r = await fetch(`${origen}/${ruta}`);
      if (!r.ok) throw new Error(`no se descarga (${r.status})`);
      const original = Buffer.from(await r.arrayBuffer());
      const pequena = await sharp(original)
        .resize({ width: PEQUENA.lado, height: PEQUENA.lado, fit: "inside", withoutEnlargement: true })
        .webp({ quality: PEQUENA.calidad, ...WEBP })
        .toBuffer();
      await guardarVersiones(ruta, { grande: original, pequena });
      copiadas++;
    } catch (e) {
      fallos.push(`${ruta}: ${(e as Error).message}`);
    }
  }
  return { total: rutas.length, copiadas, yaEstaban, fallos };
}

/**
 * Las rutas que son de una persona (su foto, la de su moto y sus fotos de galería) o de un club, para borrarlas con la
 * cuenta o con el club. Las fotos que alguien subió a las noticias de su club son del club: se quedan.
 */
export async function rutasDe(servicio: SupabaseClient, de: { usuario: string } | { club: string }): Promise<string[]> {
  // Enteras (la API corta a 1.000): lo que no salga aquí se queda para siempre en el almacén.
  const imagenes = await todas<{ ruta: string }>((desde, hasta) => {
    const consulta = servicio.from("imagenes").select("ruta");
    return ("club" in de ? consulta.like("ruta", `${de.club}/%`) : consulta.or(`ruta.like.u/${de.usuario}/%,ruta.like.%/g.${de.usuario}.%`)).order("ruta").range(desde, hasta);
  });
  const rutas = imagenes.map((f) => f.ruta);
  // Los documentos del club (migración 44) van al mismo almacén y se van con él.
  if ("club" in de) {
    const { data: documentos } = await servicio.from("documentos").select("ruta").eq("club_id", de.club).limit(1000);
    rutas.push(...(documentos ?? []).map((d) => d.ruta as string));
    // Y los justificantes de sus cuentas (migración 116).
    const justificantes = await todas<{ justificante_ruta: string }>((desde, hasta) =>
      servicio.from("movimientos").select("justificante_ruta").eq("club_id", de.club).not("justificante_ruta", "is", null).order("id").range(desde, hasta),
    );
    rutas.push(...justificantes.map((j) => j.justificante_ruta));
  }
  // Y los mensajes de voz de la radio de la ruta (migración 49): del club, o los que grabó la persona.
  const audios = await todas<{ audio_ruta: string }>((desde, hasta) => {
    const voces = servicio.from("chat_mensajes").select("audio_ruta").not("audio_ruta", "is", null);
    return ("club" in de ? voces.eq("club_id", de.club) : voces.eq("autor_id", de.usuario)).order("id").range(desde, hasta);
  });
  rutas.push(...audios.map((a) => a.audio_ruta));
  return rutas;
}

/**
 * Los ficheros de los papeles de la moto de «Mi taller» (migración 163), de una persona o de una de sus motos. Se leen
 * antes de borrar la cuenta o la moto (sus filas se van solas con ellas) para quitar después los ficheros con `quitar`.
 */
export async function rutasDePapeles(servicio: SupabaseClient, de: { usuario: string } | { moto: string; usuario: string }): Promise<string[]> {
  let consulta = servicio.from("taller_papeles").select("ruta").eq("usuario_id", de.usuario).limit(1000);
  if ("moto" in de) consulta = consulta.eq("moto_id", de.moto);
  const { data } = await consulta;
  return (data ?? []).map((p) => p.ruta as string);
}

/** Quita los ficheros de los papeles (sin tamaño pequeño: no son fotos de la galería). */
export async function quitarPapeles(rutas: string[]) {
  if (rutas.length) await quitar(rutas);
}
