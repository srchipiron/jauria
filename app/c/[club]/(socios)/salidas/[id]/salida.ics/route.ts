import { calendarioIcs, COLUMNAS_ICS, eventoIcs, nombreDeFichero, type SalidaIcs } from "@/lib/ics";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID } from "@/lib/tipos";

// «Añadir a mi calendario»: la salida como evento (.ics), que el móvil abre con su calendario.
// Lleva un aviso el día antes y otro 2 horas antes. La base de datos decide si quien lo pide puede ver la salida.
export async function GET(peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  if (!ES_UUID.test(id)) return new Response("No encontrada", { status: 404 });

  const supabase = await crearCliente();
  const { data } = await supabase
    .from("salidas")
    .select(`${COLUMNAS_ICS}, clubes!inner(slug, nombre)`)
    .eq("id", id)
    .eq("clubes.slug", slug)
    .maybeSingle();
  if (!data) return new Response("No encontrada", { status: 404 });

  const club = data.clubes as unknown as { nombre: string };
  const enlace = new URL(`/c/${slug}/salidas/${id}`, peticion.url).toString();
  return new Response(calendarioIcs([eventoIcs(data as unknown as SalidaIcs, club.nombre, enlace, true)]), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombreDeFichero(data.titulo as string, "salida")}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
