import type { Metadata } from "next";
import Link from "next/link";
import { Map as IconoMapa } from "lucide-react";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { Marca } from "@/components/marca";
import { RutasAbiertas, type RutaDeClub } from "@/components/rutas-abiertas";
import { Button } from "@/components/ui/button";
import { misClubes } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Salida } from "@/lib/tipos";

export const metadata: Metadata = {
  title: "Rutas abiertas",
  description: "Las rutas en moto abiertas de los clubes y grupos de Jauría: por provincia, tipo de moto y fecha. Apúntate a rodar con otros.",
};

// Las rutas abiertas de todos los clubes: lo que hace comunidad. Solo salen las oficiales (las que organiza un club),
// no las rutas libres de un socio, para que el nombre de un club no vaya en algo que no organiza. Pública.
export default async function Rutas() {
  const supabase = await crearCliente();
  const [{ data }, mios] = await Promise.all([
    supabase
      .from("salidas")
      .select(`${COLUMNAS_SALIDA}, clubes!inner(slug, nombre, color, logo_ruta, provincia, localidad)`)
      .eq("abierta", true)
      .eq("oficial", true)
      .eq("estado", "programada")
      .gte("fecha", new Date().toISOString())
      .order("fecha")
      .limit(200),
    misClubes(),
  ]);
  const rutas: RutaDeClub[] = ((data ?? []) as unknown as (Salida & { clubes: RutaDeClub["club"] })[]).map(({ clubes, ...salida }) => ({
    salida: salida as Salida,
    club: clubes,
  }));
  const miClub = mios[0];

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
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 font-bold text-primary">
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

        <RutasAbiertas rutas={rutas} />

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
