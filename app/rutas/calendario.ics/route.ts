import { calendarioIcs, COLUMNAS_ICS, eventoIcs, type SalidaIcs } from "@/lib/ics";
import { provinciaDe } from "@/lib/provincias";
import { provinciaPorSlug } from "@/lib/seo";
import { direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

// Las rutas abiertas de todos los clubes para suscribirse desde el calendario (Google Calendar, iPhone, Outlook…): de
// toda España o, con `?provincia=almeria`, de una. Para quien no tiene grupo: las nuevas le salen solas sin entrar en la
// app. Lo mismo que enseña «Rutas abiertas» (abiertas y oficiales), de hace un mes en adelante; las canceladas, tachadas.
// Lo pide el servidor del calendario, sin sesión.
export async function GET(peticion: Request) {
  const slug = new URL(peticion.url).searchParams.get("provincia");
  const provincia = slug ? provinciaPorSlug(slug) : null;
  if (slug && !provincia) return new Response("No encontrado", { status: 404 });

  const supabase = await crearCliente();
  const haceUnMes = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("salidas")
    .select(`${COLUMNAS_ICS}, clubes!inner(slug, nombre, provincia)`)
    .eq("abierta", true)
    .eq("oficial", true)
    // La respuesta se guarda una hora en la red y vale para todos: si la pide alguien de un club privado, que no se
    // cuelen las salidas de su club (él sí las ve) en el calendario de los demás.
    .eq("clubes.privado", false)
    .gte("fecha", haceUnMes)
    .order("fecha")
    .limit(500);
  // Con un fallo, un 503: el calendario conserva lo que tenía (vacío, borraría todas las rutas del móvil).
  if (error) return new Response("Vuelve a probar en un momento.", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "300" } });
  const sitio = await direccionDelSitio();
  const eventos = ((data ?? []) as unknown as (SalidaIcs & { clubes: { slug: string; nombre: string; provincia: string | null } })[])
    .filter((s) => !provincia || provinciaDe(s.clubes.provincia)?.nombre === provincia.nombre)
    .map((s) => eventoIcs(s, s.clubes.nombre, `${sitio}/c/${s.clubes.slug}/salida/${s.id}`, false));
  return new Response(calendarioIcs(eventos, provincia ? `Rutas en moto en ${provincia.nombre} · Jauría` : "Rutas en moto abiertas · Jauría"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=3600",
    },
  });
}
