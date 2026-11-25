import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { REVISADO_EL, titularCompleto } from "@/lib/legal";

/** Una sección de un texto legal: título y párrafos o listas. */
export function Apartado({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl font-black">{titulo}</h2>
      <div className="flex flex-col gap-3 text-lg leading-relaxed text-foreground/90 [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-foreground">{children}</div>
    </section>
  );
}

/** Marco de las páginas legales (aviso legal, privacidad y cookies): cabecera, aviso si falta el titular y pie. */
export function PaginaLegal({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="fondo-club">
      <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-8 px-5 py-6">
        <header className="flex items-center justify-between">
          <Marca />
          <nav aria-label="Textos legales" className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-muted-foreground">
            <Link href="/aviso-legal" className="hover:text-foreground">
              Aviso legal
            </Link>
            <Link href="/privacidad" className="hover:text-foreground">
              Privacidad
            </Link>
            <Link href="/cookies" className="hover:text-foreground">
              Cookies
            </Link>
          </nav>
        </header>
        <div>
          <h1 className="titular text-4xl sm:text-5xl">{titulo}</h1>
          <p className="mt-2 text-muted-foreground">Última revisión: {REVISADO_EL}.</p>
        </div>
        {titularCompleto() ? null : (
          <p role="note" className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-amber-200">
            <TriangleAlert className="mt-0.5 size-6 shrink-0" />
            <span>
              Borrador pendiente de completar con los datos de quien presta el servicio y de revisar por un profesional antes de que Jauría trate datos de clubes
              reales.
            </span>
          </p>
        )}
        {children}
        <footer className="mt-auto flex flex-col gap-2 pt-6 text-center text-muted-foreground">
          <Pie />
        </footer>
      </main>
    </div>
  );
}
