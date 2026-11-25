import "server-only";
import { COLUMNAS_ENCUESTA, type Encuesta, type Resultado } from "@/components/encuesta";
import { crearCliente } from "@/lib/supabase/server";

/** Las encuestas de un club con su recuento (lo que la base de datos deja ver a quien pregunta). */
export async function encuestasDelClub(clubId: string, { soloAbiertas = false, tope = 30 } = {}) {
  const supabase = await crearCliente();
  let consulta = supabase.from("encuestas").select(COLUMNAS_ENCUESTA).eq("club_id", clubId).order("creada_en", { ascending: false }).limit(tope);
  if (soloAbiertas) consulta = consulta.or(`cierra_en.is.null,cierra_en.gt.${new Date().toISOString()}`);
  const { data } = await consulta;
  const encuestas = (data ?? []) as Encuesta[];
  if (!encuestas.length) return [];
  // El recuento de todas de una vez (antes, una consulta por encuesta).
  const { data: filas } = await supabase.rpc("resultados_encuestas", { p_encuestas: encuestas.map((e) => e.id) });
  const porEncuesta = new Map<string, Resultado[]>();
  for (const { encuesta_id, ...resultado } of (filas ?? []) as (Resultado & { encuesta_id: string })[]) {
    porEncuesta.set(encuesta_id, [...(porEncuesta.get(encuesta_id) ?? []), resultado]);
  }
  return encuestas.map((encuesta) => ({ encuesta, resultados: porEncuesta.get(encuesta.id) ?? [] }));
}
