import { calendarioIcs, COLUMNAS_ICS, eventoIcs, nombreDeFichero, type SalidaIcs } from "@/lib/ics";
import { clubPorSlug, direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID } from "@/lib/tipos";

// «Añadir a mi calendario» de la página pública de una salida abierta: para quien no es del club. Solo salidas abiertas
// (ya son públicas), con su aviso el día antes y 2 horas antes.
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  if (!ES_UUID.test(id)) return new Response("No encontrada", { status: 404 });
  const club = await clubPorSlug(slug);
  if (!club) return new Response("No encontrada", { status: 404 });

  const supabase = await crearCliente();
  const { data } = await supabase.from("salidas").select(COLUMNAS_ICS).eq("id", id).eq("club_id", club.id).eq("abierta", true).maybeSingle();
  if (!data) return new Response("No encontrada", { status: 404 });

  const enlace = `${await direccionDelSitio()}/c/${slug}/salida/${id}`;
  return new Response(calendarioIcs([eventoIcs(data as unknown as SalidaIcs, club.nombre, enlace, true)]), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombreDeFichero(data.titulo as string, "salida")}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
