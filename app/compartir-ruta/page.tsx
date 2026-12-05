import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CrearConRuta } from "@/components/crear-con-ruta";
import { Marca } from "@/components/marca";
import { misClubes, usuarioActual } from "@/lib/sesion";

export const metadata: Metadata = { title: "Crear salida con esta ruta", robots: { index: false } };

// «Crear salida con esta ruta»: a donde llega lo que se comparte con Jauría desde otra app (Kurviger, Calimoto…) o un
// GPX elegido a mano. La ruta la deja la pestaña (`sessionStorage`) `compartir-ruta/recibir`; aquí se elige el club
// o grupo, el día y el sitio, y se crea la salida con su trazado.
export default async function CompartirRuta() {
  if (!(await usuarioActual())) redirect("/entrar?siguiente=/compartir-ruta");
  // Solo donde puede crear o proponer salidas.
  const clubes = (await misClubes())
    .filter((c) => c.permisos.includes("salidas.organizar") || c.permisos.includes("salidas.proponer"))
    .map((c) => ({ slug: c.slug, nombre: c.nombre, color: c.color, oficial: c.permisos.includes("salidas.organizar") }));

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-5 py-8">
      <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Volver
      </Link>
      <div>
        <Marca />
        <h1 className="titular mt-6 text-3xl">Crear salida con esta ruta</h1>
      </div>
      <CrearConRuta clubes={clubes} />
    </main>
  );
}
