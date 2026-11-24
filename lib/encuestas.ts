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
  const resultados = await Promise.all(
    encuestas.map(async (e) => ((await supabase.rpc("resultados_encuesta", { p_encuesta: e.id })).data ?? []) as Resultado[]),
  );
  return encuestas.map((encuesta, i) => ({ encuesta, resultados: resultados[i]! }));
}
