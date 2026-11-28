import { cuantos } from "@/lib/formato";
import { Check, Lock } from "lucide-react";
import { InsigniaRango } from "@/components/insignia-rango";
import type { AjustesManada } from "@/lib/manada";
import { cn } from "@/lib/utils";

/**
 * El camino de los rangos, como el mapa de niveles de un videojuego: de abajo (Cachorro) arriba (Leyenda), con los
 * conseguidos a color, el tuyo destacado con su barra y los que faltan bloqueados con lo que cuesta llegar. Al lado de
 * cada uno, cuánta gente del club está ahí.
 */
export function CaminoRangos({ puntos, porRango, kmMedios, ajustes }: { puntos: number; porRango: Map<number, number>; kmMedios: number; ajustes: AjustesManada }) {
  const RANGOS = ajustes.rangos;
  const porSalida = ajustes.puntos.salida + Math.max(0, Math.round(kmMedios));
  return (
    <ol className="relative flex flex-col-reverse gap-3">
      {/* La carretera que une los niveles */}
      <span aria-hidden="true" className="absolute top-8 bottom-8 left-[2.4rem] w-1.5 rounded-full bg-[repeating-linear-gradient(to_bottom,#ffffff22_0_10px,transparent_10px_20px)]" />
      {RANGOS.map((r, i) => {
        const siguiente = RANGOS[i + 1];
        const conseguido = puntos >= r.desde;
        const actual = conseguido && (!siguiente || puntos < siguiente.desde);
        const faltan = r.desde - puntos;
        const salidas = Math.max(1, Math.ceil(faltan / porSalida));
        const avance = actual && siguiente ? (puntos - r.desde) / (siguiente.desde - r.desde) : 0;
        const gente = porRango.get(r.nivel) ?? 0;
        return (
          <li
            key={r.nivel}
            aria-current={actual ? "step" : undefined}
            className={cn(
              "relative flex items-center gap-4 rounded-2xl border p-3 pr-4",
              actual ? "border-2 bg-card shadow-[0_0_40px_-12px_var(--c)]" : conseguido ? "border-white/10 bg-card/70" : "border-dashed border-white/10 bg-background/40",
            )}
            style={{ "--c": r.color, borderColor: actual ? r.color : undefined } as React.CSSProperties}
          >
            <span className={cn("relative shrink-0", !conseguido && "opacity-45 grayscale")}>
              <InsigniaRango rango={r} className={actual ? "size-16" : "size-14"} />
              <span
                className={cn(
                  "absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-background",
                  conseguido ? "bg-exito text-black" : "bg-muted text-muted-foreground",
                )}
              >
                {conseguido ? <Check className="size-3.5" strokeWidth={3.5} /> : <Lock className="size-3" strokeWidth={3} />}
              </span>
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-xs font-bold tracking-widest text-muted-foreground uppercase">Nivel {r.nivel}</span>
                {actual ? (
                  <span className="rounded-full px-2 py-0.5 text-xs font-black text-black uppercase" style={{ background: r.color }}>
                    Estás aquí
                  </span>
                ) : null}
              </span>
              <span className="titular block text-2xl leading-tight" style={{ color: conseguido ? r.color : undefined }}>
                {r.nombre}
              </span>
              <span className="block text-sm text-foreground/75">{r.lema}</span>
              {actual && siguiente ? (
                <span className="mt-2 block h-2.5 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full" style={{ width: `${Math.max(4, avance * 100)}%`, background: `linear-gradient(90deg, ${r.color}, ${siguiente.color})` }} />
                </span>
              ) : null}
              {!conseguido ? (
                <span className="mt-1 block text-sm font-semibold text-foreground/85">
                  {faltan === 1 ? "Te falta" : "Te faltan"} {cuantos(faltan, "punto", "puntos")} · {salidas === 1 ? "una salida" : `unas ${salidas} salidas`}
                </span>
              ) : null}
            </span>

            <span className="shrink-0 text-right">
              <span className="block text-lg font-black tabular-nums">{r.desde.toLocaleString("es-ES")}</span>
              <span className="block text-xs text-muted-foreground">puntos</span>
              {gente ? (
                <span className="mt-1 block text-xs font-semibold text-muted-foreground">
                  {gente} {gente === 1 ? "persona" : "personas"}
                </span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
