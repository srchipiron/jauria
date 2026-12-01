import type { Metadata } from "next";
import { Caveat } from "next/font/google";
import Link from "next/link";
import { ArrowLeft, Check, PenLine } from "lucide-react";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { fechaLarga } from "@/lib/formato";
import { NOVEDADES, PRESENTACION, RESUMEN } from "@/lib/novedades";

// Letra «a mano» solo para las notas y la firma de Javi.
const aMano = Caveat({ subsets: ["latin"], weight: ["500", "700"], display: "swap" });

export const metadata: Metadata = { title: "Novedades" };

// Lo último que ha cambiado en la app y un resumen de lo que ya trae. Los textos están en lib/novedades.ts.
export default function Novedades() {
  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-5 py-8">
      <Link href="/" className="inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Volver
      </Link>

      <div>
        <Marca />
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Novedades</h1>
        <p className="mt-2 text-muted-foreground">Lo último que ha cambiado en la app y todo lo que ya trae.</p>
      </div>

      <figure className="-rotate-1 rounded-2xl border border-amber-200/20 bg-amber-100/5 p-5 shadow-sm">
        <blockquote className={`${aMano.className} text-2xl leading-snug text-amber-100/90`}>{PRESENTACION}</blockquote>
        <figcaption className={`${aMano.className} mt-3 text-right text-2xl font-bold text-primary`}>— Javi</figcaption>
      </figure>

      {NOVEDADES.map((novedad, i) => (
        <Card key={novedad.version} className={i === 0 ? "border-primary/60" : undefined}>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant={i === 0 ? "default" : "neutro"}>v{novedad.version}</Badge>
            {i === 0 ? <span className="font-semibold text-primary">La que estás usando</span> : null}
            <time dateTime={novedad.fecha}>{fechaLarga(`${novedad.fecha}T12:00:00Z`)}</time>
          </p>
          <h2 className="mt-2 text-xl font-bold">{novedad.titulo}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {novedad.cambios.map((cambio) => (
              <li key={cambio} className="flex items-start gap-2 text-foreground/90">
                <Check className="mt-1 size-4 shrink-0 text-primary" />
                {cambio}
              </li>
            ))}
          </ul>
          {novedad.nota ? (
            <p className={`${aMano.className} mt-4 flex items-start gap-2 border-t border-dashed border-white/15 pt-3 text-xl leading-snug text-amber-100/85`}>
              <PenLine className="mt-1 size-4 shrink-0 text-amber-200/70" aria-hidden="true" />
              <span>
                <span className="sr-only">Nota de Javi: </span>
                {novedad.nota}
              </span>
            </p>
          ) : null}
        </Card>
      ))}

      <Card>
        <h2 className="text-xl font-bold">Lo que ya trae Jauría</h2>
        <p className="mt-1 text-sm text-muted-foreground">Por si llegas nuevo: todo lo que hay hasta hoy, por temas.</p>
        <div className="mt-3 flex flex-col gap-5">
          {RESUMEN.map(({ tema, cosas }) => (
            <section key={tema}>
              <h3 className="font-bold text-primary">{tema}</h3>
              <ul className="mt-2 flex flex-col gap-2">
                {cosas.map((cosa) => (
                  <li key={cosa} className="flex items-start gap-2 text-foreground/90">
                    <Check className="mt-1 size-4 shrink-0 text-primary" />
                    {cosa}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Card>

      <Pie className="mt-auto pt-4" />
    </main>
  );
}
