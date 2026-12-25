import { clubPorSlug, direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { tarjetaDelAnio } from "@/lib/tarjeta-salida";
import { esClub } from "@/lib/tipos";

// El resumen del año como imagen (1080×1350) para compartirla. La base de datos solo da las cifras a quien ve lo privado
// del club. Nada de nombres ni de cuotas: es para enseñarla fuera.
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; anio: string }> }) {
  const { club: slug, anio: texto } = await params;
  const no = () => new Response("No encontrada", { status: 404 });
  if (!/^20[2-9]\d$/.test(texto)) return no();
  const anio = Number(texto);
  const club = await clubPorSlug(slug);
  if (!club) return no();
  const supabase = await crearCliente();
  const [{ data }, { data: completa }] = await Promise.all([
    supabase.rpc("resumen_del_anio", { p_club: club.id, p_anio: anio }).maybeSingle(),
    esClub(club.tipo) ? supabase.rpc("web_completa", { p_club: club.id }) : { data: true },
  ]);
  const r = data as { salidas: number; km: number; personas_distintas: number; fotos: number } | null;
  if (!r?.salidas || completa === false) return no();

  const n = (v: number) => v.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions);
  const cifras = [
    { valor: n(r.salidas), texto: r.salidas === 1 ? "salida" : "salidas" },
    { valor: n(r.km), texto: "km en salidas oficiales", hay: r.km > 0 },
    { valor: n(r.personas_distintas), texto: "moteros en ruta", hay: r.personas_distintas > 1 },
    { valor: n(r.fotos), texto: "fotos", hay: r.fotos > 1 },
  ].filter((x) => x.hay !== false);
  const imagen = await tarjetaDelAnio({ color: club.color, club: club.nombre, anio, cifras, web: `${(await direccionDelSitio()).replace(/^https?:\/\//, "")}/c/${slug}` });
  imagen.headers.set("Cache-Control", "private, max-age=300");
  return imagen;
}
