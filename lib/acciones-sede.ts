"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// La sede del club (migración 144): abrir, cerrar y quién tiene llave. Quién puede qué lo decide la base de datos.

async function idDelClub(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  return { supabase, clubId: (data?.id as string | undefined) ?? null };
}

function repasar(slug: string) {
  revalidatePath(`/c/${slug}`, "layout");
}

export async function abrirSede(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { error } = await supabase.rpc("sede_abrir", { p_club: clubId });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Sede abierta. Les avisamos en la app; si nadie la cierra, se cierra sola de madrugada." };
}

export async function cerrarSede(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { error } = await supabase.rpc("sede_cerrar", { p_club: clubId });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Sede cerrada." };
}

export async function darLlave(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const usuario = String(datos.get("usuario") ?? "");
  if (!ES_UUID.test(usuario)) return { error: "Elige a quién darle llave." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { error } = await supabase.from("sede_llaves").insert({ club_id: clubId, usuario_id: usuario });
  if (error) return { error: error.code === "23505" ? "Ya tiene llave." : mensajeDeError(error) };
  repasar(slug);
  return { ok: "Hecho: ya puede abrir y cerrar la sede." };
}

export async function quitarLlave(slug: string, usuario: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuario)) return { error: "No encontramos a esa persona." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { error } = await supabase.from("sede_llaves").delete().eq("club_id", clubId).eq("usuario_id", usuario);
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Llave quitada." };
}
