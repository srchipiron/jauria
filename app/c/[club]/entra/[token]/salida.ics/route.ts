import { cookies } from "next/headers";
import type { SalidaDelEnlace } from "@/components/voy-sin-cuenta";
import { calendarioIcs, eventoIcs, nombreDeFichero } from "@/lib/ics";
import { direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID } from "@/lib/tipos";
import { claveDeVoy, cookieDeVoy } from "@/lib/voy-sin-cuenta";

// «Añadir a mi calendario» de quien dijo «Voy» sin cuenta: no se le puede avisar de nada, así que se lo recuerda su móvil
// el día antes, con el enlace para mirar si ha cambiado algo. Solo con la clave que tiene en su móvil, y sin el punto de
// encuentro (el enlace tampoco lo dice).
export async function GET(peticion: Request, { params }: { params: Promise<{ club: string; token: string }> }) {
  const { club: slug, token } = await params;
  const no = () => new Response("No encontrada", { status: 404 });
  const id = new URL(peticion.url).searchParams.get("salida") ?? "";
  if (!ES_UUID.test(id) || !/^[0-9a-f]{64}$/.test(token) || !/^[a-z0-9-]+$/.test(slug)) return no();
  const clave = claveDeVoy((await cookies()).get(cookieDeVoy(id))?.value);
  if (!clave) return no();

  const supabase = await crearCliente();
  // El nombre, por el enlace: casi todos los grupos son privados y a quien no es de ellos la tabla no se lo da.
  const [{ data: enlaces }, { data }] = await Promise.all([supabase.rpc("enlace_entrada_ver", { p_token: token }), supabase.rpc("salida_del_enlace", { p_token: token, p_salida: id, p_clave: clave })]);
  const s = ((data as SalidaDelEnlace[] | null) ?? [])[0];
  const club = ((enlaces as { club_slug: string; club_nombre: string }[] | null) ?? [])[0];
  if (!s?.mi_nombre || s.estado !== "programada" || (club && club.club_slug !== slug)) return no();

  const evento = eventoIcs(
    {
      id,
      titulo: s.titulo,
      descripcion: "Mira aquí la víspera si ha cambiado algo. El sitio, pregúntaselo a quien te pasó el enlace.",
      fecha: s.fecha,
      punto_encuentro: "",
      encuentro_lat: null,
      encuentro_lon: null,
      estado: s.estado,
      ruta_km: null,
    },
    club?.club_nombre ?? "Jauría",
    `${await direccionDelSitio()}/c/${slug}/entra/${token}?salida=${id}`,
    true,
  );
  return new Response(calendarioIcs([evento]), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombreDeFichero(s.titulo, "salida")}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
