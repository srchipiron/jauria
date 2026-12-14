import type { Rango } from "@/lib/manada";
import { CARAS_DEL_LOBO, NARIZ_DEL_LOBO, OJO_DEL_LOBO, espejo } from "@/lib/lobo";
import { cn } from "@/lib/utils";

// El lobo de la marca (cuadro de 1080) encajado en el escudo (cuadro de 100 × 112).
const ESCALA = 0.093;
const ARRIBA = 18;
const a = ([x, y]: readonly [number, number]) => `${((x - 540) * ESCALA + 50).toFixed(2)},${((y - 232) * ESCALA + ARRIBA).toFixed(2)}`;
const poligono = (p: readonly (readonly [number, number])[]) => p.map(a).join(" ");

// Cada cara del lobo guarda su luz: lo clara u oscura que es en el lobo naranja de la marca. En el escudo se pinta del
// color del rango y se oscurece o aclara en la misma medida, así el lobo tiene el mismo volumen en todos los rangos.
function luz(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}
const LUZ_BASE = luz("#f97316");
const sombra = (hex: string) => {
  const d = luz(hex) - LUZ_BASE;
  return d >= 0 ? { color: "#ffffff", opacidad: Math.min(0.5, d * 1.6) } : { color: "#0b0908", opacidad: Math.min(0.78, -d * 2.4) };
};
const CARAS = CARAS_DEL_LOBO.flatMap((c) => [
  { puntos: poligono(c.puntos), ...sombra(c.izquierda) },
  { puntos: poligono(espejo(c.puntos)), ...sombra(c.derecha) },
]);
const OJOS = [poligono(OJO_DEL_LOBO), poligono(espejo(OJO_DEL_LOBO))];
const NARIZ = NARIZ_DEL_LOBO.split(" ").map((p) => a(p.split(",").map(Number) as unknown as [number, number])).join(" ");
// Centro de cada ojo, para el brillo del carné.
const centro = (p: readonly (readonly [number, number])[]) => {
  const x = p.reduce((s, [px]) => s + px, 0) / p.length;
  const y = p.reduce((s, [, py]) => s + py, 0) / p.length;
  return { x: (x - 540) * ESCALA + 50, y: (y - 232) * ESCALA + ARRIBA };
};
const CENTROS = [centro(OJO_DEL_LOBO), centro(espejo(OJO_DEL_LOBO))];

// El escudo: borde, cara interior y el campo oscuro. La mitad derecha del borde, con menos luz (como el lobo).
const BORDE = "M50 4 L93 18 V56 C93 82 74 98 50 108 C26 98 7 82 7 56 V18 Z";
const BORDE_DERECHO = "M50 4 L93 18 V56 C93 82 74 98 50 108 Z";
const CAMPO = "M50 11 L86 23 V56 C86 77 70 90 50 99 C30 90 14 77 14 56 V23 Z";

/**
 * El escudo de un rango de la manada: el lobo de Jauría del color del rango, sobre un escudo que gana adornos al subir
 * (pico desde Lobo de ruta, corona desde Alfa, alas en Leyenda) y con tantas marcas como su nivel. Se ve bien en
 * grande (la Manada, el carné) y en pequeño (la clasificación, a 24 px).
 */
export function InsigniaRango({ rango, className, ojosVivos = false }: { rango: Rango; className?: string; ojosVivos?: boolean }) {
  const id = `rango-${rango.nivel}`;
  const n = rango.nivel;
  return (
    <svg viewBox="-12 -10 124 122" role="img" aria-label={`Rango: ${rango.nombre}`} className={cn("size-14 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]", className)}>
      {/* Alas (Leyenda): plumas en facetas a cada lado. */}
      {n >= 7 ? (
        <g>
          {[
            "M8 30 L-10 22 L-4 36 Z",
            "M8 42 L-11 40 L-3 50 Z",
            "M9 54 L-8 58 L1 64 Z",
          ].map((d, i) => (
            <g key={i}>
              <path d={d} fill={rango.color} />
              <path d={d} fill="#0b0908" opacity={0.15 + i * 0.12} />
              <path d={d} fill={rango.color} transform="translate(100 0) scale(-1 1)" />
              <path d={d} fill="#0b0908" opacity={0.35 + i * 0.12} transform="translate(100 0) scale(-1 1)" />
            </g>
          ))}
        </g>
      ) : null}
      {/* Corona (Alfa y Leyenda): tres puntas sobre el escudo. */}
      {n >= 6 ? (
        <g>
          <path d="M34 9 L36 -4 L43 5 L50 -8 L57 5 L64 -4 L66 9 Z" fill={rango.color} />
          <path d="M50 -8 L57 5 L64 -4 L66 9 L50 9 Z" fill="#0b0908" opacity="0.3" />
        </g>
      ) : n >= 4 ? (
        // Pico (Lobo de ruta y Lobo veterano).
        <g>
          <path d="M42 8 L50 -4 L58 8 Z" fill={rango.color} />
          <path d="M50 -4 L58 8 L50 8 Z" fill="#0b0908" opacity="0.3" />
        </g>
      ) : null}

      {/* Escudo */}
      <path d={BORDE} fill={rango.color} />
      <path d={BORDE_DERECHO} fill="#0b0908" opacity="0.28" />
      <path d={CAMPO} fill="#16120f" />
      {/* Desde Lobo, un filete interior del color del rango. */}
      {n >= 3 ? <path d={CAMPO} fill="none" stroke={rango.color} strokeWidth="1.2" opacity="0.55" transform="translate(50 55) scale(0.92) translate(-50 -55)" /> : null}

      {/* El lobo de Jauría, del color del rango */}
      <g>
        {CARAS.map((c, i) => (
          <g key={i}>
            <polygon points={c.puntos} fill={rango.color} />
            {c.opacidad > 0.01 ? <polygon points={c.puntos} fill={c.color} opacity={c.opacidad.toFixed(2)} /> : null}
          </g>
        ))}
        <g fill="#16120f">
          {OJOS.map((p) => (
            <polygon key={p} points={p} />
          ))}
          <polygon points={NARIZ} />
        </g>
      </g>

      {/* Ojos que se encienden cuando les da el reflejo (solo en el carné). La fuerza la pone el carné en --ojos
          (de 0 a 1, ya multiplicada por el nivel): halo del color del rango, núcleo casi blanco y, en los rangos
          altos, un destello en cruz. */}
      {ojosVivos ? (
        <g className="ojos-lobo" style={{ opacity: "var(--ojos, 0)" }}>
          <defs>
            <filter id={`${id}-halo`} x="-150%" y="-150%" width="400%" height="400%">
              <feGaussianBlur stdDeviation="3.5" />
            </filter>
            <filter id={`${id}-aura`} x="-200%" y="-200%" width="500%" height="500%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>
          <ellipse cx="50" cy={CENTROS[0]!.y} rx="18" ry="10" fill={rango.color} opacity="0.55" filter={`url(#${id}-aura)`} />
          <g filter={`url(#${id}-halo)`} fill={rango.color}>
            {CENTROS.map((c) => (
              <ellipse key={c.x} cx={c.x} cy={c.y} rx="7" ry="5" />
            ))}
          </g>
          <g filter={`url(#${id}-halo)`} fill="#ffffff" opacity="0.8">
            {CENTROS.map((c) => (
              <ellipse key={c.x} cx={c.x} cy={c.y} rx="3" ry="2" />
            ))}
          </g>
          <g fill="#fffbea">
            {OJOS.map((p) => (
              <polygon key={p} points={p} />
            ))}
          </g>
          {n >= 5 ? (
            <g fill="#ffffff" className="ojos-destello">
              {CENTROS.map(({ x, y }) => (
                <path key={x} d={`M${x} ${y - 11} L${x + 1.2} ${y - 1.2} L${x + 11} ${y} L${x + 1.2} ${y + 1.2} L${x} ${y + 11} L${x - 1.2} ${y + 1.2} L${x - 11} ${y} L${x - 1.2} ${y - 1.2} Z`} />
              ))}
            </g>
          ) : null}
        </g>
      ) : null}

      {/* Marcas del nivel: rombos bajo la barbilla. */}
      <g fill={rango.color}>
        {Array.from({ length: n }, (_, i) => {
          const x = 50 - n * 2.9 + i * 5.8 + 2.9;
          return <rect key={i} x={x - 1.8} y="85.2" width="3.6" height="3.6" rx="0.5" transform={`rotate(45 ${x} 87)`} />;
        })}
      </g>
    </svg>
  );
}
