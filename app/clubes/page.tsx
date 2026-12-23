import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { DirectorioClubes, type ClubDelDirectorio } from "@/components/directorio-clubes";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { Marca } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { provinciaDe, type Provincia } from "@/lib/provincias";
import { slugDeProvincia } from "@/lib/seo";
import { misClubes } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Motoclubs y grupos moteros de España",
  description: "Los motoclubs y grupos moteros de Jauría en el mapa, por provincia. Encuentra el tuyo y sal a rodar.",
  alternates: { canonical: "/clubes" },
};

// El directorio de clubes y grupos de Jauría: mapa de España y filtro por provincia. Pública.
export default async function Clubes() {
  const supabase = await crearCliente();
  const [{ data }, mios] = await Promise.all([
    supabase.from("clubes").select("slug, nombre, lema, localidad, provincia, color, logo_ruta, portada_ruta, tipo, sede_lat, sede_lon").eq("activo", true).order("nombre").limit(500),
    misClubes(),
  ]);
  const miClub = mios[0];
  const cuenta = new Map<Provincia, number>();
  for (const c of (data ?? []) as ClubDelDirectorio[]) {
    const p = provinciaDe(c.provincia);
    if (p) cuenta.set(p, (cuenta.get(p) ?? 0) + 1);
  }
  const porProvincia = [...cuenta].sort((a, b) => a[0].nombre.localeCompare(b[0].nombre, "es"));

  return (
    <div className="fondo-club min-h-dvh">
      <main className="mx-auto flex max-w-xl flex-col gap-8 px-5 py-6 lg:max-w-6xl lg:px-10">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Marca />
          <div className="flex gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/rutas">Rutas</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={miClub ? `/c/${miClub.slug}/inicio` : "/entrar"}>{miClub ? "Mi club" : "Entrar"}</Link>
            </Button>
          </div>
        </header>

        <section className="aparece">
          <p className="mb-3 rotulo flex items-center gap-2 text-primary">
            <Users className="size-4" />
            Comunidad Jauría
          </p>
          <h1 className="titular text-5xl">Clubes y grupos</h1>
          <p className="mt-3 text-xl text-foreground/90">Los motoclubs y grupos que ruedan con Jauría. Busca los de tu provincia y conoce su web.</p>
        </section>

        <DirectorioClubes clubes={(data ?? []) as ClubDelDirectorio[]} />

        {/* Enlaces de verdad a cada provincia con clubes: los botones de arriba filtran aquí mismo, y estos los siguen
            los buscadores («motoclubs en Almería»). */}
        {porProvincia.length ? (
          <nav aria-label="Clubes por provincia" className="border-t border-tono/10 pt-6">
            <h2 className="text-lg font-bold">Por provincia</h2>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              {porProvincia.map(([p, n]) => (
                <li key={p.nombre}>
                  <Link href={`/clubes/${slugDeProvincia(p)}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                    Motoclubs en {p.nombre}
                  </Link>{" "}
                  <span className="text-muted-foreground">({n})</span>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </main>
      <HechoConJauria />
    </div>
  );
}
