import { calendarioIcs, COLUMNAS_ICS, eventoIcs, type SalidaIcs } from "@/lib/ics";
import { clubPorSlug, direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { seccionesDeLaWeb } from "@/lib/tipos";

// El calendario del club para suscribirse (Google Calendar, iPhone, Outlook…): sus salidas abiertas (no las rutas libres de un
// socio, que el club no organiza), de hace un mes en adelante. Las nuevas salen solas y las canceladas se tachan. Solo lo que ya es público; nada de quién va. Lo pide el
// servidor del calendario, sin sesión: por eso solo clubes no privados, con la web completa y con «Salidas» en la web.
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const club = await clubPorSlug(slug);
  if (!club || club.privado || !seccionesDeLaWeb(club).includes("salidas")) return new Response("No encontrado", { status: 404 });

  const supabase = await crearCliente();
  const haceUnMes = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [{ data: completa, error: sinWeb }, { data: salidas, error }] = await Promise.all([
    supabase.rpc("web_completa", { p_club: club.id }),
    supabase.from("salidas").select(COLUMNAS_ICS).eq("club_id", club.id).eq("abierta", true).eq("oficial", true).gte("fecha", haceUnMes).order("fecha").limit(60),
  ]);
  // Con un fallo, un 503: el calendario conserva lo que tenía (vacío, borraría todas las salidas del móvil).
  if (sinWeb || error) return new Response("Vuelve a probar en un momento.", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "300" } });
  if (completa === false) return new Response("No encontrado", { status: 404 });

  const sitio = await direccionDelSitio();
  const eventos = ((salidas ?? []) as unknown as SalidaIcs[]).map((s) => eventoIcs(s, club.nombre, `${sitio}/c/${slug}/salida/${s.id}`, false));
  return new Response(calendarioIcs(eventos, `Salidas de ${club.nombre}`), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=3600",
    },
  });
}
