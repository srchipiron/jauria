import "server-only";
import { after } from "next/server";
import { cache } from "react";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { juntarDatos, rarezas, type DatosLogro, type LogrosExtra } from "@/lib/logros";
import type { Progreso } from "@/lib/manada";

/**
 * Todo lo que hace falta para pintar logros en un club: los números de cada miembro (los del ranking de siempre y los
 * extra de `logros_del_club`), la rareza de cada logro en el club y la vitrina que ha elegido cada uno.
 * Vacío para quien no ve lo privado del club (la base de datos no le da nada).
 */
export const cargarLogros = cache(async (clubId: string) => {
  const supabase = await crearCliente();
  const [{ data: manada }, { data: extra }, { data: destacados }, { data: club }] = await Promise.all([
    supabase.rpc("manada", { p_club: clubId, p_anio: null }),
    supabase.rpc("logros_del_club", { p_club: clubId }),
    supabase.from("logros_destacados").select("usuario_id, claves").eq("club_id", clubId),
    supabase.from("clubes").select("tipo").eq("id", clubId).maybeSingle(),
  ]);
  // Solo quienes salen en los dos (los simpatizantes no tienen logros).
  const extras = (extra ?? []) as LogrosExtra[];
  const conExtra = new Set(extras.map((e) => e.usuario_id));
  const grupo = club?.tipo === "grupo";
  const todos: DatosLogro[] = juntarDatos(((manada ?? []) as Progreso[]).filter((p) => conExtra.has(p.usuario_id)), extras).map((d) => ({ ...d, grupo }));
  const rz = rarezas(todos);
  // Para la rareza en toda Jauría: se guardan solo las cifras de este club (cuántos tienen cada logro), sin personas.
  if (todos.length) after(() => guardarRecuento(clubId, rz));
  return {
    todos,
    rz,
    elegidos: new Map(((destacados ?? []) as { usuario_id: string; claves: string[] }[]).map((d) => [d.usuario_id, d.claves])),
  };
});

async function guardarRecuento(clubId: string, rz: Map<string, { cuantos: number; de: number }>) {
  try {
    const ahora = new Date().toISOString();
    const filas = [...rz].map(([clave, r]) => ({ club_id: clubId, clave, tienen: r.cuantos, de: r.de, actualizado: ahora }));
    await crearClienteDeServicio()?.from("logros_recuento").upsert(filas);
  } catch {
    // Sin clave de servicio (o la base no contesta) no pasa nada: la rareza en Jauría tardará en ponerse al día.
  }
}

/** Rareza de cada logro en toda Jauría (la suma de los clubes activos). */
export const rarezaEnJauria = cache(async () => {
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("rareza_jauria");
  return new Map(((data ?? []) as { clave: string; tienen: number; de: number }[]).map((r) => [r.clave, { cuantos: Number(r.tienen), de: Number(r.de) }]));
});

export type PuestoEnJauria = {
  puesto: number;
  nombre: string;
  /** Sin club si es privado y quien mira no es de él. */
  club: string | null;
  club_slug: string | null;
  color: string | null;
  salidas: number;
  km: number;
  puntos: number;
  soy_yo: boolean;
  visible: boolean;
};

/** La clasificación de toda Jauría de un año (los 50 primeros que quieren salir, y tú aunque no quieras). */
export const clasificacionJauria = cache(async (anio: number) => {
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("clasificacion_jauria", { p_anio: anio });
  return (data ?? []) as PuestoEnJauria[];
});
