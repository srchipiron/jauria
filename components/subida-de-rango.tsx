"use client";

import { useEffect, useState } from "react";
import { Compartir } from "@/components/compartir";
import { InsigniaRango } from "@/components/insignia-rango";
import type { Rango } from "@/lib/manada";
import { useDialogo } from "@/lib/dialogo";
import { tinta } from "@/lib/utils";

/**
 * «¡Has subido a Lobo!»: cuando entras y tu rango es más alto que la última vez que lo viste en este móvil, lo celebra
 * una sola vez, sin adornos. La primera vez solo lo apunta (no celebra lo que ya tenías).
 */
export function SubidaDeRango({ slug, usuario, rango }: { slug: string; usuario: string; rango: Rango }) {
  const [celebrar, setCelebrar] = useState(false);
  const caja = useDialogo(() => setCelebrar(false), celebrar);

  useEffect(() => {
    // Por persona y club: si en el mismo móvil entra otra persona, no hereda la marca de la anterior.
    // Sin memoria del navegador (ventana privada), no se celebra: mejor nada que celebrarlo en cada visita.
    const clave = `jauria-rango-${slug}-${usuario}`;
    try {
      const antes = Number(localStorage.getItem(clave) ?? "0");
      localStorage.setItem(clave, String(rango.nivel));
      if (antes && rango.nivel > antes) setCelebrar(true);
    } catch {
      // Sin almacenamiento: nada.
    }
  }, [slug, usuario, rango.nivel]);

  if (!celebrar) return null;
  return (
    <div
      ref={caja}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Has subido a ${rango.nombre}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-6 outline-none backdrop-blur-md"
      onClick={() => setCelebrar(false)}
    >
      {/* Sobria: el escudo, el nombre y dos botones; sin rayos ni confeti (antes, un estallido de rayos que giraba). */}
      <div className="subida-entra relative flex max-w-sm flex-col items-center text-center">
        <InsigniaRango rango={rango} className="size-40" />
        <p className="mt-4 text-lg font-bold text-muted-foreground">Subes de rango</p>
        <p className="titular mt-1 text-6xl" style={tinta(rango.color)}>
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
