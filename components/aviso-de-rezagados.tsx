"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Avatar } from "@/components/avatar";
import type { Persona } from "@/components/en-directo";
import { ahoraDelServidor, ponerEnHora } from "@/lib/reloj";
import { rezagados } from "@/lib/rezagados";
import { cn } from "@/lib/utils";

/** `lleva`: quien lleva la salida; si nadie abre, «lejos» se mide desde su posición. */
export type Vigilar = { guia: string | null; grupo: string | null; lleva: string | null };

/**
 * Aviso de rezagado (v0.64.15): para quien lleva la salida y quien cierra, quién se ha quedado sin señal o lejos de
 * quien abre. Cuando aparece alguien nuevo, el móvil vibra (en los que lo permiten), por si va en el manillar.
 */
export function AvisoDeRezagados({
  personas,
  vistasEn,
  yo,
  vigilar,
  alTocar,
  grande = false,
}: {
  personas: Persona[];
  /** Cuándo llegaron esas posiciones (con eso se cuentan los minutos sin señal). */
  vistasEn: number;
  yo: string;
  vigilar: Vigilar;
  /** Tocar a alguien: en el mapa, centrarlo. */
  alTocar?: (p: Persona) => void;
  grande?: boolean;
}) {
  const atras = useMemo(
    () =>
      vistasEn
        ? rezagados(personas, vigilar.guia, vistasEn, yo, vigilar.lleva).map((r) => ({ ...r, persona: personas.find((p) => p.usuario_id === r.usuario_id)! }))
        : [],
    [personas, vigilar.guia, vigilar.lleva, vistasEn, yo],
  );

  const yaAvisados = useRef<Set<string>>(new Set());
  useEffect(() => {
    const ahora = new Set(atras.map((r) => r.usuario_id));
    const nuevo = [...ahora].some((id) => !yaAvisados.current.has(id));
    yaAvisados.current = ahora;
    if (nuevo) {
      try {
        // Los navegadores no dejan vibrar hasta que la persona ha tocado la pantalla (y lo apuntan como error en la
        // consola): hasta entonces queda el aviso en pantalla.
        const tocada = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true;
        const menosMovimiento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        if (tocada && !menosMovimiento) navigator.vibrate?.([300, 150, 300]);
      } catch {
        // Sin vibración: queda el aviso en pantalla.
      }
    }
  }, [atras]);

  if (!atras.length) return null;
  return (
    <section aria-label="Se ha quedado atrás" aria-live="assertive" className={cn("rounded-2xl border border-destructive/60 bg-destructive/10 p-3", grande && "border-2 p-4")}>
      <p className={cn("flex items-center gap-2 px-1 font-bold text-destructive", grande && "text-xl font-black")}>
        <TriangleAlert className={cn("size-5 shrink-0", grande && "size-7")} />
        {atras.length === 1 ? "Alguien se ha quedado atrás" : `${atras.length} se han quedado atrás`}
      </p>
      <ul className="mt-1">
        {atras.map(({ usuario_id, motivo, persona: p }) => {
          const dentro = (
            <>
              <Avatar nombre={p.nombre} foto={p.foto} className={grande ? "size-11 text-base" : "size-9 text-sm"} />
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate font-semibold", grande && "text-lg font-bold")}>{p.nombre}</span>
                <span className={cn("block text-sm font-semibold text-destructive", grande && "text-base")}>{motivo}</span>
              </span>
            </>
          );
          return (
            <li key={usuario_id}>
              {alTocar ? (
                <button type="button" onClick={() => alTocar(p)} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 py-1.5 text-left hover:bg-destructive/10">
                  {dentro}
                </button>
              ) : (
                <div className="flex min-h-11 items-center gap-3 px-1 py-1.5">{dentro}</div>
              )}
            </li>
          );
        })}
      </ul>
      {vigilar.grupo ? (
        <Link href={vigilar.grupo} className={cn("mt-1 inline-flex min-h-11 items-center px-1 font-semibold text-destructive underline underline-offset-2", grande && "text-lg font-black")}>
          Ver el grupo entero y llamar
        </Link>
      ) : null}
    </section>
  );
}

/** El mismo aviso fuera del mapa (en los botones del modo en ruta): mira las posiciones por su cuenta cada 15 segundos. */
export function VigilarGrupo({ slug, salidaId, yo, vigilar }: { slug: string; salidaId: string; yo: string; vigilar: Vigilar }) {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vistasEn, setVistasEn] = useState(0);
  useEffect(() => {
    let vivo = true;
    const mirar = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch(`/c/${slug}/salidas/${salidaId}/ubicaciones`, { cache: "no-store" });
        if (r.ok && vivo) {
          ponerEnHora(r);
          setPersonas((await r.json()) as Persona[]);
          setVistasEn(ahoraDelServidor());
        }
      } catch {
        // Sin cobertura un momento: se vuelve a intentar en la siguiente vuelta.
      }
    };
    void mirar();
    const cada = setInterval(() => void mirar(), 15_000);
    return () => {
      vivo = false;
      clearInterval(cada);
    };
  }, [slug, salidaId]);
  return <AvisoDeRezagados personas={personas} vistasEn={vistasEn} yo={yo} vigilar={vigilar} grande />;
}
