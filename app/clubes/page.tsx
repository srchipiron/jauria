import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { DirectorioClubes, type ClubDelDirectorio } from "@/components/directorio-clubes";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { Marca } from "@/components/marca";
import { Button } from "@/components/ui/button";
import { misClubes } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Clubes",
  description: "Los motoclubs y grupos moteros de Jauría en el mapa, por provincia. Encuentra el tuyo y sal a rodar.",
};

// El directorio de clubes y grupos de Jauría: mapa de España y filtro por provincia. Pública.
export default async function Clubes() {
  const supabase = await crearCliente();
  const [{ data }, mios] = await Promise.all([
    supabase.from("clubes").select("slug, nombre, lema, localidad, provincia, color, logo_ruta, portada_ruta, tipo, sede_lat, sede_lon").eq("activo", true).order("nombre").limit(500),
    misClubes(),
  ]);
  const miClub = mios[0];

  return (
    <div className="fondo-club min-h-dvh">
      <main className="mx-auto flex max-w-xl flex-col gap-8 px-5 py-6 lg:max-w-6xl lg:px-10">
        <header className="flex items-center justify-between gap-3">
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
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 font-bold text-primary">
            <Users className="size-4" />
            Comunidad Jauría
          </p>
          <h1 className="titular text-5xl">Clubes y grupos</h1>
          <p className="mt-3 text-xl text-foreground/90">Los motoclubs y grupos que ruedan con Jauría. Busca los de tu provincia y conoce su web.</p>
        </section>

        <DirectorioClubes clubes={(data ?? []) as ClubDelDirectorio[]} />
      </main>
      <HechoConJauria />
    </div>
  );
}
