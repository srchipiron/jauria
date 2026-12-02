"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { CLAVES_LOGROS, logrosDe } from "@/lib/logros";
import { cargarLogros } from "@/lib/logros-servidor";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import type { EstadoAccion } from "@/lib/tipos";

/** Poner o quitar un logro de la vitrina de mi perfil (hasta 3; solo los que tengo). */
export async function destacarLogro(slug: string, clave: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { club, usuario, puede } = await exigirSocio(slug);
  if (!puede("privado.ver")) return { error: "Los logros son de la gente del club." };
  if (!CLAVES_LOGROS.has(clave)) return { error: "Ese logro no existe." };
  const { todos, elegidos } = await cargarLogros(club.id);
  const yo = todos.find((d) => d.usuario_id === usuario.id);
  const mios = yo ? logrosDe(yo) : [];
  const actuales = (elegidos.get(usuario.id) ?? []).filter((c) => mios.some((l) => l.clave === c && l.tiene));
  let nuevos: string[];
  if (actuales.includes(clave)) nuevos = actuales.filter((c) => c !== clave);
  else {
    if (!mios.some((l) => l.clave === clave && l.tiene)) return { error: "Ese logro todavía no lo tienes." };
    if (actuales.length >= 3) return { error: "Tu vitrina ya tiene 3: quita uno antes de poner otro." };
    nuevos = [...actuales, clave];
  }
  const supabase = await crearCliente();
  const { data: fila } = await supabase.from("logros_destacados").select("usuario_id").eq("club_id", club.id).eq("usuario_id", usuario.id).maybeSingle();
  const { error } = fila
    ? await supabase.from("logros_destacados").update({ claves: nuevos, cambiado_en: new Date().toISOString() }).eq("club_id", club.id).eq("usuario_id", usuario.id)
    : await supabase.from("logros_destacados").insert({ club_id: club.id, usuario_id: usuario.id, claves: nuevos });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: nuevos.includes(clave) ? "Puesto en tu vitrina." : "Quitado de tu vitrina." };
}

/** Salir o no en la clasificación de toda Jauría (con el mote, o nombre e inicial, y el club; sin foto). */
export async function salirEnJauria(slug: string, quiero: boolean, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { usuario } = await exigirSocio(slug);
  const supabase = await crearCliente();
  const { error } = await supabase.from("perfiles").update({ en_jauria: quiero }).eq("id", usuario.id);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: quiero ? "Ya sales en la clasificación de Jauría." : "Ya no sales en la clasificación de Jauría." };
}
