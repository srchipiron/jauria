"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// Normas del club con puntos en el carné (migración 146). Quién puede qué lo decide la base de datos.

async function idDelClub(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  return { supabase, clubId: (data?.id as string | undefined) ?? null };
}

function repasar(slug: string) {
  revalidatePath(`/c/${slug}/normas`, "layout");
  revalidatePath(`/c/${slug}/carne`);
}

/** La junta pone una norma nueva o cambia una (número, texto y puntos que quita). */
export async function guardarNorma(slug: string, id: string | null, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const numero = Number(String(datos.get("numero") ?? "").trim());
  const texto = String(datos.get("texto") ?? "").trim();
  const puntos = Number(String(datos.get("puntos") ?? "0").trim() || "0");
  if (!Number.isInteger(numero) || numero < 1 || numero > 999) return { error: "Pon el número de la norma (1, 2, 3…)." };
  if (!texto) return { error: "Escribe la norma." };
  if (!Number.isInteger(puntos) || puntos < 0 || puntos > 100) return { error: "Los puntos que quita, de 0 a 100." };
  if (id && !ES_UUID.test(id)) return { error: "No encontramos esa norma." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  // Dos normas con el mismo número no se dejan: en las faltas y en el carné «Norma 3» tiene que ser una sola.
  const { data: iguales } = await supabase.from("normas").select("id").eq("club_id", clubId).eq("numero", numero);
  if ((iguales ?? []).some((n) => n.id !== id)) {
    const { data: numeros } = await supabase.from("normas").select("numero").eq("club_id", clubId);
    const usados = new Set((numeros ?? []).map((n) => Number(n.numero)));
    let libre = 1;
    while (usados.has(libre)) libre++;
    return { error: `Ya hay una norma con el número ${numero}. El primero libre es el ${libre}.` };
  }
  const fila = { numero, texto, puntos };
  const { data, error } = id
    ? await supabase.from("normas").update(fila).eq("id", id).select("id")
    : await supabase.from("normas").insert({ club_id: clubId, ...fila }).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo la junta cambia las normas." };
  repasar(slug);
  return { ok: id ? "Guardada." : `Norma ${numero} añadida.` };
}

export async function quitarNorma(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No encontramos esa norma." };
  const supabase = await crearCliente();
  const { error } = await supabase.from("normas").delete().eq("id", id);
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Norma quitada. Las faltas ya apuntadas siguen igual." };
}

/** Con cuántos puntos empieza cada uno (quien administra el club). */
export async function guardarPuntosDelCarne(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const puntos = Number(String(datos.get("puntos_carne") ?? "").trim());
  if (!Number.isInteger(puntos) || puntos < 1 || puntos > 100) return { error: "Pon de 1 a 100 puntos." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { data, error } = await supabase.from("clubes").update({ puntos_carne: puntos }).eq("id", clubId).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo quien administra el club cambia esto." };
  repasar(slug);
  return { ok: `Hecho: cada uno empieza con ${puntos} puntos.` };
}

/** La junta apunta una falta: persona, norma y una nota si quiere. */
export async function ponerFalta(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const usuario = String(datos.get("usuario") ?? "");
  const norma = String(datos.get("norma") ?? "");
  const nota = String(datos.get("nota") ?? "").trim();
  if (!ES_UUID.test(usuario)) return { error: "Elige a quién." };
  if (!ES_UUID.test(norma)) return { error: "Elige qué norma se ha saltado." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { error } = await supabase.rpc("poner_falta", { p_club: clubId, p_usuario: usuario, p_norma: norma, p_nota: nota || null });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Falta apuntada. Le avisamos en la app." };
}

/** La junta quita una falta (se equivocó o la perdona): vuelven los puntos. */
export async function quitarFalta(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No encontramos esa falta." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("faltas").delete().eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo la junta quita faltas." };
  repasar(slug);
  return { ok: "Falta quitada: le vuelven los puntos." };
}

/** «Las he leído». */
export async function aceptarNormas(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { error } = await supabase.rpc("normas_aceptar", { p_club: clubId });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Gracias. Si la junta las cambia, te avisamos para que les eches otro vistazo." };
}

/** Quien tiene la falta da su versión. */
export async function darMiVersion(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const texto = String(datos.get("version") ?? "").trim();
  if (!ES_UUID.test(id)) return { error: "No encontramos esa falta." };
  if (!texto) return { error: "Escribe tu versión." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("falta_dar_version", { p_falta: id, p_texto: texto });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Enviada a la junta." };
}
