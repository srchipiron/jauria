"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { ES_ENLACE_DE_RADIO } from "@/lib/radio";
import { usuarioActual } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import type { EstadoAccion } from "@/lib/tipos";

// La radio del grupo en otra app (migración 52): quien lleva a la gente o las salidas pega el enlace de una llamada de
// WhatsApp (o un canal de Zello, Telegram, Discord o Meet), o el grupo de BT Talk, y en cada salida sale un botón que la abre.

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
  const { error } = await supabase
    .from("radio_del_club")
    .upsert({ club_id: clubId, app: "enlace", enlace, grupo: null, nota: null }, { onConflict: "club_id" });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Guardado: en cada salida saldrá el botón para entrar en la radio." };
}

// BT Talk (Midland) no da enlace para entrar en un grupo: se guarda el nombre del grupo y cómo entrar (migración 61).
export async function guardarBtTalk(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const grupo = String(datos.get("grupo") ?? "").trim();
  const nota = String(datos.get("nota") ?? "").trim();
  if (!grupo) return { error: "Escribe el nombre del grupo de BT Talk, tal como sale en la app." };
  if (grupo.length > 80) return { error: "El nombre del grupo es demasiado largo (80 letras como mucho)." };
  if (nota.length > 300) return { error: "La nota es demasiado larga (300 letras como mucho)." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club o grupo." };
  const { error } = await supabase
    .from("radio_del_club")
    .upsert({ club_id: clubId, app: "bttalk", enlace: null, grupo, nota: nota || null }, { onConflict: "club_id" });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Guardado: en cada salida saldrá el botón para abrir BT Talk." };
}

// «Usamos intercomunicadores» (migración 155): se habla con los intercomunicadores emparejados entre sí, sin el móvil.
// No hay nada que configurar: en las salidas deja de salir lo de hablar en ruta.
export async function usamosIntercom(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club o grupo." };
  const { error } = await supabase
    .from("radio_del_club")
    .upsert({ club_id: clubId, app: "intercom", enlace: null, grupo: null, nota: null }, { onConflict: "club_id" });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Apuntado: en las salidas ya no sale nada de hablar en ruta." };
}

export async function quitarRadio(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club o grupo." };
  const { error } = await supabase.from("radio_del_club").delete().eq("club_id", clubId);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Quitado: en las salidas ya no sale el botón." };
}

// «Ya tengo BT Talk» (migración 62): cada uno lo marca desde la salida o desde su perfil.
export async function marcarBtTalk(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const yo = await usuarioActual();
  if (!yo) return { error: "Tienes que entrar con tu cuenta." };
  const tengo = datos.get("bttalk") === "si";
  const supabase = await crearCliente();
  const { error } = await supabase.from("perfiles_reservados").upsert({ usuario_id: yo.id, bttalk: tengo }, { onConflict: "usuario_id" });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: tengo ? "Apuntado: quien lleva la radio ya sabe que tienes BT Talk." : "Quitado." };
}
