import type { crearCliente } from "@/lib/supabase/server";

/** Lo que vale el enlace desde que se abre, se cambia o se alarga (lo decide la base de datos: migración 168). */
export const DIAS_DEL_ENLACE = 90;

export const caducaElEnlace = (cambiadoEn: string) => new Date(Date.parse(cambiadoEn) + DIAS_DEL_ENLACE * 86_400_000);

/** El enlace de entrada que vale ahora, si lo hay (solo lo ve quien lleva a la gente: la base de datos decide). */
export async function enlaceVigente(supabase: Awaited<ReturnType<typeof crearCliente>>, clubId: string): Promise<string | null> {
  const { data } = await supabase.from("enlaces_entrada").select("token, activo, cambiado_en").eq("club_id", clubId).maybeSingle();
  const e = data as { token: string; activo: boolean; cambiado_en: string } | null;
  return e?.activo && caducaElEnlace(e.cambiado_en).getTime() > Date.now() ? e.token : null;
}

/** A dónde va quien entra con el enlace: a la salida con la que se lo pasaron o, si no, al inicio. */
export const trasEntrar = (slug: string, salida?: string | null) => `/c/${slug}/${salida && ES_SALIDA.test(salida) ? `salidas/${salida}` : "inicio"}`;
const ES_SALIDA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
