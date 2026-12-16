"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { hora } from "@/lib/formato";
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
  // La hora a la que se cierra sola, la misma que enseña la pantalla: «de madrugada» no siempre es verdad (si se abre
  // de madrugada, el tope de 18 horas la cierra antes; auditoría del 16/12/2026).
  const { data: estado } = await supabase.rpc("sede_estado", { p_club: clubId });
  const hasta = (estado as { hasta?: string | null } | null)?.hasta;
  return {
    ok: hasta
      ? `Sede abierta. Les avisamos en la app; si nadie la cierra, se cierra sola a las ${hora(hasta)}.`
      : "Sede abierta. Les avisamos en la app.",
  };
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

/** «Estoy en la sede» (sin usuario) o, la junta, apuntar a alguien que no lleva el móvil. */
export async function entrarEnSede(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const usuario = String(datos.get("usuario") ?? "");
  if (usuario && !ES_UUID.test(usuario)) return { error: "Elige a quién apuntar." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { error } = await supabase.rpc("sede_entrar", { p_club: clubId, ...(usuario ? { p_usuario: usuario } : {}) });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: usuario ? "Apuntado." : "Apuntado: estás en la sede. Al irte, toca «Me voy»." };
}

/** «Me voy» (sin usuario) o, la junta, sacar a alguien de la lista. */
export async function salirDeSede(slug: string, usuario: string | null, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (usuario && !ES_UUID.test(usuario)) return { error: "No encontramos a esa persona." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { error } = await supabase.rpc("sede_salir", { p_club: clubId, ...(usuario ? { p_usuario: usuario } : {}) });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Hecho." };
}

export async function vaciarSede(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { error } = await supabase.rpc("sede_vaciar", { p_club: clubId });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Lista vaciada." };
}

export async function ponerAforo(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const escrito = String(datos.get("aforo") ?? "").trim();
  const aforo = escrito === "" ? null : Number(escrito);
  if (aforo !== null && (!Number.isInteger(aforo) || aforo < 1 || aforo > 1000)) return { error: "Pon cuántos caben (de 1 a 1.000) o déjalo vacío." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { error } = await supabase.rpc("sede_poner_aforo", { p_club: clubId, p_aforo: aforo });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: aforo ? `Hecho: caben ${aforo}.` : "Hecho: sin límite." };
}
