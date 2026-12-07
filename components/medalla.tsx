import { COLOR_NIVEL, NOMBRE_NIVEL, type EstadoLogro, type Nivel } from "@/lib/logros";
import { cn, tinta } from "@/lib/utils";

/**
 * Una medalla de logro: aro del color de su nivel (bronce, plata, oro, diamante; morado las exclusivas y rojo las
 * únicas) con el dibujo dentro. Sin conseguir, en gris; si es oculta y no se tiene, un «?».
 */
export function Medalla({
  nivel,
  emoji,
  tiene,
  oculta,
  className,
}: {
  nivel: Nivel;
  emoji: string;
  tiene: boolean;
  oculta?: boolean;
  className?: string;
}) {
  const c = COLOR_NIVEL[nivel];
  const id = `m-${nivel}-${tiene ? 1 : 0}`;
  const escondida = oculta && !tiene;
  return (
    <span
      role="img"
      aria-label={escondida ? "Logro secreto" : `${NOMBRE_NIVEL[nivel]}${tiene ? "" : ", sin conseguir"}`}
      className={cn("relative inline-flex size-14 shrink-0 items-center justify-center", className)}
    >
      <svg viewBox="0 0 100 100" className={cn("absolute inset-0 size-full", !tiene && "opacity-40 grayscale")} aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={c.brillo} />
            <stop offset="0.5" stopColor={c.aro} />
            <stop offset="1" stopColor="#1c1410" />
          </linearGradient>
        </defs>
        {/* Las únicas y exclusivas, con picos (como un sello); las demás, redondas con muescas. */}
        {nivel === "unica" || nivel === "exclusiva" ? (
          <polygon
            points={Array.from({ length: 24 }, (_, i) => {
              const r = i % 2 ? 44 : 49;
              const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
              return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`;
            }).join(" ")}
            fill={`url(#${id})`}
          />
        ) : (
          <circle cx="50" cy="50" r="48" fill={`url(#${id})`} />
        )}
        <circle cx="50" cy="50" r="36" fill="#14100d" stroke={c.brillo} strokeOpacity="0.5" strokeWidth="2" />
        {nivel === "diamante" || nivel === "unica" ? (
          <circle cx="50" cy="50" r="40" fill="none" stroke={c.brillo} strokeOpacity="0.8" strokeWidth="1.5" strokeDasharray="3 4" />
        ) : null}
      </svg>
      <span className={cn("relative text-[1.6em] leading-none", !tiene && "opacity-50 grayscale")} aria-hidden="true">
        {escondida ? "❔" : emoji}
      </span>
    </span>
  );
}

/** La vitrina del perfil: hasta 3 logros en grande, con su nombre. */
export function Vitrina({ logros, vacio }: { logros: EstadoLogro[]; vacio?: string }) {
  if (!logros.length) return vacio ? <p className="text-sm text-muted-foreground">{vacio}</p> : null;
  return (
    <ul className="grid grid-cols-3 gap-2" aria-label="Vitrina de logros">
      {logros.map((l) => (
        <li key={l.clave} className="flex flex-col items-center gap-1 text-center">
          <Medalla nivel={l.nivel} emoji={l.emoji} tiene className="size-16 text-base" />
          <span className="text-sm leading-tight font-bold">{l.nombre}</span>
          <span className="text-xs leading-tight" style={tinta(COLOR_NIVEL[l.nivel].brillo)}>
            {l.texto ?? NOMBRE_NIVEL[l.nivel]}
          </span>
        </li>
      ))}
    </ul>
  );
}
