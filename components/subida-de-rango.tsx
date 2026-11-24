"use client";

import { useEffect, useState } from "react";
import { Compartir } from "@/components/compartir";
import { InsigniaRango } from "@/components/insignia-rango";
import type { Rango } from "@/lib/manada";

/**
 * «¡Has subido a Lobo!»: cuando entras y tu rango es más alto que la última vez que lo viste en este móvil, lo celebra
 * en grande una sola vez. La primera vez solo lo apunta (no celebra lo que ya tenías).
 */
export function SubidaDeRango({ slug, usuario, rango }: { slug: string; usuario: string; rango: Rango }) {
  const [celebrar, setCelebrar] = useState(false);

  useEffect(() => {
    // Por persona y club: si en el mismo móvil entra otra persona, no hereda la marca de la anterior.
    const clave = `jauria-rango-${slug}-${usuario}`;
    const antes = Number(localStorage.getItem(clave) ?? "0");
    if (antes && rango.nivel > antes) setCelebrar(true);
    localStorage.setItem(clave, String(rango.nivel));
  }, [slug, usuario, rango.nivel]);

  if (!celebrar) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Has subido a ${rango.nombre}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-6 backdrop-blur-md"
      onClick={() => setCelebrar(false)}
    >
      {/* Estallido de rayos del color del rango */}
      <div
        aria-hidden="true"
        className="subida-rayos absolute size-[42rem] rounded-full opacity-60"
        style={{ background: `repeating-conic-gradient(${rango.color}55 0deg 8deg, transparent 8deg 20deg)` }}
      />
      <div className="subida-entra relative flex max-w-sm flex-col items-center text-center">
        <InsigniaRango rango={rango} className="size-40" />
        <p className="mt-4 font-bold tracking-[0.25em] text-muted-foreground uppercase">Subes de rango</p>
        <p className="titular mt-1 text-6xl" style={{ color: rango.color }}>
          {rango.nombre}
        </p>
        <p className="mt-3 text-xl text-foreground/90">{rango.lema}.</p>
        {/* Que lo vean los amigos: enlace público con el rango y el club, sin el nombre de nadie. */}
        <div className="mt-6 w-full" onClick={(e) => e.stopPropagation()}>
          <Compartir url={`${window.location.origin}/c/${slug}/rango/${rango.nivel}`} texto={`🐺 ¡Ya soy ${rango.nombre}! ¿Te vienes a rodar?`} titulo="Cuéntalo" />
        </div>
        <button
          type="button"
          onClick={() => setCelebrar(false)}
          className="mt-6 h-14 rounded-2xl px-10 text-lg font-black text-background"
          style={{ background: rango.color }}
        >
          ¡A rodar!
        </button>
      </div>
    </div>
  );
}
