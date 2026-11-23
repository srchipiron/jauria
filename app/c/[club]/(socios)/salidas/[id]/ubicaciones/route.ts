import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible } from "@/lib/tipos";

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// De aquí pide la pantalla de la salida por dónde va cada uno. Quién puede verlo lo decide la base de datos
// (los apuntados a la salida y quien la organiza): sin permiso, la lista llega vacía.
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { id } = await params;
  if (!ES_UUID.test(id)) return Response.json([]);

  const supabase = await crearCliente();
  const { data } = await supabase
    .from("ubicaciones")
    .select("usuario_id, lat, lon, actualizada_en, perfiles(nombre, mote)")
    .eq("salida_id", id)
    .gt("actualizada_en", new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString())
    .order("actualizada_en", { ascending: false });

  const personas = ((data ?? []) as unknown as { usuario_id: string; lat: number; lon: number; actualizada_en: string; perfiles: { nombre: string; mote: string | null } | null }[]).map(
    ({ usuario_id, lat, lon, actualizada_en, perfiles }) => ({ usuario_id, nombre: nombreVisible(perfiles), lat, lon, actualizada_en }),
  );
  return Response.json(personas, { headers: { "Cache-Control": "private, no-store" } });
}
