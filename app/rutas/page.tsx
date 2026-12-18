import type { Metadata } from "next";
import Link from "next/link";
import { Map as IconoMapa } from "lucide-react";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { Marca } from "@/components/marca";
import { RutasAbiertas, type RutaDeClub } from "@/components/rutas-abiertas";
import { RutasHechas, type RutaHecha } from "@/components/rutas-hechas";
import { Button } from "@/components/ui/button";
import { misClubes, usuarioActual } from "@/lib/sesion";
import { TituloSeccion } from "@/components/tarjetas";
import { TrazadoRuta } from "@/components/trazado-ruta";
import { crearCliente } from "@/lib/supabase/server";
import { formaPequena } from "@/lib/gpx";
import { fechaCorta } from "@/lib/formato";
import { COLUMNAS_SALIDA, type Dificultad, type Salida } from "@/lib/tipos";

export const metadata: Metadata = {
  title: "Rutas en moto abiertas",
  alternates: { canonical: "/rutas" },
  description:
    "Las rutas en moto abiertas de los clubes y grupos de Jauría: las que vienen, por provincia, tipo de moto y fecha, y las que ya se hicieron, con su trazado y sus km. Apúntate a rodar con otros.",
};

// Las rutas abiertas de todos los clubes: lo que hace comunidad. Solo salen las oficiales (las que organiza un club),
// no las rutas libres de un socio, para que el nombre de un club no vaya en algo que no organiza. Pública.
export default async function Rutas() {
  const supabase = await crearCliente();
  const ahora = new Date().toISOString();
  const [{ data }, { data: hechas }, mios, guardadas] = await Promise.all([
    supabase
      .from("salidas")
      // Con `ruta`, para dibujar su forma en la tarjeta (aligerada abajo: a la pantalla no llega el trazado entero).
      .select(`${COLUMNAS_SALIDA}, ruta, clubes!inner(slug, nombre, color, logo_ruta, provincia, localidad)`)
      .eq("abierta", true)
      .eq("oficial", true)
      .eq("estado", "programada")
      .gte("fecha", ahora)
      .order("fecha")
      .limit(200),
    // Las ya hechas, con trazado. Aquí sí se pide `ruta` (las listas no lo piden): se aligera abajo y a la pantalla solo
    // llega la forma, sin el punto de encuentro.
    supabase
      .from("salidas")
      .select("id, titulo, fecha, ruta, ruta_km, dificultad, clubes!inner(slug, nombre, color, provincia)")
      .eq("abierta", true)
      .eq("oficial", true)
      .eq("estado", "programada")
      .lt("fecha", ahora)
      .not("ruta", "is", null)
      .gt("ruta_km", 0)
      .order("fecha", { ascending: false })
      .limit(60),
    misClubes(),
    misRutasGuardadas(supabase),
  ]);
  const rutas: RutaDeClub[] = ((data ?? []) as unknown as (Salida & { ruta: unknown; clubes: RutaDeClub["club"] })[]).map(({ clubes, ruta, ...salida }) => ({
    salida: salida as Salida,
    club: clubes,
    forma: formaPequena(ruta, 40),
  }));
  const miClub = mios[0];

  // Los clubes repiten sus rutas: la misma (mismo club, título y km redondeados) sale una vez, la última.
  const vistas = new Set<string>();
  const rutasHechas: RutaHecha[] = [];
  for (const fila of (hechas ?? []) as unknown as {
    id: string;
    titulo: string;
    fecha: string;
    ruta: unknown;
    ruta_km: number;
    dificultad: Dificultad | null;
    clubes: RutaHecha["club"];
  }[]) {
    const trazado = formaPequena(fila.ruta, 60);
    const clave = `${fila.clubes.slug}|${fila.titulo.trim().toLowerCase()}|${Math.round(Number(fila.ruta_km))}`;
    if (!trazado || trazado.length < 2 || vistas.has(clave)) continue;
    vistas.add(clave);
    rutasHechas.push({
      id: fila.id,
      titulo: fila.titulo,
      fecha: fila.fecha,
      km: Number(fila.ruta_km),
      dificultad: fila.dificultad,
      trazado,
      club: fila.clubes,
    });
  }

  return (
    <div className="fondo-club min-h-dvh">
      <main className="mx-auto flex max-w-xl flex-col gap-8 px-5 py-6 lg:max-w-6xl lg:px-10">
        <header className="flex items-center justify-between gap-3">
          <Marca />
          <div className="flex gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/clubes">Clubes</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={miClub ? `/c/${miClub.slug}/salidas` : "/entrar"}>{miClub ? "Mi club" : "Entrar"}</Link>
            </Button>
          </div>
        </header>

        <section className="aparece">
          <p className="mb-3 rotulo flex items-center gap-2 text-primary">
            <IconoMapa className="size-4" />
            Comunidad Jauría
          </p>
          <h1 className="titular text-5xl">Rutas abiertas</h1>
          <p className="mt-3 text-xl text-foreground/90">
            Las salidas que los clubes y grupos abren a todo el mundo. Elige provincia y moto, y vente a rodar con otros.
          </p>
          <Link href="/concentraciones" className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary underline-offset-2 hover:underline">
            Concentraciones y eventos con inscripción, mes a mes →
          </Link>
        </section>

        {guardadas.length ? (
          <section aria-labelledby="guardadas" className="flex flex-col gap-3">
            <TituloSeccion id="guardadas">Tus rutas guardadas</TituloSeccion>
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {guardadas.map((r) => (
                <li key={r.id} style={{ "--primary": r.club.color } as React.CSSProperties}>
                  <Link
                    href={`/c/${r.club.slug}/salida/${r.vuelve?.id ?? r.id}`}
                    className="flex h-full flex-col gap-2 rounded-xl border border-tono/10 p-3 transition-colors hover:border-primary/60"
                  >
                    <TrazadoRuta puntos={r.trazado} className="rounded-lg bg-muted/60 text-primary" />
                    <span className="leading-tight font-bold">{r.titulo}</span>
                    {r.vuelve ? <span className="text-sm font-semibold text-primary">Vuelve el {fechaCorta(r.vuelve.fecha)}</span> : null}
                    <span className="mt-auto text-sm text-muted-foreground">
                      {r.km ? `${Math.round(r.km)} km · ` : ""}
                      {r.club.nombre}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <RutasAbiertas rutas={rutas} />

        <RutasHechas rutas={rutasHechas} />

        <section className="canto asfalto rounded-3xl p-6 text-center">
          <h2 className="titular text-3xl">¿Tu club no sale aquí?</h2>
          <p className="mt-2 text-lg text-foreground/85">Pon sus salidas como «abiertas» en Jauría y saldrán en este mapa para todos.</p>
          <Button asChild size="lg" className="mt-4">
            <Link href="/crear">Crea tu club o grupo</Link>
          </Button>
        </section>
      </main>
      <HechoConJauria />
    </div>
  );
}

/** Las rutas que guardé con «Guardar para hacerla otro día» (migración 164), las que siguen abiertas y con trazado. */
async function misRutasGuardadas(supabase: Awaited<ReturnType<typeof crearCliente>>) {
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
