"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearCliente } from "@/lib/supabase/server";
import { mensajeDeError } from "@/lib/errores";
import { ficherosDe } from "@/lib/fotos";
import { borrarFotos, subirFotos } from "@/lib/fotos-servidor";
import { ES_UUID, SECCIONES_WEB, type EstadoAccion, type SeccionWeb } from "@/lib/tipos";

// La web del club a su gusto (migración 50): orden de los apartados, apartados propios y galería.
// Lo de siempre (textos, color, logo, portada, contacto, botón y sede) lo guarda `guardarWebDelClub` en lib/acciones.ts.
// Quien manda es la base de datos: solo quien administra el club cambia nada de esto.

const MAXIMO_GALERIA = 12;
const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();

async function clubDe(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id, web_galeria").eq("slug", slug).maybeSingle();
  return { supabase, club: data as { id: string; web_galeria: string[] } | null };
}

function alDia(slug: string) {
  revalidatePath(`/c/${slug}`, "layout");
}

/** Qué apartados salen en la web y en qué orden. `null` vuelve al orden de siempre. */
export async function guardarSecciones(slug: string, secciones: string[] | null): Promise<EstadoAccion> {
  let lista: SeccionWeb[] | null = null;
  if (secciones) {
    lista = [...new Set(secciones)].filter((s): s is SeccionWeb => SECCIONES_WEB.some((x) => x.clave === s));
  }
  const { supabase, club } = await clubDe(slug);
  if (!club) return { error: "No se encuentra el club." };
  const { data, error } = await supabase.from("clubes").update({ web_secciones: lista }).eq("id", club.id).select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "Solo quien lo administra puede cambiar su web." };
  alDia(slug);
  return { ok: lista ? "Guardado. La web ya sale en este orden." : "Hecho: la web vuelve al orden de siempre." };
}

function leerBloque(datos: FormData) {
  const titulo = texto(datos, "titulo");
  const cuerpo = texto(datos, "texto");
  if (!titulo) return { error: "Ponle un título al apartado." };
  if (titulo.length > 80) return { error: "El título no puede pasar de 80 letras." };
  if (cuerpo.length > 4000) return { error: "El texto no puede pasar de 4.000 letras." };
  // Un apartado solo con título se queda en un titular suelto en la web: hace falta texto o una foto.
  const conFoto = ficherosDe(datos, "foto").length > 0 || texto(datos, "foto_conservar") !== "";
  if (!cuerpo && !conFoto) return { error: "Escribe algo en el apartado o ponle una foto: solo con el título queda un titular suelto." };
  return { titulo, texto: cuerpo || null };
}

/** Un apartado propio nuevo: título, texto y, si se quiere, una foto. Va al final. */
export async function crearBloque(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const leido = leerBloque(datos);
  if ("error" in leido) return leido;
  const { supabase, club } = await clubDe(slug);
  if (!club) return { error: "No se encuentra el club." };

  const { data: ultimo } = await supabase.from("web_bloques").select("orden").eq("club_id", club.id).order("orden", { ascending: false }).limit(1);
  const [fichero] = ficherosDe(datos, "foto");
  const subida = fichero ? await subirFotos(supabase, club.id, [fichero]) : { rutas: [] };
  if ("error" in subida) return { error: subida.error };

  const { error } = await supabase.from("web_bloques").insert({
    club_id: club.id,
    ...leido,
    foto_ruta: subida.rutas[0] ?? null,
    orden: ((ultimo?.[0]?.orden as number | undefined) ?? 0) + 1,
  });
  if (error) {
    await borrarFotos(supabase, subida.rutas);
    return { error: mensajeDeError(error) };
  }
  alDia(slug);
  return { ok: "Apartado añadido. Ya sale en la web." };
}

/** Corregir un apartado: textos y foto (una nueva sustituye a la anterior; quitada, se queda sin ella). */
export async function guardarBloque(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el apartado." };
  const leido = leerBloque(datos);
  if ("error" in leido) return leido;
  const supabase = await crearCliente();
  const { data: actual } = await supabase.from("web_bloques").select("club_id, foto_ruta").eq("id", id).maybeSingle();
  if (!actual) return { error: "No se encuentra el apartado." };
  const anterior = actual.foto_ruta as string | null;

  let foto_ruta = anterior;
  const nuevas: string[] = [];
  const [fichero] = ficherosDe(datos, "foto");
  if (fichero) {
    const subida = await subirFotos(supabase, actual.club_id as string, [fichero]);
    if ("error" in subida) return { error: subida.error };
    foto_ruta = subida.rutas[0]!;
    nuevas.push(foto_ruta);
  } else if (anterior && !datos.getAll("foto_conservar").includes(anterior)) {
    foto_ruta = null;
  }

  const { data, error } = await supabase.from("web_bloques").update({ ...leido, foto_ruta }).eq("id", id).select("id");
  if (error || !data?.length) {
    await borrarFotos(supabase, nuevas);
    return { error: error ? mensajeDeError(error) : "Solo quien administra el club cambia su web." };
  }
  if (anterior && anterior !== foto_ruta) await borrarFotos(supabase, [anterior]);
  alDia(slug);
  redirect(`/c/${slug}/junta/web#apartados`);
}

export async function borrarBloque(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar." };
  if (!ES_UUID.test(id)) return { error: "No se encuentra el apartado." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("web_bloques").delete().eq("id", id).select("foto_ruta");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo quien administra el club cambia su web." };
  await borrarFotos(supabase, [data[0]!.foto_ruta as string | null]);
  alDia(slug);
  redirect(`/c/${slug}/junta/web#apartados`);
}

/** Galería de la web: hasta 12 fotos. Se quedan las que no se han quitado y se añaden las nuevas al final. */
export async function guardarGaleria(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const { supabase, club } = await clubDe(slug);
  if (!club) return { error: "No se encuentra el club." };
  const antes = club.web_galeria ?? [];
  const pedidas = datos.getAll("galeria_conservar").map(String);
  const conservadas = antes.filter((ruta) => pedidas.includes(ruta));
  const ficheros = ficherosDe(datos, "galeria");
  if (conservadas.length + ficheros.length > MAXIMO_GALERIA) return { error: `Como mucho, ${MAXIMO_GALERIA} fotos en la galería.` };

  const subidas = await subirFotos(supabase, club.id, ficheros);
  if ("error" in subidas) return { error: subidas.error };
  const { data, error } = await supabase
    .from("clubes")
    .update({ web_galeria: [...conservadas, ...subidas.rutas] })
    .eq("id", club.id)
    .select("id");
  if (error || !data?.length) {
    await borrarFotos(supabase, subidas.rutas);
    return { error: error ? mensajeDeError(error) : "Solo quien lo administra puede cambiar su web." };
  }
  await borrarFotos(supabase, antes.filter((ruta) => !conservadas.includes(ruta)));
  alDia(slug);
  return { ok: "Galería guardada. Ya se ve en la web." };
}
