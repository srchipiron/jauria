import { CARAS_DEL_LOBO, CARAS_DEL_LOBO_SENCILLO, LOBO_EN_ICONO, NARIZ_DEL_LOBO, NARIZ_DEL_LOBO_SENCILLO, OJO_DEL_LOBO, OJO_DEL_LOBO_SENCILLO, espejo, puntosSvg } from "@/lib/lobo";
import { cn } from "@/lib/utils";

/**
 * El símbolo de Jauría junto al nombre (de 20 a 40 píxeles): el lobo sencillo, sin resplandor y con más contraste,
 * que a ese tamaño se lee mejor que el del icono de la app (`lib/lobo.ts`).
 */
export function Simbolo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("size-9", className)} aria-hidden="true">
      <rect x="8" y="8" width="496" height="496" rx="104" fill="#0c0a09" stroke="#f97316" strokeOpacity="0.45" strokeWidth="16" />
      <g transform={LOBO_EN_ICONO} strokeLinejoin="round">
        {CARAS_DEL_LOBO_SENCILLO.map((c, i) => (
          <g key={i}>
            <polygon points={puntosSvg(c.puntos)} fill={c.izquierda} stroke={c.izquierda} strokeWidth="2" />
            <polygon points={puntosSvg(espejo(c.puntos))} fill={c.derecha} stroke={c.derecha} strokeWidth="2" />
          </g>
        ))}
        <polygon points={puntosSvg(OJO_DEL_LOBO_SENCILLO)} fill="#fff7d6" />
        <polygon points={puntosSvg(espejo(OJO_DEL_LOBO_SENCILLO))} fill="#fff7d6" />
        <polygon points={NARIZ_DEL_LOBO_SENCILLO} fill="#0c0a09" />
      </g>
    </svg>
  );
}

/** El lobo en grande dentro de su neumático, como en la foto de perfil de las redes. */
export function EmblemaLobo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1080 1080" className={cn("size-72", className)} aria-hidden="true">
      <defs>
        <radialGradient id="jauria-emblema" cx="50%" cy="48%" r="50%">
          <stop offset="0" stopColor="#f97316" stopOpacity="0.5" />
          <stop offset="0.5" stopColor="#9a3412" stopOpacity="0.18" />
          <stop offset="1" stopColor="#0c0a09" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="540" cy="540" r="540" fill="url(#jauria-emblema)" />
      <g fill="#f97316" opacity="0.9">
        <circle cx="540" cy="540" r="490" fill="none" stroke="#f97316" strokeWidth="10" />
        {Array.from({ length: 48 }, (_, i) => (
          <rect key={i} x="532" y="16" width="16" height="26" rx="4" transform={`rotate(${(i * 360) / 48} 540 540)`} />
        ))}
      </g>
      <g transform="translate(540 550) scale(1.1) translate(-540 -540)" strokeLinejoin="round">
        {CARAS_DEL_LOBO.map((c, i) => (
          <g key={i}>
            <polygon points={puntosSvg(c.puntos)} fill={c.izquierda} stroke={c.izquierda} strokeWidth="1.5" />
            <polygon points={puntosSvg(espejo(c.puntos))} fill={c.derecha} stroke={c.derecha} strokeWidth="1.5" />
          </g>
        ))}
        <g fill="#fff7d6" style={{ filter: "drop-shadow(0 0 10px #fde68a)" }}>
          <polygon points={puntosSvg(OJO_DEL_LOBO)} />
          <polygon points={puntosSvg(espejo(OJO_DEL_LOBO))} />
        </g>
        <polygon points={NARIZ_DEL_LOBO} fill="#0c0a09" />
      </g>
    </svg>
  );
}

export function Marca({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight", className)}>
      <Simbolo />
      <span>
        Jaur<span className="text-primary">ía</span>
      </span>
    </span>
  );
}
