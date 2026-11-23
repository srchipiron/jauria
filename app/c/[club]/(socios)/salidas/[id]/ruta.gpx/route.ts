import { aGpx, leerRuta } from "@/lib/gpx";
import { crearCliente } from "@/lib/supabase/server";

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Descarga de la ruta de una salida en GPX, para el GPS o la app de navegación de cada uno.
// La base de datos decide si quien lo pide puede ver esa salida (socios del club, o cualquiera si es abierta).
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  if (!ES_UUID.test(id)) return new Response("No encontrada", { status: 404 });

  const supabase = await crearCliente();
  const { data } = await supabase.from("salidas").select("titulo, ruta, clubes!inner(slug)").eq("id", id).eq("clubes.slug", slug).maybeSingle();
  const ruta = leerRuta(data?.ruta);
  if (!data || !ruta) return new Response("Esta salida no tiene ruta", { status: 404 });

  const titulo = data.titulo as string;
  const fichero = titulo.normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "ruta";
  return new Response(aGpx(titulo, ruta), {
    headers: {
      "Content-Type": "application/gpx+xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fichero}.gpx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
