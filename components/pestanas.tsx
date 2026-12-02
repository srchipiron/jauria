"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Pestana = { id: string; titulo: string; contenido: ReactNode; /** Anclas (#algo) que abren esta pestaña. */ anclas?: string[] };

/**
 * Pestañas dentro de una pantalla: se cambia en el propio móvil, sin recargar. La elegida se recuerda en la dirección
 * (#id) para que «atrás» y los enlaces con ancla (#retos) lleven a la buena. Todo el contenido viene ya del servidor:
 * las que no se ven solo se esconden.
 */
export function Pestanas({ pestanas, etiqueta, inicial }: { pestanas: Pestana[]; etiqueta: string; /** La que se abre primero (si no, la primera). */ inicial?: string }) {
  const [activa, setActiva] = useState(pestanas.find((p) => p.id === inicial)?.id ?? pestanas[0]!.id);

  useEffect(() => {
    const leer = () => {
      const ancla = window.location.hash.slice(1);
      if (!ancla) return;
      const p = pestanas.find((x) => x.id === ancla || x.anclas?.includes(ancla));
      if (!p) return;
      setActiva(p.id);
      // Si el ancla es de algo de dentro (#retos), se baja hasta ello cuando ya se ve.
      if (ancla !== p.id) requestAnimationFrame(() => document.getElementById(ancla)?.scrollIntoView({ block: "start" }));
    };
    leer();
    window.addEventListener("hashchange", leer);
    return () => window.removeEventListener("hashchange", leer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const elegir = (id: string) => {
    setActiva(id);
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <div className="flex flex-col gap-8">
      <div role="tablist" aria-label={etiqueta} className="sticky top-0 z-20 -mx-5 grid grid-flow-col auto-cols-fr border-b border-white/10 bg-background/95 px-5 backdrop-blur lg:top-0 lg:mx-0 lg:px-0">
        {pestanas.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`pestana-${p.id}`}
            aria-selected={activa === p.id}
            aria-controls={`panel-${p.id}`}
            onClick={() => elegir(p.id)}
            className={cn(
              // La pestaña elegida, subrayada con el color del club (antes, una pastilla rellena).
              "-mb-px min-h-12 border-b-[3px] px-1 text-base leading-tight font-bold transition-colors",
              activa === p.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {p.titulo}
          </button>
        ))}
      </div>
      {pestanas.map((p) => (
        <div key={p.id} role="tabpanel" id={`panel-${p.id}`} aria-labelledby={`pestana-${p.id}`} hidden={activa !== p.id} className="flex flex-col gap-8">
          {p.contenido}
        </div>
      ))}
    </div>
  );
}
