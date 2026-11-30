import "server-only";
import { cache } from "react";
import { crearCliente } from "@/lib/supabase/server";
import { juntarDatos, rarezas, type DatosLogro, type LogrosExtra } from "@/lib/logros";
import type { Progreso } from "@/lib/manada";

/**
 * Todo lo que hace falta para pintar logros en un club: los números de cada miembro (los de La Manada de siempre y los
 * extra de `logros_del_club`), la rareza de cada logro en el club y la vitrina que ha elegido cada uno.
 * Vacío para quien no ve lo privado del club (la base de datos no le da nada).
 */
export const cargarLogros = cache(async (clubId: string) => {
  const supabase = await crearCliente();
  const [{ data: manada }, { data: extra }, { data: destacados }] = await Promise.all([
    supabase.rpc("manada", { p_club: clubId, p_anio: null }),
    supabase.rpc("logros_del_club", { p_club: clubId }),
    supabase.from("logros_destacados").select("usuario_id, claves").eq("club_id", clubId),
  ]);
  // Solo quienes salen en los dos (los simpatizantes no tienen logros).
  const extras = (extra ?? []) as LogrosExtra[];
  const conExtra = new Set(extras.map((e) => e.usuario_id));
  const todos: DatosLogro[] = juntarDatos(((manada ?? []) as Progreso[]).filter((p) => conExtra.has(p.usuario_id)), extras);
  return {
    todos,
    rz: rarezas(todos),
    elegidos: new Map(((destacados ?? []) as { usuario_id: string; claves: string[] }[]).map((d) => [d.usuario_id, d.claves])),
  };
});
