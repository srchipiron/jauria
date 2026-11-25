import { CARAS_DEL_LOBO, LOBO_EN_ICONO, NARIZ_DEL_LOBO, OJO_DEL_LOBO, espejo, puntosSvg } from "@/lib/lobo";
import { cn } from "@/lib/utils";

/** El símbolo de Jauría: la cabeza de lobo en facetas sobre el cuadro oscuro (el mismo dibujo que el icono y las redes). */
export function Simbolo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("size-9", className)} aria-hidden="true">
      {/* El mismo id en cada copia: todas definen el mismo resplandor, así que da igual cuál use el navegador. */}
      <defs>
        <radialGradient id="jauria-resplandor" cx="50%" cy="46%" r="60%">
          <stop offset="0" stopColor="#f97316" stopOpacity="0.5" />
          <stop offset="0.5" stopColor="#9a3412" stopOpacity="0.2" />
          <stop offset="1" stopColor="#0c0a09" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill="#0c0a09" />
      <rect width="512" height="512" rx="112" fill="url(#jauria-resplandor)" stroke="#f97316" strokeOpacity="0.35" strokeWidth="10" />
      <g transform={LOBO_EN_ICONO} strokeLinejoin="round">
        {CARAS_DEL_LOBO.map((c, i) => (
          <g key={i}>
            <polygon points={puntosSvg(c.puntos)} fill={c.izquierda} stroke={c.izquierda} strokeWidth="2" />
            <polygon points={puntosSvg(espejo(c.puntos))} fill={c.derecha} stroke={c.derecha} strokeWidth="2" />
          </g>
        ))}
        <polygon points={puntosSvg(OJO_DEL_LOBO)} fill="#fff7d6" />
        <polygon points={puntosSvg(espejo(OJO_DEL_LOBO))} fill="#fff7d6" />
        <polygon points={NARIZ_DEL_LOBO} fill="#0c0a09" />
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
