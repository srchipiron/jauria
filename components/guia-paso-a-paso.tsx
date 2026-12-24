"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronLeft, X } from "lucide-react";
import { marcarGuiaVista } from "@/lib/acciones";
import { useDialogo } from "@/lib/dialogo";
import type { Guia } from "@/lib/guias";
import { cn } from "@/lib/utils";

/**
 * Una guía paso a paso a pantalla completa: un paso cada vez, con letra grande, «Siguiente», «Atrás» y «Saltar».
 * Pensada para quien no se maneja con el móvil: un solo botón grande para seguir.
 */
function Reproductor({ guia, slug, alCerrar }: { guia: Guia; slug: string; alCerrar: (vista: boolean) => void }) {
  const [paso, setPaso] = useState(0);
  const [, empezar] = useTransition();
  const p = guia.pasos[paso]!;
  const ultimo = paso === guia.pasos.length - 1;

  const acabar = () => {
    empezar(() => marcarGuiaVista(guia.id));
    alCerrar(true);
  };

  const caja = useDialogo(acabar);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && !ultimo) setPaso((n) => n + 1);
      if (e.key === "ArrowLeft" && paso > 0) setPaso((n) => n - 1);
    };
    document.addEventListener("keydown", tecla);
    document.documentElement.classList.add("overflow-hidden");
    return () => {
      document.removeEventListener("keydown", tecla);
      document.documentElement.classList.remove("overflow-hidden");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, ultimo]);

  return (
    <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-label={guia.titulo} className="outline-none fixed inset-0 z-50 flex flex-col bg-background/97 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <p className="min-w-0 truncate text-sm font-semibold text-muted-foreground">{guia.titulo}</p>
        <button type="button" onClick={acabar} className="flex h-11 shrink-0 items-center gap-1 rounded-full px-3 font-semibold text-muted-foreground hover:text-foreground">
          Saltar <X className="size-4" />
        </button>
      </div>

      <div key={paso} className="aparece mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
        <span className="text-8xl leading-none drop-shadow-lg" aria-hidden="true">{p.icono}</span>
        <h2 className="titular text-3xl">{p.titulo}</h2>
        <p className="text-xl leading-relaxed text-foreground/90">{p.texto}</p>
        {p.ir ? (
          <Link href={`/c/${slug}${p.ir.ruta}`} onClick={acabar} className="font-semibold text-primary underline underline-offset-4">
            {p.ir.texto}
          </Link>
        ) : null}
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex justify-center gap-2" aria-label={`Paso ${paso + 1} de ${guia.pasos.length}`}>
          {guia.pasos.map((_, i) => (
            <span key={i} className={cn("h-2 rounded-full transition-[width,background-color]", i === paso ? "w-8 bg-primary" : "w-2 bg-muted-foreground/40")} />
          ))}
        </div>
        <div className="flex gap-3">
          {paso > 0 ? (
            <button type="button" onClick={() => setPaso(paso - 1)} aria-label="Atrás" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border text-foreground">
              <ChevronLeft className="size-7" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => (ultimo ? acabar() : setPaso(paso + 1))}
            className="brillo flex h-16 flex-1 items-center justify-center rounded-2xl bg-primary text-xl font-black text-primary-foreground"
          >
            {ultimo ? "¡Entendido!" : "Siguiente"}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Al abrir la app: la bienvenida (la primera vez) o las guías de lo nuevo que falten, una detrás de otra.
 * Las pruebas automáticas lo apagan con `jauria:sin-tutorial` en el almacenamiento del navegador.
 */
export function TutorialAlAbrir({ guias, slug }: { guias: Guia[]; slug: string }) {
  const [cola, setCola] = useState<Guia[]>([]);
  useEffect(() => {
    let apagado = false;
    try {
      apagado = localStorage.getItem("jauria:sin-tutorial") === "1";
    } catch {
      // Sin almacenamiento: se enseña.
    }
    if (!apagado) setCola(guias);
    // Solo al entrar: si cambia de pantalla no se vuelve a abrir (ya se habrá marcado como vista).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const actual = cola[0];
  if (!actual) return null;
  return <Reproductor key={actual.id} guia={actual} slug={slug} alCerrar={() => setCola((c) => c.slice(1))} />;
}

/** Botón para repasar una guía cuando se quiera (en «Guías paso a paso»). */
export function BotonGuia({ guia, slug, className }: { guia: Guia; slug: string; className?: string }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAbierta(true)} className={className}>
        Ver la guía
      </button>
      {abierta ? <Reproductor guia={guia} slug={slug} alCerrar={() => setAbierta(false)} /> : null}
    </>
  );
}
