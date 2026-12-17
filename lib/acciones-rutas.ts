"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// «Guardar para hacerla» (migración 164): las rutas abiertas que alguien guarda desde su página pública. La base de
// datos comprueba que es una salida abierta con ruta y que es de quien guarda.

export async function guardarRuta(slug: string, salidaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la ruta." };
  const supabase = await crearCliente();
  const { error } = await supabase.from("rutas_guardadas").insert({ salida_id: salidaId });
  // Ya la tenía guardada (doble toque): es lo que quería.
  if (error && error.code !== "23505") return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salida/${salidaId}`);
  revalidatePath("/rutas");
  return { ok: "Guardada. La tienes en «Rutas abiertas», arriba." };
}

export async function quitarRutaGuardada(slug: string, salidaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la ruta." };
  const supabase = await crearCliente();
  const { error } = await supabase.from("rutas_guardadas").delete().eq("salida_id", salidaId);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salida/${salidaId}`);
  revalidatePath("/rutas");
  return {};
}
