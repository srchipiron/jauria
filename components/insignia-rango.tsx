import type { Rango } from "@/lib/manada";
import { cn } from "@/lib/utils";

/**
 * El escudo de un rango de la manada: un emblema con la cabeza de lobo, del color de su rango y con tantas muescas
 * como su nivel. Se ve bien en grande (la Manada, el carné) y en pequeño (el ranking).
 */
export function InsigniaRango({ rango, className, ojosVivos = false }: { rango: Rango; className?: string; ojosVivos?: boolean }) {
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
      {/* Ojos que se encienden cuando les da el reflejo (solo en el carné). La fuerza la pone el carné en --ojos
          (de 0 a 1, ya multiplicada por el nivel): halo del color del rango, núcleo casi blanco y, en los rangos
          altos, un destello en cruz. */}
      {ojosVivos ? (
        <g className="ojos-lobo" style={{ opacity: "var(--ojos, 0)" }}>
          <defs>
            <filter id={`${id}-halo`} x="-150%" y="-150%" width="400%" height="400%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
            <filter id={`${id}-aura`} x="-200%" y="-200%" width="500%" height="500%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
          </defs>
          {/* Aura grande y suave alrededor de la cara, y halo intenso en cada ojo. */}
          <ellipse cx="50" cy="57" rx="20" ry="11" fill={rango.color} opacity="0.55" filter={`url(#${id}-aura)`} />
          <g filter={`url(#${id}-halo)`} fill={rango.color}>
            <ellipse cx="43" cy="56.5" rx="8" ry="6" />
            <ellipse cx="57" cy="56.5" rx="8" ry="6" />
          </g>
          <g filter={`url(#${id}-halo)`} fill="#ffffff" opacity="0.8">
            <ellipse cx="43" cy="56.5" rx="3.5" ry="2.5" />
            <ellipse cx="57" cy="56.5" rx="3.5" ry="2.5" />
          </g>
          <g fill="#fffbea">
            <path d="M40 54 L46 56 L42 59 Z" />
            <path d="M60 54 L54 56 L58 59 Z" />
          </g>
          {rango.nivel >= 5 ? (
            <g fill="#ffffff" className="ojos-destello">
              {[43, 57].map((cx) => (
                <path key={cx} d={`M${cx} 44.5 L${cx + 1.3} 55.2 L${cx + 12} 56.5 L${cx + 1.3} 57.8 L${cx} 68.5 L${cx - 1.3} 57.8 L${cx - 12} 56.5 L${cx - 1.3} 55.2 Z`} />
              ))}
            </g>
          ) : null}
        </g>
      ) : null}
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
