"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type CosaDeLaLista = {
  id: string;
  texto: string;
  /** Debajo, en pequeño: por qué o qué mirar. */
  detalle?: string | null;
  /** Algo que está mal de verdad (la ITV vencida): sale en rojo y con enlace a Mi taller. */
  mal?: boolean;
};

/**
 * «Antes de salir»: la lista para repasar la moto y lo que hay que llevar, desde el día antes. Lo que se marca se
 * guarda solo en este móvil (no le importa a nadie más), por salida.
 */
export function AntesDeSalir({ salidaId, cosas, taller }: { salidaId: string; cosas: CosaDeLaLista[]; taller: string }) {
  const clave = `jauria:antes-de-salir:${salidaId}`;
  const [hechas, setHechas] = useState<string[]>([]);
  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem(clave) ?? "[]");
      if (Array.isArray(guardado)) setHechas(guardado.filter((x) => typeof x === "string"));
    } catch {}
  }, [clave]);

  function marcar(id: string) {
    setHechas((antes) => {
      const ahora = antes.includes(id) ? antes.filter((x) => x !== id) : [...antes, id];
      try {
        localStorage.setItem(clave, JSON.stringify(ahora));
      } catch {}
      return ahora;
    });
  }

  const listas = cosas.filter((c) => hechas.includes(c.id)).length;
  const todo = listas === cosas.length;

  return (
    <section aria-labelledby="antes-de-salir" className="canto rounded-xl">
      <div className="flex items-baseline justify-between gap-3 px-4 pt-3">
        <h2 id="antes-de-salir" className="text-lg font-bold">
          Antes de salir
        </h2>
        <p className={cn("shrink-0 text-sm font-semibold tabular-nums", todo ? "text-exito" : "text-muted-foreground")} aria-live="polite">
          {todo ? "Todo listo" : `${listas} de ${cosas.length}`}
        </p>
      </div>
      <p className="px-4 text-sm text-muted-foreground">Repásalo antes de arrancar. Lo que marcas solo se guarda en tu móvil.</p>
      <ul className="mt-2 divide-y divide-tono/10 border-t border-tono/10">
        {cosas.map((c) => {
          const hecha = hechas.includes(c.id);
          return (
            <li key={c.id}>
              <label className="flex min-h-14 cursor-pointer items-start gap-3 px-4 py-3 hover:bg-muted/50">
                <input type="checkbox" checked={hecha} onChange={() => marcar(c.id)} className="peer sr-only" />
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                    hecha ? "border-exito bg-exito text-background" : c.mal ? "border-destructive" : "border-tono/30",
                  )}
                >
                  {hecha ? <Check className="size-4" strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block font-semibold", hecha && "text-muted-foreground line-through")}>{c.texto}</span>
                  {c.detalle ? <span className={cn("block text-sm", c.mal ? "font-medium text-destructive" : "text-muted-foreground")}>{c.detalle}</span> : null}
                </span>
              </label>
              {c.mal ? (
                <Link href={taller} className="-mt-1 mb-2 ml-9 inline-flex min-h-11 items-center px-4 text-sm font-semibold text-primary underline-offset-2 hover:underline">
                  Verlo en Mi taller
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
