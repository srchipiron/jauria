"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Asistente, type PasoDeAsistente } from "@/components/asistente";
import { cn } from "@/lib/utils";

/** Dónde se recuerda en el móvil si se prefiere el paso a paso o todo en una pantalla. */
const CLAVE = "jauria:web-del-club";
type Modo = "pasos" | "todo";
/** El aspecto de una tarjeta (`Card`), sin cambiar de tipo de elemento. */
const CAJA = "canto rounded-xl p-4 text-card-foreground";

export type PasoDeLaWeb = {
  id: string;
  /** La pregunta del paso a paso: «¿Cómo os reconocen?». */
  titulo: string;
  /** El título de su apartado en «Todo en una pantalla»: «Imagen». */
  rotulo: string;
  explicacion: string;
  opcional?: boolean;
  contenido: ReactNode;
};

/**
 * «Web del club» paso a paso o todo en una pantalla. Va dentro del formulario de siempre (`guardarWebDelClub`, que
 * guarda todos los campos a la vez): los pasos solo reparten esos campos, y como están siempre montados, al ir atrás o
 * cambiar de modo no se pierde nada. Empieza en paso a paso si a la web le falta lo principal (logo, foto o «quiénes
 * somos»), salvo que en este móvil se eligiera otra cosa; `?modo=pasos` (desde «Pon en marcha tu club») lo fuerza.
 */
export function WebDelClubPorPasos({ pasos, incompleta, modoPedido }: { pasos: PasoDeLaWeb[]; incompleta: boolean; modoPedido: Modo | null }) {
  const [modo, setModo] = useState<Modo | null>(modoPedido);

  useEffect(() => {
    if (modoPedido) return;
    let guardado: string | null = null;
    try {
      guardado = localStorage.getItem(CLAVE);
    } catch {
      // Sin almacenamiento: según cómo esté la web.
    }
    setModo(guardado === "pasos" || guardado === "todo" ? guardado : incompleta ? "pasos" : "todo");
  }, [modoPedido, incompleta]);

  function elegir(m: Modo) {
    setModo(m);
    try {
      localStorage.setItem(CLAVE, m);
    } catch {
      // Vale para esta vez.
    }
  }

  const pasosDelAsistente: PasoDeAsistente[] = pasos.map((p) => ({
    id: p.id,
    titulo: modo === "todo" ? p.rotulo : p.titulo,
    explicacion: p.explicacion,
    opcional: p.opcional,
    // La misma caja en los dos modos (solo cambia su aspecto): si cambiara de tipo, se rehacían los campos y se perdía lo escrito.
    contenido: <div className={cn("flex flex-col gap-4", modo === "todo" && CAJA)}>{p.contenido}</div>,
  }));

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Cómo quieres rellenarla" className="grid grid-cols-2 gap-2">
        {(
          [
            { m: "pasos", texto: "Paso a paso" },
            { m: "todo", texto: "Todo en una pantalla" },
          ] as const
        ).map((o) => (
          <button
            key={o.m}
            type="button"
            role="tab"
            aria-selected={modo === o.m}
            onClick={() => elegir(o.m)}
            className={cn(
              "flex h-12 items-center justify-center rounded-lg border px-1 text-[15px] leading-tight font-semibold transition-colors",
              modo === o.m ? "border-foreground/40 bg-muted text-foreground" : "border-tono/10 text-muted-foreground hover:bg-muted",
            )}
          >
            {o.texto}
          </button>
        ))}
      </div>
      {modo === null ? (
        <p className="text-muted-foreground">Un momento…</p>
      ) : (
        <div className={cn(modo === "pasos" && CAJA)}>
          <Asistente pasos={pasosDelAsistente} todoALaVista={modo === "todo"} />
        </div>
      )}
    </div>
  );
}
