import { cache } from "react";
import { AJUSTES_POR_DEFECTO, type AjustesManada, type PuntosManada, type Rango } from "@/lib/manada";
import { crearCliente } from "@/lib/supabase/server";

/**
 * Los rangos y los puntos de La Manada tal como los tiene puestos la administración de Jauría (`ajustes_manada`).
 * Una consulta por petición (`cache`), compartida por toda la pantalla. Si no llegan, los de partida.
 */
export const ajustesManada = cache(async (): Promise<AjustesManada> => {
  const supabase = await crearCliente();
  const { data } = await supabase.from("ajustes_manada").select("rangos, puntos").eq("id", 1).maybeSingle();
  return leerAjustes(data);
});

/** Comprueba lo que llega de la base de datos y, si falta algo, usa lo de partida. */
export function leerAjustes(data: { rangos: unknown; puntos: unknown } | null | undefined): AjustesManada {
  const rangos = Array.isArray(data?.rangos) && data.rangos.length === AJUSTES_POR_DEFECTO.rangos.length ? (data.rangos as Rango[]) : AJUSTES_POR_DEFECTO.rangos;
  const puntos = { ...AJUSTES_POR_DEFECTO.puntos, ...((data?.puntos ?? {}) as Partial<PuntosManada>) };
  return { rangos, puntos };
}
