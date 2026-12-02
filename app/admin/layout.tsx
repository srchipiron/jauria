import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, ChartColumn, LayoutDashboard, FlaskConical, HeartPulse, LifeBuoy, Mail, LogOut, Users, Trophy, Wrench } from "lucide-react";
import { laboratorioPermitido } from "@/lib/novedades";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Button } from "@/components/ui/button";
import { salir } from "@/lib/acciones";
import { VerificacionEnDosPasos } from "@/components/verificacion-en-dos-pasos";
import { estadoAdmin, misClubes, usuarioActual } from "@/lib/sesion";

export const metadata: Metadata = { title: { default: "Administración", template: "%s · Administración · Jauría" } };

// Marco de la administración de Jauría. Solo para quien la administra; a cualquier otro le parece que no existe.
export default async function MarcoDeAdministracion({ children }: { children: React.ReactNode }) {
  // Sin sesión, tampoco: «no existe», igual que para quien no administra (la administración entra por «Entrar»).
  if (!(await usuarioActual())) notFound();
  const estado = await estadoAdmin();
  if (!estado) notFound();
  const verificado = estado === "ok";
  const [primero] = await misClubes();

  const secciones = [
    { href: "/admin", texto: "Portada", Icono: LayoutDashboard },
    { href: "/admin/clubes", texto: "Clubes", Icono: Building2 },
    { href: "/admin/usuarios", texto: "Usuarios", Icono: Users },
    { href: "/admin/avisos", texto: "Avisos", Icono: LifeBuoy },
    { href: "/admin/manada", texto: "La Manada", Icono: Trophy },
    { href: "/admin/salud", texto: "Salud", Icono: HeartPulse },
    { href: "/admin/metricas", texto: "Métricas", Icono: ChartColumn },
    { href: "/admin/correos", texto: "Correos", Icono: Mail },
    { href: "/admin/taller", texto: "El taller", Icono: Wrench },
    // El laboratorio de pruebas no existe en el sitio real.
    ...(!laboratorioPermitido() ? [] : [{ href: "/admin/laboratorio", texto: "Laboratorio", Icono: FlaskConical }]),
  ];

  return (
    <div className="fondo-club">
      <header className="z-20 md:sticky md:top-0 border-b border-tono/[0.07] bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-5 py-3">
          <Link href="/admin" className="flex min-w-0 flex-1 items-center gap-2">
            <Marca />
            <span className="truncate rounded-full bg-primary/15 px-2.5 py-0.5 text-sm font-bold text-primary">Administración</span>
          </Link>
          {primero ? (
            <Button asChild variant="ghost" size="sm">
              <Link href={`/c/${primero.slug}/inicio`}>Mi club</Link>
            </Button>
          ) : null}
          <form action={salir}>
            <Button type="submit" variant="ghost" size="sm">
              <LogOut />
              Salir
            </Button>
          </form>
        </div>
        {verificado ? (
        <nav aria-label="Secciones de la administración" className="mx-auto grid max-w-3xl grid-cols-2 gap-2 sm:grid-cols-4 px-5 pb-3">
          {secciones.map(({ href, texto, Icono }) => (
            <Button key={href} asChild variant="outline" size="sm" className="h-11">
              <Link href={href}>
                <Icono />
                {texto}
              </Link>
            </Button>
          ))}
        </nav>
        ) : null}
      </header>

      <main className="texto-libre mx-auto flex max-w-3xl flex-col gap-8 px-5 pt-6 pb-16 has-[[data-ancho]]:max-w-6xl">
        {verificado ? (
          children
        ) : (
          <>
            <h1 className="titular text-3xl">Administración de Jauría</h1>
            <VerificacionEnDosPasos />
          </>
        )}
        <Pie className="pt-4" />
      </main>
    </div>
  );
}
