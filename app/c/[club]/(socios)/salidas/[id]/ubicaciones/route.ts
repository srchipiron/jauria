import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible } from "@/lib/tipos";
import { ES_UUID } from "@/lib/tipos";

type Fila = {
  usuario_id: string;
  lat: number;
  lon: number;
  actualizada_en: string;
  perfiles: { nombre: string; mote: string | null; foto_ruta: string | null; moto: string | null } | null;
};

// De aquí pide la pantalla de la salida por dónde va cada uno (con su cara y su moto, para reconocerlo en el mapa).
// Quién puede verlo lo decide la base de datos (los apuntados a la salida y quien la organiza): sin permiso, la lista
// llega vacía.
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { id } = await params;
  if (!ES_UUID.test(id)) return Response.json([]);

  const supabase = await crearCliente();
  const { data, error } = await supabase
    .from("ubicaciones")
    .select("usuario_id, lat, lon, actualizada_en, perfiles(nombre, mote, foto_ruta, moto)")
    .eq("salida_id", id)
    .gt("actualizada_en", new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString())
    .order("actualizada_en", { ascending: false });

  // Un fallo no es «no comparte nadie»: con la lista vacía, el mapa decía que todos habían dejado de compartir.
  if (error) return Response.json({ error: "No se ha podido mirar." }, { status: 503, headers: { "Cache-Control": "no-store" } });

  const personas = ((data ?? []) as unknown as Fila[]).map(({ usuario_id, lat, lon, actualizada_en, perfiles }) => ({
    usuario_id,
    nombre: nombreVisible(perfiles),
    // La ruta de su foto en el almacén (la pantalla saca de ahí la dirección de la versión pequeña).
    foto: perfiles?.foto_ruta ?? null,
    moto: perfiles?.moto ?? null,
    lat,
    lon,
    actualizada_en,
  }));
  return Response.json(personas, { headers: { "Cache-Control": "private, no-store" } });
}
