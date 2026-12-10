"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// Buzón anónimo para la junta (migración 146). Nadie puede leer quién escribe; ni esta parte lo pide.

function repasar(slug: string) {
  revalidatePath(`/c/${slug}/buzon`);
}

export async function enviarAlBuzon(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const texto = String(datos.get("texto") ?? "").trim();
  const para = datos.get("para") === "presidencia" ? "presidencia" : "junta";
  if (!texto) return { error: "Escribe lo que quieras contar." };
  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No encontramos el club." };
  const { error } = await supabase.rpc("buzon_enviar", { p_club: club.id, p_texto: texto, p_para: para });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Enviado. No saben que eres tú. Cuando contesten, te avisamos aquí." };
}

export async function responderBuzon(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const respuesta = String(datos.get("respuesta") ?? "").trim();
  if (!ES_UUID.test(id)) return { error: "No encontramos ese mensaje." };
  if (!respuesta) return { error: "Escribe la respuesta." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("buzon_responder", { p_mensaje: id, p_respuesta: respuesta });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Contestado. Le llega el aviso en la app (sin saber quién eres de la junta)." };
}

export async function borrarDelBuzon(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No encontramos ese mensaje." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("buzon_borrar", { p_mensaje: id });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Borrado." };
}
