"use server";

import { revalidatePath } from "next/cache";
import { crearCliente } from "@/lib/supabase/server";
import { mensajeDeError } from "@/lib/errores";
import { ficherosDe } from "@/lib/fotos";
import { borrarFotos, subirFotos } from "@/lib/fotos-servidor";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// El muro de pegatinas (migración 161): cada club sube la suya y no sale en la portada de Jauría hasta que la
// administración la acepta. Quién puede (quien lleva el club; la administración para aceptar) lo decide la base de datos.

async function clubDe(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  return { supabase, clubId: (data?.id as string | undefined) ?? null };
}

export async function ponerPegatina(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const [fichero] = ficherosDe(datos, "pegatina");
  if (!fichero) return { error: "Elige la foto de la pegatina." };
  const { supabase, clubId } = await clubDe(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const subida = await subirFotos(supabase, clubId, [fichero], "logo", "pegatina.");
  if ("error" in subida) return { error: subida.error };
  const ruta = subida.rutas[0]!;
  const { data: anterior, error } = await supabase.rpc("poner_pegatina", { p_club: clubId, p_ruta: ruta });
  if (error) {
    await borrarFotos(supabase, [ruta]);
    return { error: mensajeDeError(error) };
  }
  await borrarFotos(supabase, [anterior as string | null]);
  revalidatePath(`/c/${slug}/junta/web`);
  revalidatePath("/admin", "layout");
  return { ok: "Pegatina enviada. Saldrá en el muro en cuanto la revisemos (suele ser en el día)." };
}

export async function quitarPegatina(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await clubDe(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data: ruta, error } = await supabase.rpc("quitar_pegatina", { p_club: clubId });
  if (error) return { error: mensajeDeError(error) };
  await borrarFotos(supabase, [ruta as string | null]);
  revalidatePath(`/c/${slug}/junta/web`);
  revalidatePath("/portada");
  return { ok: "Pegatina quitada." };
}

/** La administración la acepta (sale en el muro) o la rechaza con un motivo que ve el club. */
export async function revisarPegatinaAdmin(clubId: string, aceptar: boolean, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(clubId)) return { error: "No se encuentra el club." };
  const motivo = String(datos.get("motivo") ?? "").trim().slice(0, 200);
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_revisar_pegatina", { p_club: clubId, p_aceptar: aceptar, p_motivo: motivo || null });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: aceptar ? "Aceptada: ya sale en el muro. Se lo hemos dicho por su chat." : "Rechazada. El club ve el motivo en «Web del club»." };
}
