import type { Rango } from "@/lib/manada";
import { cn } from "@/lib/utils";

/**
 * El escudo de un rango de la manada: un emblema con la cabeza de lobo, del color de su rango y con tantas muescas
 * como su nivel. Se ve bien en grande (la Manada, el carné) y en pequeño (el ranking).
 */
export function InsigniaRango({ rango, className }: { rango: Rango; className?: string }) {
  const id = `brillo-${rango.nivel}`;
  return (
    <svg viewBox="0 0 100 112" role="img" aria-label={`Rango: ${rango.nombre}`} className={cn("size-14 drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)]", className)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.45" stopColor={rango.color} />
          <stop offset="1" stopColor="#0b0908" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      {/* Escudo */}
      <path d="M50 2 L94 18 V58 C94 84 74 100 50 110 C26 100 6 84 6 58 V18 Z" fill={`url(#${id})`} stroke={rango.color} strokeWidth="3" />
      <path d="M50 10 L86 23 V58 C86 79 70 93 50 101 C30 93 14 79 14 58 V23 Z" fill="#0b0908" opacity="0.55" />
      {/* Cabeza de lobo, de frente y a base de triángulos */}
      <g fill={rango.color}>
        <path d="M28 26 L38 48 L44 42 Z" />
        <path d="M72 26 L62 48 L56 42 Z" />
        <path d="M34 46 L50 40 L66 46 L62 64 L50 78 L38 64 Z" />
      </g>
      <g fill="#0b0908">
        <path d="M40 54 L46 56 L42 59 Z" />
        <path d="M60 54 L54 56 L58 59 Z" />
        <path d="M46 68 L54 68 L50 73 Z" />
      </g>
      {/* Muescas del nivel */}
      <g fill={rango.color}>
        {Array.from({ length: rango.nivel }, (_, i) => {
          const x = 50 - rango.nivel * 4 + i * 8 + 4;
          return <rect key={i} x={x - 2.5} y="86" width="5" height="5" rx="1" transform={`rotate(45 ${x} 88.5)`} />;
        })}
      </g>
    </svg>
  );
}
