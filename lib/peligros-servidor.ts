import "server-only";

import { borrarFotos } from "@/lib/fotos-servidor";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

/**
 * Los avisos de peligro caducados hace más de un día que llevan foto: se borran con su fichero (los que no tienen foto
 * los borra un cron de la base de datos). Lo llama la tarea diaria (`/api/cron/correos`).
 */
export async function limpiarPeligrosCaducados(): Promise<number> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return 0;
  const { data } = await servicio
    .from("peligros")
    .delete()
    .lt("caduca_en", new Date(Date.now() - 86_400_000).toISOString())
    .not("foto", "is", null)
    .select("foto");
  const fotos = (data ?? []).map((f) => f.foto as string);
  if (fotos.length) await borrarFotos(servicio, fotos);
  return fotos.length;
}
