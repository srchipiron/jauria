"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Hoja } from "@/components/hoja";
import { Simbolo } from "@/components/marca";
import { cn } from "@/lib/utils";

export type ClubParaCambiar = { slug: string; nombre: string; color: string; logo: string | null };

/**
 * Para quien está en más de un club o grupo: el nombre del club (arriba en el móvil, en el menú lateral en el
 * ordenador, o la fila de Perfil) abre una hoja con todos los suyos y se cambia de uno a otro de un toque. Con un solo
 * club no hace falta: quien lo usa pone el enlace de siempre.
 */
export function CambiarDeClub({
  actual,
  clubes,
  children,
  className,
  conFlechas = true,
}: {
  actual: string;
  clubes: ClubParaCambiar[];
  children: ReactNode;
  className?: string;
  /** La marca de «se puede cambiar» al lado (en la fila de Perfil ya hay su propia flecha). */
  conFlechas?: boolean;
}) {
  const [abierta, setAbierta] = useState(false);
  const ahora = clubes.find((c) => c.slug === actual)?.nombre;
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        aria-haspopup="dialog"
        aria-label={`Cambiar de club o grupo${ahora ? ` (ahora: ${ahora})` : ""}`}
        className={cn("text-left", className)}
      >
        {children}
        {conFlechas ? <ChevronsUpDown aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" /> : null}
      </button>
      <Hoja abierta={abierta} alCerrar={() => setAbierta(false)} titulo="Tus clubes y grupos">
        <ul className="-mx-2 flex flex-col">
          {clubes.map((c) => {
            const esEste = c.slug === actual;
            return (
              <li key={c.slug}>
                <Link
                  href={`/c/${c.slug}/inicio`}
                  aria-current={esEste ? "page" : undefined}
                  onClick={() => setAbierta(false)}
                  className="flex min-h-14 items-center gap-3 rounded-xl px-2 hover:bg-tono/5 aria-[current=page]:bg-tono/[0.06]"
                >
                  {/* Su escudo; si aún no tiene, el lobo en el color de ese club (como arriba en su cabecera). */}
                  {c.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.logo} alt="" className="size-10 shrink-0 rounded-xl border border-tono/10 bg-background/60 object-contain p-0.5" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-primary/15"
                      style={{ "--primary": c.color } as React.CSSProperties}
                    >
                      <Simbolo className="size-7" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate font-bold">{c.nombre}</span>
                  {esEste ? (
                    <span className="flex items-center gap-1 text-sm font-semibold text-muted-foreground">
                      <Check className="size-4" />
                      Aquí estás
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
        <Link href="/clubes" className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-tono/15 font-bold hover:bg-tono/5">
          <Search className="size-5" />
          Buscar otros clubes y grupos
        </Link>
      </Hoja>
    </>
  );
}
