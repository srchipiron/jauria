import type { Metadata } from "next";
import Link from "next/link";
import { HechoConJauria } from "@/components/hecho-con-jauria";
import { Marca } from "@/components/marca";
import { RutaCercaDeTi } from "@/components/ruta-cerca-de-ti";
import { Button } from "@/components/ui/button";
import { direccionDelSitio, misClubes } from "@/lib/sesion";

export const metadata: Metadata = {
  title: "Rutas en moto cerca de ti: di los km y te propongo una",
  alternates: { canonical: "/rutas/cerca-de-ti" },
  description:
    "Dime de qué pueblo sales, cuántos kilómetros quieres hacer y hacia dónde, y te propongo una ruta en moto que sale y vuelve al mismo sitio, evitando autovías. Gratis, sin cuenta y con GPX para tu GPS.",
};

// «Proponme una vuelta», abierta a cualquiera. Es la puerta para quien aún no conoce Jauría: se lleva la ruta y, si
// quiere, la salida ya montada con su grupo. Pública y sin guardar nada en el servidor.
export default async function CercaDeTi() {
  const [mios, sitio] = await Promise.all([misClubes(), direccionDelSitio()]);
  const grupos = mios
    .filter((c) => c.permisos.includes("salidas.organizar") || c.permisos.includes("salidas.proponer"))
    .map((c) => ({ slug: c.slug, nombre: c.nombre }));
  return (
    <div className="fondo-club min-h-dvh">
      <main className="mx-auto flex max-w-xl flex-col gap-8 px-5 py-6 lg:max-w-4xl lg:px-10">
        <header className="flex items-center justify-between gap-3">
          <Marca />
          <Button asChild size="sm" variant="outline">
            <Link href="/rutas">Rutas abiertas</Link>
          </Button>
        </header>
        <section>
          <h1 className="titular text-4xl sm:text-5xl">¿Por dónde vamos hoy?</h1>
          <p className="mt-3 text-xl text-foreground/90">
            Dime de dónde sales, cuántos kilómetros y hacia dónde. Te propongo una ruta en moto que vuelve al mismo sitio, evitando autovías.
          </p>
        </section>
        <RutaCercaDeTi grupos={grupos} sitio={sitio} />
      </main>
      <HechoConJauria />
    </div>
  );
}
