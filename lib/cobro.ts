import "server-only";
import { cache } from "react";
import { cobroDeRespaldo, type DatosDeCobro } from "@/lib/planes";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

/**
 * A qué Bizum y a qué Revolut se paga Jauría: lo pone la administración en la app (tabla `cobro`, migración 134). Lo
 * leen quien lleva algún club y la administración; los correos, con la clave de servicio.
 */
export const datosDeCobro = cache(async (comoServicio = false): Promise<DatosDeCobro> => {
  const supabase = comoServicio ? crearClienteDeServicio() : await crearCliente();
  const { data } = supabase ? await supabase.rpc("datos_de_cobro").maybeSingle() : { data: null };
  const fila = data as DatosDeCobro | null;
  const respaldo = cobroDeRespaldo();
  return { bizum: fila?.bizum ?? respaldo.bizum, revolut: fila?.revolut ?? respaldo.revolut };
});

/**
 * ¿El club tiene ahora lo de pago? Hasta el 30/04/2027, todos sí; desde mayo, con el plan al día o en el mes de
 * margen. Las pantallas lo usan para enseñar un candado en vez de un botón que luego fallaría (la base de datos lo
 * comprueba igualmente).
 */
export const clubConPlan = cache(async (clubId: string): Promise<boolean> => {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("web_completa", { p_club: clubId });
  // Si no se puede saber, se deja hacer: la base de datos tiene la última palabra.
  return error ? true : data !== false;
});
