import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { provinciaDe } from "@/lib/provincias";
import { sitioPublico, slugDeProvincia } from "@/lib/seo";

// El mapa del sitio para los buscadores: las páginas públicas de Jauría, la web de cada club o grupo (los privados no
// salen: la base de datos no los da sin cuenta), sus salidas abiertas, sus noticias públicas y una página por cada
// provincia con clubes. Se rehace como mucho cada hora.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sitio = sitioPublico();
  const fijas: MetadataRoute.Sitemap = [
    { url: `${sitio}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${sitio}/clubes`, changeFrequency: "daily", priority: 0.9 },
    { url: `${sitio}/rutas`, changeFrequency: "daily", priority: 0.9 },
    { url: `${sitio}/rutas/cerca-de-ti`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${sitio}/concentraciones`, changeFrequency: "daily", priority: 0.8 },
    { url: `${sitio}/crear`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${sitio}/guia`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${sitio}/instalar`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${sitio}/novedades`, changeFrequency: "weekly", priority: 0.4 },
    { url: `${sitio}/privacidad`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${sitio}/aviso-legal`, changeFrequency: "yearly", priority: 0.1 },
  ];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return fijas;
  // Sin sesión, como un visitante cualquiera: solo lo que ve cualquiera.
  const supabase = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const [{ data: clubes, error: e1 }, { data: salidas, error: e2 }, { data: noticias, error: e3 }] = await Promise.all([
    supabase.from("clubes").select("id, slug, provincia").eq("activo", true).limit(5000),
    supabase.from("salidas").select("id, club_id").eq("abierta", true).eq("estado", "programada").gte("fecha", new Date().toISOString()).limit(5000),
    supabase.from("noticias").select("id, club_id, publicada_en").eq("visibilidad", "publica").order("publicada_en", { ascending: false }).limit(5000),
  ]);
  // Con un fallo, Next sigue dando el mapa de antes (uno a medias diría a los buscadores que los clubes ya no están).
  if (e1 || e2 || e3) throw new Error((e1 ?? e2 ?? e3)!.message);
  const slugs = new Map((clubes ?? []).map((c) => [c.id as string, c.slug as string]));
  const provincias = new Set<string>();
  for (const c of clubes ?? []) {
    const p = provinciaDe(c.provincia as string | null);
    if (p) provincias.add(slugDeProvincia(p));
  }
  return [
    ...fijas,
    ...[...provincias].map((p) => ({ url: `${sitio}/clubes/${p}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...(clubes ?? []).map((c) => ({ url: `${sitio}/c/${c.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...(salidas ?? []).filter((s) => slugs.has(s.club_id as string)).map((s) => ({
      url: `${sitio}/c/${slugs.get(s.club_id as string)}/salida/${s.id}`,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
    ...(noticias ?? []).filter((n) => slugs.has(n.club_id as string)).map((n) => ({
      url: `${sitio}/c/${slugs.get(n.club_id as string)}/noticias/${n.id}`,
      lastModified: n.publicada_en as string,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
