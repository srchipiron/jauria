import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Card } from "@/components/ui/card";
import { ajustesManada } from "@/lib/ajustes-manada";
import { preguntasConAjustes } from "@/lib/ayuda";
import { GUIAS, guiaPara } from "@/lib/guias";
import { NOVEDADES } from "@/lib/novedades";

export const metadata: Metadata = {
  title: "Guía de Jauría",
  alternates: { canonical: "/guia" },
  description: "Cómo se usa Jauría, la app para rodar en grupo: salidas, rutas, invitar a gente, los puntos y más.",
};

// La wiki pública: se arma con las mismas guías paso a paso (lib/guias.ts) y las preguntas de la ayuda (lib/ayuda.ts),
// así que se pone al día sola cada vez que se añade una guía o una pregunta.
export default async function GuiaDeJauria() {
  const preguntas = preguntasConAjustes(await ajustesManada());
  const guias = GUIAS.map((g) => guiaPara(g, "club"));
  const ultima = NOVEDADES[0];

  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 px-5 py-8">
      <Link href="/" className="inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Volver
      </Link>

      <div>
        <Marca />
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Guía de Jauría</h1>
        <p className="mt-2 text-muted-foreground">
          Cómo se usa la app, paso a paso. Al día con la versión {ultima?.version}:{" "}
          <Link href="/novedades" className="text-primary underline underline-offset-2">qué hay de nuevo</Link>.
        </p>
      </div>

      {/* El índice, como «Ir directo a» del panel: dos columnas de texto con rayas, sin pastillas ni iconos. */}
      <nav aria-label="Índice" className="grid grid-cols-2 gap-x-5 sm:grid-cols-3">
        {guias.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="flex min-h-11 items-center border-t border-tono/10 py-2 font-semibold hover:text-primary">
            {g.titulo}
          </a>
        ))}
        <a href="#preguntas" className="flex min-h-11 items-center border-t border-tono/10 py-2 font-semibold hover:text-primary">
          Preguntas frecuentes
        </a>
      </nav>

      {guias.map((g) => (
        <section key={g.id} id={g.id} className="scroll-mt-6">
          <h2 className="text-2xl font-bold">{g.titulo}</h2>
          <p className="mt-1 text-muted-foreground">{g.resumen}</p>
          <ol className="mt-4 flex flex-col gap-3">
            {g.pasos.map((p, i) => (
              <li key={p.titulo}>
                <Card className="flex items-start gap-4">
                  <span className="text-3xl leading-none" aria-hidden="true">{p.icono}</span>
                  <div>
                    <p className="font-bold">{i + 1}. {p.titulo}</p>
                    <p className="mt-1 text-foreground/90">{p.texto}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        </section>
      ))}

      <section id="preguntas" className="scroll-mt-6">
        <h2 className="text-2xl font-bold">Preguntas frecuentes</h2>
        <div className="mt-4 flex flex-col gap-2">
          {preguntas.map((p) => (
            <details key={p.pregunta} className="rounded-xl border bg-card p-4">
              <summary className="cursor-pointer font-semibold">{p.pregunta}</summary>
              <p className="mt-2 text-foreground/90">{p.respuesta}</p>
            </details>
          ))}
        </div>
      </section>

      <Pie />
    </main>
  );
}
