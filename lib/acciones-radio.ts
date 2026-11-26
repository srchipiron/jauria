"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { ES_ENLACE_DE_RADIO } from "@/lib/radio";
import { crearCliente } from "@/lib/supabase/server";
import type { EstadoAccion } from "@/lib/tipos";

// La radio del grupo en otra app (migración 52): quien lleva a la gente o las salidas pega el enlace de una llamada de
// WhatsApp (o un canal de Zello, Telegram, Discord o Meet) y en cada salida sale un botón que la abre.

async function idDelClub(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  return { supabase, clubId: (data?.id as string | undefined) ?? null };
}

export async function guardarRadio(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const enlace = String(datos.get("enlace") ?? "").trim();
  if (!ES_ENLACE_DE_RADIO.test(enlace)) {
    return { error: "Ese enlace no es de una llamada de WhatsApp, ni de Zello, Telegram, Discord o Meet. Cópialo entero, empezando por https://" };
  }
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club o grupo." };
  const { error } = await supabase.from("radio_del_club").upsert({ club_id: clubId, enlace }, { onConflict: "club_id" });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Guardado: en cada salida saldrá el botón para entrar en la radio." };
}

export async function quitarRadio(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club o grupo." };
  const { error } = await supabase.from("radio_del_club").delete().eq("club_id", clubId);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Quitado: en las salidas ya no sale el botón." };
}
