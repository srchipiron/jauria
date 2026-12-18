import { formaPequena } from "@/lib/gpx";
import { usuarioActual } from "@/lib/sesion";
import type { crearCliente } from "@/lib/supabase/server";

export type RutaGuardada = {
  id: string;
  clubId: string;
  titulo: string;
  fecha: string;
  km: number | null;
  trazado: NonNullable<ReturnType<typeof formaPequena>>;
  club: { slug: string; nombre: string; color: string };
  /** La próxima vez que su club la hace (abierta, con el mismo nombre), si ya pasó la que guardé. */
  vuelve: { id: string; fecha: string } | null;
};

/** Las rutas que guardé con «Guardar para hacerla otro día» (migración 164), las que siguen abiertas y con trazado.
 *  Sale en «Rutas» (todas) y en el Inicio de cada club (solo las que vuelven). */
export async function misRutasGuardadas(supabase: Awaited<ReturnType<typeof crearCliente>>): Promise<RutaGuardada[]> {
  if (!(await usuarioActual())) return [];
  const { data } = await supabase
    .from("rutas_guardadas")
    .select("guardada_en, salidas(id, club_id, titulo, fecha, ruta, ruta_km, abierta, clubes(slug, nombre, color))")
    .order("guardada_en", { ascending: false })
    .limit(100);
  const lista = ((data ?? []) as unknown as {
    salidas: { id: string; club_id: string; titulo: string; fecha: string; ruta: unknown; ruta_km: number | null; abierta: boolean; clubes: { slug: string; nombre: string; color: string } | null } | null;
  }[]).flatMap(({ salidas: s }) => {
    const trazado = s?.abierta && s.clubes ? formaPequena(s.ruta, 60) : null;
    return s && s.clubes && trazado && trazado.length >= 2
      ? [{ id: s.id, clubId: s.club_id, titulo: s.titulo, fecha: s.fecha, km: s.ruta_km === null ? null : Number(s.ruta_km), trazado, club: s.clubes }]
      : [];
  });
  if (!lista.length) return [];
  // ¿Su club la vuelve a hacer? La próxima abierta con el mismo nombre: la tarjeta lleva a esa, para apuntarse.
  const ahora = new Date().toISOString();
  const { data: proximas } = await supabase
    .from("salidas")
    .select("id, club_id, titulo, fecha")
    .in("club_id", [...new Set(lista.map((r) => r.clubId))])
    .eq("abierta", true)
    .eq("estado", "programada")
    .gte("fecha", ahora)
    .order("fecha")
    .limit(300);
  const clave = (club: string, titulo: string) => `${club}|${titulo.trim().toLowerCase()}`;
  const vuelve = new Map<string, { id: string; fecha: string }>();
  for (const p of (proximas ?? []) as { id: string; club_id: string; titulo: string; fecha: string }[]) {
    if (!vuelve.has(clave(p.club_id, p.titulo))) vuelve.set(clave(p.club_id, p.titulo), { id: p.id, fecha: p.fecha });
  }
  return lista.map((r) => {
    const otra = r.fecha < ahora ? vuelve.get(clave(r.clubId, r.titulo)) : undefined;
    return { ...r, vuelve: otra && otra.id !== r.id ? otra : null };
  });
}

/**
 * La próxima vez que el club hace una salida con el mismo nombre (sin contar mayúsculas), programada y por venir: para
 * «¡La vuelven a hacer!» en una ya hecha o cancelada. `soloAbiertas` en la página abierta (la ve cualquiera).
 */
export async function proximaVez(
  supabase: Awaited<ReturnType<typeof crearCliente>>,
  clubId: string,
  titulo: string,
  sinEsta: string,
  soloAbiertas: boolean,
) {
  let consulta = supabase
    .from("salidas")
    .select("id, fecha")
    .eq("club_id", clubId)
    .eq("estado", "programada")
    .neq("id", sinEsta)
    .ilike("titulo", titulo.trim().replace(/[\\%_]/g, "\\$&"))
    .gte("fecha", new Date().toISOString());
  if (soloAbiertas) consulta = consulta.eq("abierta", true);
  const { data } = await consulta.order("fecha").limit(1).maybeSingle();
  return data as { id: string; fecha: string } | null;
}
