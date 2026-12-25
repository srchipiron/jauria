import type { crearCliente } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { ES_UUID } from "@/lib/tipos";
import { claveDeVoy, cookieDeVoy } from "@/lib/voy-sin-cuenta";

/** Lo que vale el enlace desde que se abre, se cambia o se alarga (lo decide la base de datos: migración 168). */
export const DIAS_DEL_ENLACE = 90;

export const caducaElEnlace = (cambiadoEn: string) => new Date(Date.parse(cambiadoEn) + DIAS_DEL_ENLACE * 86_400_000);

/** El enlace de entrada que vale ahora, si lo hay (solo lo ve quien lleva a la gente: la base de datos decide). */
export async function enlaceVigente(supabase: Awaited<ReturnType<typeof crearCliente>>, clubId: string): Promise<string | null> {
  const { data } = await supabase.from("enlaces_entrada").select("token, activo, cambiado_en").eq("club_id", clubId).maybeSingle();
  const e = data as { token: string; activo: boolean; cambiado_en: string } | null;
  return e?.activo && caducaElEnlace(e.cambiado_en).getTime() > Date.now() ? e.token : null;
}

/**
 * A dónde va quien abre el enlace: a la salida con la que se lo pasaron o, si no, al inicio. El mensaje se queda en
 * WhatsApp y el enlace vale 90 días: si esa salida ya no está, al inicio (daba «Por aquí no hay carretera»); y quien
 * acaba de entrar (`nuevo`), también si ya pasó o se canceló: en el inicio ve la próxima (auditoría del 24/12/2026).
 */
export async function trasEntrar(supabase: Awaited<ReturnType<typeof crearCliente>>, slug: string, salida: string | null | undefined, nuevo: boolean): Promise<string> {
  const inicio = `/c/${slug}/inicio`;
  if (!salida || !ES_UUID.test(salida)) return inicio;
  const { data, error } = await supabase.from("salidas").select("fecha, estado").eq("id", salida).maybeSingle();
  if (error) return `/c/${slug}/salidas/${salida}`;
  if (!data || (nuevo && (data.estado === "cancelada" || Date.parse(data.fecha as string) < Date.now()))) return inicio;
  await pasarAApuntado(supabase, salida);
  return `/c/${slug}/salidas/${salida}`;
}

/** Quien había dicho «Voy» sin cuenta en este móvil y ya la tiene: apuntado de verdad, y fuera de la lista de sin cuenta. */
async function pasarAApuntado(supabase: Awaited<ReturnType<typeof crearCliente>>, salida: string) {
  const clave = claveDeVoy((await cookies()).get(cookieDeVoy(salida))?.value);
  const servicio = clave ? crearClienteDeServicio() : null;
  if (!servicio) return;
  // Solo si aún está en la lista: quien se borró, o a quien quitaron, no se apunta solo.
  const { data: sigue } = await servicio.from("van_sin_cuenta").select("id").eq("salida_id", salida).eq("clave", clave!).maybeSingle();
  if (!sigue) return;
  // Si luego le han puesto inscripción, la rellena él: apuntarle sin más se la saltaría.
  const { data: s } = await supabase.from("salidas").select("inscripcion").eq("id", salida).maybeSingle();
  if (!s || s.inscripcion) return;
  const { error } = await supabase.from("asistencias").insert({ salida_id: salida });
  if (error && error.code !== "23505") return;
  await servicio.rpc("ya_no_voy_sin_cuenta", { p_salida: salida, p_clave: clave });
}
