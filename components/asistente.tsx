"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Un asistente «paso a paso» para lo que tiene miga (crear una salida, un club…): una pregunta por pantalla, con
 * «Atrás» y «Siguiente» grandes, «Paso 2 de 6» y una raya de progreso. Pedido por el dueño el 7/12/2026: «una interfaz
 * te lleva paso a paso a modo de tutorial si quieres».
 *
 * Va DENTRO de un `<Formulario>`: todos los pasos están montados a la vez (los que no tocan, escondidos), así lo escrito
 * no se pierde al ir atrás o adelante y el formulario manda todo junto con la misma acción de siempre. El botón de
 * enviar del `Formulario` solo se ve en el último paso: el formulario lleva `CLASE_FORMULARIO_ASISTENTE`.
 *
 * Al pulsar «Siguiente» se comprueban los campos obligatorios del paso (los mismos `required` del formulario de una
 * pantalla) y, si falta algo, se dice qué en una línea, sin pasar.
 */

export type PasoDeAsistente = {
  id: string;
  /** La pregunta, corta: «¿Qué día y a qué hora?». */
  titulo: string;
  /** Una frase llana: qué se pide y para qué. */
  explicacion: ReactNode;
  /** Se puede dejar como está: junto al número de paso pone «se puede dejar». */
  opcional?: boolean;
  /** Lo que se rellena. Si es una función, recibe lo escrito hasta ahora (para el repaso del final). */
  contenido: ReactNode | ((datos: FormData, irA: (id: string) => void) => ReactNode);
  /** Una comprobación más, aparte de los `required`: devuelve el aviso o nada. */
  comprobar?: (datos: FormData) => string | null;
};

export { CLASE_FORMULARIO_ASISTENTE } from "@/lib/asistente";

export function Asistente({
  pasos,
  alCambiarDePaso,
  todoALaVista = false,
}: {
  pasos: PasoDeAsistente[];
  alCambiarDePaso?: (paso: number) => void;
  /**
   * «Todo en una pantalla»: los mismos pasos, uno debajo de otro y sin «Siguiente». Como los campos son los mismos, al
   * cambiar de modo no se pierde nada de lo escrito.
   */
  todoALaVista?: boolean;
}) {
  const [actual, setActual] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  // Lo escrito, leído del formulario al cambiar de paso (para el repaso y para los pasos que dependen de otros).
  const [datos, setDatos] = useState<FormData | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeraVez = useRef(true);
  const ultimo = actual === pasos.length - 1;

  const leer = () => {
    const form = caja.current?.closest("form");
    return form ? new FormData(form) : new FormData();
  };

  useEffect(() => {
    setDatos(leer());
    alCambiarDePaso?.(actual);
    // Al cambiar de paso, el lector de pantalla y la vista van a la pregunta nueva (no la primera vez: no salta la página).
    if (primeraVez.current || todoALaVista) {
      primeraVez.current = false;
      return;
    }
    titulo.current?.focus({ preventScroll: true });
    caja.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actual]);

  function siguiente() {
    const paso = caja.current?.querySelector<HTMLElement>(`[data-paso="${pasos[actual]!.id}"]`);
    const campos = paso ? Array.from(paso.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")) : [];
    const mal = campos.find((c) => !c.checkValidity());
    if (mal) {
      setAviso(avisoDe(mal));
      if (mal.tabIndex !== -1 && !mal.classList.contains("sr-only")) mal.focus();
      return;
    }
    const extra = pasos[actual]!.comprobar?.(leer()) ?? null;
    if (extra) return setAviso(extra);
    setAviso(null);
    setActual((n) => Math.min(n + 1, pasos.length - 1));
  }

  // Desde el repaso, «Cambiar» vuelve al paso de ese dato (hacia atrás no hace falta comprobar nada).
  function irA(id: string) {
    const i = pasos.findIndex((p) => p.id === id);
    if (i < 0 || i > actual) return;
    setAviso(null);
    setActual(i);
  }

  function atras() {
    setAviso(null);
    setActual((n) => Math.max(n - 1, 0));
  }

  // «Intro» en un campo pasa al paso siguiente en vez de enviar el formulario a medias.
  function alPulsarTecla(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Enter" || ultimo || todoALaVista) return;
    const objetivo = e.target as HTMLElement;
    if (objetivo.tagName === "INPUT" && (objetivo as HTMLInputElement).type !== "checkbox" && (objetivo as HTMLInputElement).type !== "radio") {
      e.preventDefault();
      siguiente();
    }
  }

  // Un solo árbol para los dos modos (lo que no toca va como `null`, que guarda su sitio): así, al cambiar de modo, React
  // no rehace los campos y no se pierde lo escrito.
  return (
    <div
      ref={caja}
      className={cn("flex scroll-mt-24 flex-col", todoALaVista ? "gap-8" : "gap-5")}
      onKeyDown={alPulsarTecla}
      data-asistente-sigue={ultimo || todoALaVista ? undefined : ""}
    >
      {todoALaVista ? null : (
        <div>
          <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
            Paso {actual + 1} de {pasos.length}
            {pasos[actual]!.opcional ? " · se puede dejar" : null}
          </p>
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {pasos.map((p, i) => (
              <span key={p.id} className={cn("h-1.5 flex-1 rounded-sm", i <= actual ? "bg-primary" : "bg-tono/15")} />
            ))}
          </div>
        </div>
      )}

      {pasos.map((p, i) => (
        <section key={p.id} data-paso={p.id} hidden={!todoALaVista && i !== actual} aria-labelledby={`paso-${p.id}`} className="flex flex-col gap-4">
          <div>
            <h2
              id={`paso-${p.id}`}
              ref={i === actual ? titulo : undefined}
              tabIndex={-1}
              className={cn("outline-none", todoALaVista ? "scroll-mt-24 text-xl leading-tight font-bold tracking-tight text-foreground" : "titular text-2xl")}
            >
              {p.titulo}
            </h2>
            <p className={cn("mt-1", todoALaVista ? "text-sm text-muted-foreground" : "text-foreground/80")}>{p.explicacion}</p>
          </div>
          {typeof p.contenido === "function" ? ((todoALaVista || i === actual) && datos ? p.contenido(datos, irA) : null) : p.contenido}
        </section>
      ))}

      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive pl-3 font-semibold">
          {aviso}
        </p>
      ) : null}

      <div className="flex gap-3" hidden={todoALaVista}>
        {actual > 0 ? (
          <button
            type="button"
            onClick={atras}
            className="flex h-14 shrink-0 items-center justify-center gap-1 rounded-xl border border-tono/20 px-4 font-bold hover:bg-tono/5"
          >
            <ChevronLeft className="size-5" />
            Atrás
          </button>
        ) : null}
        {ultimo ? null : (
          <button
            type="button"
            onClick={siguiente}
            className="flex h-14 flex-1 items-center justify-center gap-1 rounded-xl bg-primary text-lg font-black text-primary-foreground"
          >
            Siguiente
            <ChevronRight className="size-5" />
          </button>
        )}
      </div>
    </div>
  );
}

/** El aviso de un campo que no vale, en castellano (el del navegador sale en el idioma del móvil). */
function avisoDe(campo: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  const v = campo.validity;
  if (v.customError) return campo.validationMessage;
  const etiqueta = campo.id ? campo.ownerDocument.querySelector(`label[for="${CSS.escape(campo.id)}"]`)?.textContent?.trim() : null;
  const cual = etiqueta ? `«${etiqueta}»` : "este campo";
  if (v.valueMissing) return `Rellena ${cual} para seguir.`;
  return `Revisa ${cual}: no está bien escrito.`;
}

/** Una fila del repaso final: qué es, a la izquierda; lo puesto, a la derecha; y «Cambiar» para volver a ese paso. */
export function FilaDeRepaso({ que, valor, vacio = "Sin poner", cambiar }: { que: string; valor: ReactNode; vacio?: string; cambiar?: () => void }) {
  const nada = valor === null || valor === undefined || valor === "" || valor === false;
  return (
    <div className="flex items-start gap-3 border-b border-tono/10 py-2.5 last:border-b-0">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:gap-4">
        <dt className="text-sm font-semibold text-muted-foreground sm:w-36 sm:shrink-0">{que}</dt>
        <dd className={cn("min-w-0 break-words", nada && "text-muted-foreground")}>{nada ? vacio : valor}</dd>
      </div>
      {cambiar ? (
        <button type="button" onClick={cambiar} aria-label={`Cambiar: ${que}`} className="-my-2 min-h-11 shrink-0 px-2 text-sm font-semibold text-primary underline underline-offset-4">
          Cambiar
        </button>
      ) : null}
    </div>
  );
}
