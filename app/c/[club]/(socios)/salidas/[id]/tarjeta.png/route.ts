import { fechaCorta, fechaLarga, hora } from "@/lib/formato";
import { leerRuta } from "@/lib/gpx";
import { clubPorSlug, direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { tarjetaDeSalida } from "@/lib/tarjeta-salida";
import { ES_UUID } from "@/lib/tipos";

// La tarjeta de una salida como imagen (1080×1350) para compartirla. Se pide con la sesión de quien mira: la base de
// datos decide si puede ver la salida (la gente del club, o cualquiera si es abierta). Solo lleva lo que se puede
// enseñar fuera: el club, el nombre de la salida, la fecha, los km, la raya de la ruta y la web pública del club.
// Nada de quién va, ni el punto de encuentro, ni teléfonos. Al terminar, cuántos fueron (sin nombres).
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  if (!ES_UUID.test(id)) return new Response("No encontrada", { status: 404 });

  const club = await clubPorSlug(slug);
  if (!club) return new Response("No encontrada", { status: 404 });
  const supabase = await crearCliente();
  const { data } = await supabase.from("salidas").select("titulo, fecha, ruta, ruta_km, estado").eq("id", id).eq("club_id", club.id).maybeSingle();
  if (!data || data.estado === "cancelada") return new Response("No encontrada", { status: 404 });

  const salida = data as { titulo: string; fecha: string; ruta: unknown; ruta_km: number | null; estado: string };
  const km = salida.ruta_km ? Math.round(Number(salida.ruta_km)) : null;

  // Al terminar la salida: «Hicimos 180 km con 12 moteros», con el resumen de la ruta (solo lo da a la gente del club).
  let hicimos: string | null = null;
  if (new Date(salida.fecha) < new Date()) {
    const { data: terminada } = await supabase.rpc("salida_terminada", { p_salida: id });
    if (terminada === true) {
      const { data: resumen } = await supabase.rpc("resumen_de_salida", { p_salida: id });
      const fueron = Array.isArray(resumen) ? resumen.length : 0;
      if (fueron >= 2) hicimos = km ? `Hicimos ${km.toLocaleString("es-ES")} km con ${fueron} moteros` : `Fuimos ${fueron} moteros`;
    }
  }

  const web = `${(await direccionDelSitio()).replace(/^https?:\/\//, "")}/c/${slug}`;
  const imagen = await tarjetaDeSalida({
    color: club.color,
    club: club.nombre,
    titulo: salida.titulo,
    fecha: `${fechaLarga(salida.fecha)} · ${hora(salida.fecha)} h`,
    dia: fechaCorta(salida.fecha),
    datos: km && !hicimos ? `${km.toLocaleString("es-ES")} km` : "",
    hicimos,
    web,
    ruta: leerRuta(salida.ruta),
  });
  imagen.headers.set("Cache-Control", "private, max-age=300");
  return imagen;
}
