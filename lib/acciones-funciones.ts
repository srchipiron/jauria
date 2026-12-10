"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { funcionesPara } from "@/lib/funciones";
import { crearCliente } from "@/lib/supabase/server";
import type { EstadoAccion, TipoClub } from "@/lib/tipos";

/** Guarda qué usa el club (solo quien lo administra: la base de datos no deja a nadie más). */
export async function guardarFunciones(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id, tipo").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No encontramos el club." };
  const cambios: Record<string, boolean> = {};
  const encendida = new Map<string, boolean>();
  for (const g of funcionesPara(club.tipo as TipoClub)) {
    for (const f of g.funciones) {
      const marcada = datos.get(f.columna) === "on" && (!f.depende || encendida.get(f.depende) === true);
      encendida.set(f.columna, marcada);
      cambios[f.columna] = f.alReves ? !marcada : marcada;
    }
  }
  const { data, error } = await supabase.from("clubes").update(cambios).eq("id", club.id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo quien administra el club puede cambiar esto." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Guardado. El menú y las pantallas ya enseñan solo lo que usáis." };
}
