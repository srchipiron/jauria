import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { fechaLarga } from "@/lib/formato";
import { NOVEDADES } from "@/lib/novedades";

export const metadata: Metadata = { title: "Novedades" };

// Qué ha ido cambiando en la app, versión a versión. Los textos están en lib/novedades.ts.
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
        <p className="mt-2 text-muted-foreground">Lo que va cambiando en la app, de lo más nuevo a lo más antiguo.</p>
      </div>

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
        </Card>
      ))}

      <Pie className="mt-auto pt-4" />
    </main>
  );
}
