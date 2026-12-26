import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { ArrowLeft, Bike, ChevronRight, Flag, Map as Mapa, Smartphone, Trophy, Users } from "lucide-react";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { fechaLarga } from "@/lib/formato";
import { DESPEDIDA, NOVEDADES, PRESENTACION, RESUMEN } from "@/lib/novedades";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Novedades",
  description: "Lo último que ha llegado a Jauría, la app para rodar en grupo: qué hay nuevo para los clubes y grupos moteros.",
  alternates: { canonical: "/novedades" },
};

// Letra «a mano» (Caveat, licencia OFL) solo para la carta, las notas y la firma de Javi. Va dentro de la app: al
// construir en GitHub, la descarga desde Google fallaba a veces.
// Sin `preload`: si no, «Entrar» (que enlaza a esta pantalla) bajaba sus 73 KB sin usarlos.
const aMano = localFont({ src: "../fuentes/caveat-latin.woff2", weight: "500 700", display: "swap", preload: false });

// Un icono por tema del resumen (por posición; si se añade un tema, sale el de la moto).
const ICONOS = [Flag, Mapa, Users, Trophy, Smartphone];

// Novedades contadas por Javi: una carta suya en papel, las versiones como un cuaderno de bitácora (con sus notas a
// mano pegadas) y, al final, todo lo que ya trae la app. Los textos están en lib/novedades.ts.
export default function Novedades() {
  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-xl flex-col gap-8 px-5 py-8">
      <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Volver
      </Link>

      <header>
        <Marca />
        <h1 className="titular mt-6 text-4xl">Novedades</h1>
        <p className="mt-1 text-muted-foreground">El cuaderno de lo que va cambiando en Jauría.</p>
      </header>

      {/* La carta: una hoja de papel con dos tiras de cinta. */}
      <figure className="relative mx-1 -rotate-[1.2deg] rounded-sm bg-[#f4ecdc] px-6 pt-8 pb-5 text-[#2a2119] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.7)]">
        <span aria-hidden="true" className="absolute -top-3 left-6 h-6 w-20 -rotate-6 bg-[#e9dcb8]/80 shadow-sm" />
        <span aria-hidden="true" className="absolute -top-3 right-8 h-6 w-16 rotate-3 bg-[#e9dcb8]/80 shadow-sm" />
        <blockquote className={cn(aMano.className, "text-[1.55rem] leading-[1.35]")}>{PRESENTACION}</blockquote>
        <figcaption className={cn(aMano.className, "mt-4 text-right text-3xl font-bold text-[#b4441c]")}>Javi</figcaption>
      </figure>

      {/* Las versiones, como una bitácora: una línea a la izquierda y un punto por versión. */}
      <ol className="relative flex flex-col gap-10 border-l-2 border-dashed border-tono/15 pl-6">
        {NOVEDADES.map((novedad, i) => (
          <li key={novedad.version} className="relative">
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-1.5 -left-[33px] size-4 rounded-full border-2",
                i === 0 ? "border-primary bg-primary shadow-[0_0_0_5px_color-mix(in_oklab,var(--primary)_25%,transparent)]" : "border-tono/30 bg-background",
              )}
            />
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <span className={cn("font-mono font-bold tracking-wider", i === 0 ? "text-primary" : "text-muted-foreground")}>
                v{novedad.version}
              </span>
              <time dateTime={novedad.fecha} className="text-muted-foreground first-letter:uppercase">
                {fechaLarga(`${novedad.fecha}T12:00:00Z`)}
              </time>
              {i === 0 ? (
                <span className="rotulo text-primary">La que tienes</span>
              ) : null}
            </p>
            <h2 className="mt-1.5 text-2xl leading-tight font-extrabold">{novedad.titulo}</h2>
            <ul className="mt-3 flex flex-col gap-2.5">
              {novedad.cambios.map((cambio) => (
                <li key={cambio} className="flex gap-3 leading-relaxed text-foreground/90">
                  <span aria-hidden="true" className="mt-[0.7em] h-0.5 w-3 shrink-0 rounded-full bg-primary/70" />
                  <span>{cambio}</span>
                </li>
              ))}
            </ul>
            {novedad.nota ? (
              // La nota, como un pósit pegado al margen.
              <p
                className={cn(
                  aMano.className,
                  "mt-5 ml-2 max-w-[92%] rotate-[0.8deg] rounded-sm bg-[#f7e7a1] px-4 py-3 text-[1.35rem] leading-snug text-[#3a2f12] shadow-[0_8px_18px_-8px_rgba(0,0,0,0.7)]",
                )}
              >
                <span className="sr-only">Nota de Javi: </span>
                {novedad.nota}
              </p>
            ) : null}
          </li>
        ))}
      </ol>

      <section className="flex flex-col gap-5 rounded-3xl border border-tono/10 bg-card/60 p-5">
        <div>
          <h2 className="titular text-2xl">Lo que ya trae Jauría</h2>
          <p className="mt-1 text-sm text-muted-foreground">Por si llegas nuevo: todo lo que hay hasta hoy. Toca un tema.</p>
        </div>
        {RESUMEN.map(({ tema, cosas }, i) => {
          const Icono = ICONOS[i] ?? Bike;
          return (
            <details key={tema} className="group border-t border-tono/10">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 pt-3 [&::-webkit-details-marker]:hidden">
              <h3 className="flex flex-1 items-center gap-2.5 font-bold">
                <span className="grid size-8 place-items-center rounded-xl bg-primary/15 text-primary">
                  <Icono className="size-4" aria-hidden="true" />
                </span>
                {tema}
              </h3>
              <span className="text-sm text-muted-foreground tabular-nums">{cosas.length}</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
              </summary>
              <ul className="mt-3 flex flex-col gap-2">
                {cosas.map((cosa) => (
                  <li key={cosa} className="flex gap-3 text-[0.95rem] leading-relaxed text-foreground/85">
                    <span aria-hidden="true" className="mt-[0.65em] size-1.5 shrink-0 rounded-full bg-primary/60" />
                    <span>{cosa}</span>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </section>

      <p className={cn(aMano.className, "-rotate-1 text-center text-2xl leading-snug text-amber-100/80")}>{DESPEDIDA}</p>

      <Pie className="mt-auto pt-4" />
    </main>
  );
}
