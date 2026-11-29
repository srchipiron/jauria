"use client";

import { useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { InsigniaRango } from "@/components/insignia-rango";
import { Vacio } from "@/components/tarjetas";
import { rangoDe, type AjustesManada, type Progreso } from "@/lib/manada";
import { nombreVisible } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const COLOR_DEL_PUESTO = ["bg-primary text-primary-foreground", "bg-foreground/80 text-background", "bg-primary/40 text-foreground"];

/**
 * La clasificación de la manada, con «Temporada» y «Desde siempre». Llegan las dos de una vez y se cambia de una a
 * otra aquí mismo, al momento: sin recargar la página ni volver arriba.
 */
export function Clasificacion({
  slug,
  yo,
  anio,
  temporada,
  siempre,
  ajustes,
}: {
  slug: string;
  yo: string;
  anio: number;
  temporada: Progreso[];
  siempre: Progreso[];
  /** Rangos y puntos que tiene puestos la administración. */
  ajustes: AjustesManada;
}) {
  const [desdeSiempre, setDesdeSiempre] = useState(false);
  // El rango es el de toda la vida, se mire la temporada o no.
  const rangoDeCada = new Map(siempre.map((p) => [p.usuario_id, rangoDe(p.puntos, ajustes, p.rango_max).actual]));
  const filas = (desdeSiempre ? siempre : temporada).filter((f) => f.puntos > 0);
  const podio = !desdeSiempre && filas.length >= 3;
  // Con los mismos puntos, el mismo puesto (antes el podio ponía 2.º y 3.º a dos empatados).
  const puesto = filas.map((f) => filas.findIndex((g) => g.puntos === f.puntos) + 1);
  const empatado = (i: number) => filas.some((g, j) => j !== i && g.puntos === filas[i]!.puntos);

  return (
    <>
      <div role="tablist" aria-label="Periodo" className="mb-3 grid grid-cols-2 gap-2">
        {[
          { texto: `Temporada ${anio}`, activo: !desdeSiempre, poner: false },
          { texto: "Desde siempre", activo: desdeSiempre, poner: true },
        ].map((p) => (
          <button
            key={p.texto}
            type="button"
            role="tab"
            aria-selected={p.activo}
            onClick={() => setDesdeSiempre(p.poner)}
            className={cn(
              "flex h-12 items-center justify-center rounded-full border text-base font-semibold transition-colors",
              p.activo ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {p.texto}
          </button>
        ))}
      </div>

      {/* En la temporada, con tres o más, el podio en grande: 2º, 1º y 3º, a distintas alturas. */}
      {podio ? (
        <div className="mb-3 grid grid-cols-3 items-end gap-2" aria-label="Podio de la temporada">
          {[1, 0, 2].map((i) => {
            const f = filas[i]!;
            const rango = rangoDeCada.get(f.usuario_id) ?? rangoDe(0, ajustes).actual;
            return (
              <Link
                key={f.usuario_id}
                href={`/c/${slug}/socios/${f.usuario_id}`}
                className={cn(
                  "aparece flex flex-col items-center gap-1.5 rounded-2xl border px-2 pt-3 text-center",
                  i === 0 ? "border-primary/70 bg-primary/15 pb-6" : i === 1 ? "border-white/15 bg-card pb-4" : "border-white/10 bg-card pb-2",
                  f.usuario_id === yo && "ring-2 ring-primary",
                )}
              >
                <span className="text-3xl leading-none" aria-hidden="true">{["🥇", "🥈", "🥉"][puesto[i]! - 1]}</span>
                {empatado(i) ? <span className="text-xs font-bold text-muted-foreground">empate</span> : null}
                <span className="relative">
                  <Avatar nombre={nombreVisible(f)} foto={f.foto_ruta} className={i === 0 ? "size-16 text-2xl" : "size-12 text-lg"} />
                  <InsigniaRango rango={rango} className="absolute -right-2 -bottom-1.5 size-6 drop-shadow" />
                </span>
                <span className="w-full truncate text-sm font-bold">{nombreVisible(f)}</span>
                <span className={cn("font-black tabular-nums", i === 0 ? "text-2xl text-primary" : "text-lg")}>{f.puntos.toLocaleString("es-ES")}</span>
              </Link>
            );
          })}
        </div>
      ) : null}

      {filas.length ? (
        <ol className="flex flex-col gap-2" aria-label={desdeSiempre ? "Clasificación desde siempre" : `Clasificación de la temporada ${anio}`}>
          {filas.map((f, i) => {
            if (podio && i < 3) return null;
            const soyYo = f.usuario_id === yo;
            const rango = rangoDeCada.get(f.usuario_id) ?? rangoDe(0, ajustes).actual;
            return (
              <li key={f.usuario_id}>
                <Link
                  href={`/c/${slug}/socios/${f.usuario_id}`}
                  className={cn("flex items-center gap-3 rounded-xl border bg-card px-3 py-3 transition-colors hover:bg-muted", soyYo && "border-primary/70 bg-primary/10")}
                >
                  {/* En la liga de la temporada, el podio lleva su medalla. */}
                  {!desdeSiempre && i < 3 ? (
                    <span className="flex size-8 shrink-0 items-center justify-center text-2xl" aria-label={`${i + 1}º`}>
                      {["🥇", "🥈", "🥉"][puesto[i]! - 1] ?? puesto[i]}
                    </span>
                  ) : (
                    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold", COLOR_DEL_PUESTO[puesto[i]! - 1] ?? "bg-muted text-muted-foreground")}>
                      {puesto[i]}
                      {empatado(i) ? "=" : ""}
                    </span>
                  )}
                  {/* El escudo del rango va pegado a la cara: como columna aparte, en un móvil dejaba el nombre en «Probet…». */}
                  <span className="relative shrink-0">
                    <Avatar nombre={nombreVisible(f)} foto={f.foto_ruta} className={i === 0 ? "size-12 text-xl" : undefined} />
                    <InsigniaRango rango={rango} className="absolute -right-2 -bottom-1.5 size-6 drop-shadow" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {nombreVisible(f)}
                      {soyYo ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      <span style={{ color: rango.color }} className="font-bold">
                        {rango.nombre}
                      </span>
                      {" · "}
                      {f.rutas === 1 ? "1 salida" : `${f.rutas} salidas`}
                      {f.km > 0 ? ` · ${f.km.toLocaleString("es-ES")} km` : ""}
                    </span>
                  </span>
                  <span className="min-w-14 shrink-0 pl-1 text-right">
                    <span className={cn("block leading-none font-extrabold", i === 0 ? "text-2xl text-primary" : "text-xl")}>{f.puntos.toLocaleString("es-ES")}</span>
                    <span className="text-xs text-muted-foreground">{f.puntos === 1 ? "punto" : "puntos"}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      ) : (
        <Vacio>
          {desdeSiempre
            ? "Todavía no se ha celebrado ninguna salida con gente apuntada."
            : "Esta temporada todavía no se ha celebrado ninguna salida. ¡Apúntate a la próxima y estrena la clasificación!"}
        </Vacio>
      )}
    </>
  );
}
