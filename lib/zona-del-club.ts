import type { SupabaseClient } from "@supabase/supabase-js";
import type { Punto } from "@/lib/gpx";
import { provinciaDe } from "@/lib/provincias";

/**
 * Dónde empieza el mapa cuando una salida aún no tiene punto: la zona del club, no media España. Su sede, si no el
 * punto de su última salida y, si tampoco, el centro de su provincia. (Lo mismo que hace la pantalla de editar.)
 */
export async function zonaDelClubParaElMapa(supabase: SupabaseClient, clubId: string): Promise<{ punto: Punto; zoom: number } | null> {
  const [{ data: zona }, { data: ultima }] = await Promise.all([
    supabase.from("clubes").select("sede_lat, sede_lon, provincia").eq("id", clubId).maybeSingle(),
    supabase
      .from("salidas")
      .select("encuentro_lat, encuentro_lon")
      .eq("club_id", clubId)
      .not("encuentro_lat", "is", null)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const z = zona as { sede_lat: number | null; sede_lon: number | null; provincia: string | null } | null;
  const u = ultima as { encuentro_lat: number; encuentro_lon: number } | null;
  const provincia = provinciaDe(z?.provincia);
  if (z?.sede_lat != null && z.sede_lon != null) return { punto: [z.sede_lat, z.sede_lon], zoom: 12 };
  if (u) return { punto: [u.encuentro_lat, u.encuentro_lon], zoom: 11 };
  if (provincia) return { punto: [provincia.lat, provincia.lon], zoom: 9 };
  return null;
}
