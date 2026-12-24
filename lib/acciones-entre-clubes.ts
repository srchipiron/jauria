"use server";

import { revalidatePath } from "next/cache";
import type { ClubParaInvitar } from "@/lib/entre-clubes";
import { mensajeDeError } from "@/lib/errores";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// Salidas entre clubes. Quién puede invitar, aceptar o apuntarse lo decide la base de datos (JAU129 a JAU132), y todo pasa por sus funciones.

/** Clubes para invitar a una salida, buscando por nombre, pueblo o provincia. */
export async function buscarClubesParaInvitar(salidaId: string, texto: string): Promise<ClubParaInvitar[]> {
  if (!ES_UUID.test(salidaId)) return [];
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("clubes_para_invitar", { p_salida: salidaId, p_texto: texto.slice(0, 60) });
  return (data ?? []) as ClubParaInvitar[];
}

export async function invitarClub(slug: string, salidaId: string, clubId: string): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId) || !ES_UUID.test(clubId)) return { error: "No se encuentra ese club." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("invitar_club", { p_salida: salidaId, p_club: clubId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
  return { ok: "Invitación enviada. Le saldrá a quien organiza las salidas en ese club." };
}

export async function quitarInvitacion(slug: string, salidaId: string, clubId: string): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId) || !ES_UUID.test(clubId)) return { error: "No se encuentra esa invitación." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("quitar_invitacion", { p_salida: salidaId, p_club: clubId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
  revalidatePath(`/c/${slug}/con-otros-clubes`);
  return { ok: "Invitación quitada." };
}

/** Desde el club invitado: «Vamos» o «Esta vez no». */
export async function responderInvitacion(slug: string, salidaId: string, vamos: boolean): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra esa invitación." };
  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No se encuentra el club." };
  const { error } = await supabase.rpc("responder_invitacion", { p_club: club.id, p_salida: salidaId, p_vamos: vamos });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/con-otros-clubes`);
  revalidatePath(`/c/${slug}/salidas`);
  return { ok: vamos ? "Hecho: ya le sale a la gente para apuntarse." : "Contestado: esta vez no." };
}

/** «Voy» (o «Ya no voy», sin club) en la página pública de una salida abierta de otro club: `slug` es el que la organiza. */
export async function irASalidaAbierta(slug: string, salidaId: string, miClub: string | null): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId) || (miClub !== null && !ES_UUID.test(miClub))) return { error: "No se encuentra esa salida." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("ir_de_visita", { p_club: miClub, p_salida: salidaId, p_voy: miClub !== null });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salida/${salidaId}`);
  return { ok: miClub ? "Apuntado. Te esperan en el punto de encuentro." : "Te has borrado." };
}

/** Apuntarse (o borrarse) a una salida de otro club desde el propio. */
export async function irDeVisita(slug: string, salidaId: string, voy: boolean): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra esa salida." };
  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No se encuentra el club." };
  const { error } = await supabase.rpc("ir_de_visita", { p_club: club.id, p_salida: salidaId, p_voy: voy });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/con-otros-clubes`);
  revalidatePath(`/c/${slug}/inicio`);
  return { ok: voy ? "Apuntado. Te esperan en el punto de encuentro." : "Te has borrado." };
}
