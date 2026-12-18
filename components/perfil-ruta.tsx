"use client";

import { useState, type PointerEvent } from "react";
import type { PerfilDeRuta } from "@/lib/perfil-ruta";

const ANCHO = 320;
const ALTO = 96;
const metros = (m: number) => `${m.toLocaleString("es-ES")} m`;

/**
 * Cuánto sube y baja la ruta, con su perfil dibujado: la línea del terreno de principio a fin, lo más alto marcado y,
 * al pasar el dedo o el ratón, a qué altura se va en cada km. Para la ficha de la salida.
 */
export function PerfilRuta({ perfil }: { perfil: PerfilDeRuta }) {
  const [senalado, setSenalado] = useState<number | null>(null);
  const puntos = perfil.perfil;
  const kmFin = Math.max(1, puntos[puntos.length - 1]![0]);
  // Un poco de aire por arriba y por abajo, y nunca menos de 100 m de alto: una ruta llana no parece una montaña.
  const bajo = perfil.minima;
  const alto = Math.max(perfil.maxima, perfil.minima + 100);
  const x = (km: number) => (km / kmFin) * ANCHO;
  const y = (m: number) => 6 + (1 - (m - bajo) / (alto - bajo)) * (ALTO - 12);
  const linea = puntos.map(([km, m], i) => `${i ? "L" : "M"}${x(km).toFixed(1)},${y(m).toFixed(1)}`).join(" ");
  const relleno = `${linea} L${ANCHO},${ALTO} L0,${ALTO} Z`;
  const cima = puntos.reduce((mejor, p) => (p[1] > mejor[1] ? p : mejor), puntos[0]!);

  const mover = (e: PointerEvent<SVGSVGElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const km = ((e.clientX - caja.left) / caja.width) * kmFin;
    let i = 0;
    for (let j = 1; j < puntos.length; j++) if (Math.abs(puntos[j]![0] - km) < Math.abs(puntos[i]![0] - km)) i = j;
    setSenalado(i);
  };
  const p = senalado !== null ? puntos[senalado]! : null;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-foreground/90">
        Sube <strong>{metros(perfil.sube)}</strong> y baja <strong>{metros(perfil.baja)}</strong>. Lo más alto,{" "}
        <strong>{metros(perfil.maxima)}</strong>
        {perfil.kmMaxima > 0 && perfil.kmMaxima < perfil.kmTotales ? ` en el km ${perfil.kmMaxima}` : ""}.
      </p>
      <figure className="flex flex-col gap-1">
        <p aria-live="polite" className="h-5 text-sm font-semibold tabular-nums">
          {p ? `km ${p[0].toLocaleString("es-ES")} · ${metros(p[1])}` : <span className="font-normal text-muted-foreground">Pasa el dedo por el perfil para ver la altura en cada km.</span>}
        </p>
        <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
          <div className="flex flex-col justify-between py-0.5 text-right text-xs text-muted-foreground tabular-nums" aria-hidden="true">
            <span>{metros(alto)}</span>
            <span>{metros(bajo)}</span>
          </div>
          <svg
            viewBox={`0 0 ${ANCHO} ${ALTO}`}
            preserveAspectRatio="none"
            className="h-24 w-full touch-none border-b border-tono/15"
            role="img"
            aria-label={`Perfil de la ruta: de ${metros(perfil.minima)} a ${metros(perfil.maxima)} en ${perfil.kmTotales} km`}
            onPointerMove={mover}
            onPointerDown={mover}
            onPointerLeave={() => setSenalado(null)}
          >
            <path d={relleno} className="fill-primary/15" />
            <path d={linea} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={2} strokeLinejoin="round" className="stroke-primary" />
            {p ? (
              <line x1={x(p[0])} x2={x(p[0])} y1={0} y2={ALTO} vectorEffect="non-scaling-stroke" strokeWidth={1} className="stroke-foreground/40" />
            ) : (
              <line x1={x(cima[0])} x2={x(cima[0])} y1={y(cima[1])} y2={ALTO} vectorEffect="non-scaling-stroke" strokeWidth={1} strokeDasharray="3 3" className="stroke-foreground/30" />
            )}
          </svg>
          <span />
          <div className="flex justify-between text-xs text-muted-foreground tabular-nums" aria-hidden="true">
            <span>km 0</span>
            <span>km {perfil.kmTotales}</span>
          </div>
        </div>
        <figcaption className="text-sm text-muted-foreground">Alturas del modelo del terreno de Copernicus, por Open-Meteo.</figcaption>
      </figure>
    </div>
  );
}
