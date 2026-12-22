import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LogOut } from "lucide-react";
import { laboratorioPermitido } from "@/lib/novedades";
import { Marca } from "@/components/marca";
import { MenuAdminAbajo, MenuAdminLateral } from "@/components/menu-admin";
import { Pie } from "@/components/pie";
import { Button } from "@/components/ui/button";
import { salir } from "@/lib/acciones";
import { VerificacionEnDosPasos } from "@/components/verificacion-en-dos-pasos";
import { estadoAdmin, misClubes, usuarioActual } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: { default: "Administración", template: "%s · Administración · Jauría" }, robots: { index: false, follow: false } };

// Marco de la administración de Jauría. Solo para quien la administra; a cualquier otro le parece que no existe.
// Cara nueva (5/12/2026, «lavado de cara» pedido por el dueño): como la del club, con el menú a la izquierda en el
// ordenador y abajo en el móvil (antes, diez botones arriba que en el móvil se comían media pantalla).
export default async function MarcoDeAdministracion({ children }: { children: React.ReactNode }) {
  // Sin sesión, tampoco: «no existe», igual que para quien no administra (la administración entra por «Entrar»).
  if (!(await usuarioActual())) notFound();
  const estado = await estadoAdmin();
  if (!estado) notFound();
  const verificado = estado === "ok";
  const [clubes, avisos, reportes] = await Promise.all([
    misClubes(),
    // Los avisos sin contestar y los reportes de los clubes sin atender, para el número rojo de «Avisos» en el menú.
    verificado ? crearCliente().then((s) => s.rpc("admin_incidencias")) : Promise.resolve({ data: [] }),
    verificado
      ? crearCliente().then((s) => s.from("denuncias").select("id", { count: "exact", head: true }).eq("estado", "abierta"))
      : Promise.resolve({ count: 0 }),
  ]);
  const miClub = clubes[0]?.slug ?? null;
  const abiertos = ((avisos.data ?? []) as { estado: string }[]).filter((a) => a.estado === "abierta").length + (reportes.count ?? 0);
  const laboratorio = laboratorioPermitido();

  // Hasta hacer el segundo paso, ni menú: solo la verificación.
  if (!verificado) {
    return (
      <div className="fondo-club min-h-dvh">
        <header className="border-b border-tono/[0.07] bg-background/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-xl items-center gap-3 px-5 py-3">
            <Link href="/admin" className="min-w-0 flex-1">
              <Marca />
            </Link>
            <form data-salir action={salir}>
              <Button type="submit" variant="ghost" size="sm">
                <LogOut />
                Salir
              </Button>
            </form>
          </div>
        </header>
        <main className="texto-libre mx-auto flex max-w-xl flex-col gap-8 px-5 pt-6 pb-16">
          <h1 className="titular text-3xl">Administración de Jauría</h1>
          <VerificacionEnDosPasos />
          <Pie className="pt-4" />
        </main>
      </div>
    );
  }

  return (
    <div className="fondo-club min-h-dvh">
      {/* En el móvil, arriba solo la marca: el menú va abajo, al alcance del pulgar. */}
      <header className="sticky top-0 z-20 border-b border-tono/[0.07] bg-background/80 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-2 px-4">
          <Link href="/admin" className="flex min-w-0 flex-1 items-center gap-2">
            <Marca className="text-lg" />
            <span className="rotulo text-xs text-primary">Administración</span>
          </Link>
        </div>
      </header>
      <MenuAdminLateral laboratorio={laboratorio} avisos={abiertos} miClub={miClub} />
      <div className="lg:pl-64">
        {/* Las pantallas con tablas o rejillas marcan `data-ancho` y se abren a lo ancho. */}
        <main className="texto-libre mx-auto flex max-w-3xl flex-col gap-8 px-5 pt-6 pb-28 lg:px-10 lg:pt-10 lg:pb-12 has-[[data-ancho]]:max-w-6xl">
          {children}
          <Pie className="pt-4" />
        </main>
      </div>
      <MenuAdminAbajo laboratorio={laboratorio} avisos={abiertos} miClub={miClub} />
    </div>
  );
}
