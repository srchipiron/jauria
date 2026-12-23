"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

/**
 * Hoja que sube desde abajo (propuesta 5 de «Jauría, nueva cara»): para lo corto (reportar, pedir parada, compartir)
 * sin cambiar de pantalla. En el móvil sale pegada abajo, al alcance del pulgar, y se cierra deslizándola hacia abajo,
 * tocando fuera, con la X o con «Esc»; en el ordenador sale en el centro. Es un `<dialog>` del navegador: va por
 * encima de todo (también de la cabecera fija), no deja tocar lo de detrás y devuelve el foco al cerrarse.
 */
export function Hoja({
  abierta,
  alCerrar,
  titulo,
  children,
  className,
}: {
  abierta: boolean;
  alCerrar: () => void;
  titulo: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const [saliendo, setSaliendo] = useState(false);
  const arrastre = useRef<{ y: number; dy: number } | null>(null);
  // Si está puesta y aún no se ha dicho que se cerró, y la espera de la animación de salida.
  const puesta = useRef(false);
  const espera = useRef<number | undefined>(undefined);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) {
      window.clearTimeout(espera.current);
      espera.current = undefined;
      d.showModal();
      puesta.current = true;
      setSaliendo(false);
      // Lo de detrás no se mueve mientras la hoja está abierta.
      document.documentElement.style.overflow = "hidden";
    } else if (!abierta && d.open) {
      d.close();
    }
  }, [abierta]);

  useEffect(
    () => () => {
      window.clearTimeout(espera.current);
      document.documentElement.style.overflow = "";
    },
    [],
  );

  function acabar() {
    if (!puesta.current) return;
    puesta.current = false;
    window.clearTimeout(espera.current);
    espera.current = undefined;
    document.documentElement.style.overflow = "";
    const d = ref.current;
    if (d) {
      d.style.transform = "";
      d.style.transition = "";
    }
    setSaliendo(false);
    alCerrar();
  }

  // El navegador avisa de que se cerró (`close`) un momento después de quitarla. Si se esperaba a ese aviso, tocar el
  // botón justo entonces no hacía nada (para la app seguía abierta). Por eso se dice en el acto.
  function quitar() {
    ref.current?.close();
    flushSync(acabar);
  }

  function quitarLuego() {
    if (espera.current === undefined) espera.current = window.setTimeout(quitar, 180);
  }

  function cerrar() {
    const d = ref.current;
    if (!d?.open) return alCerrar();
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (quieto) return quitar();
    setSaliendo(true);
    quitarLuego();
  }

  function soltar() {
    const d = ref.current;
    const a = arrastre.current;
    arrastre.current = null;
    if (!d || !a) return;
    d.style.transition = "transform 0.18s ease-out";
    if (a.dy > 90) {
      d.style.transform = "translateY(110%)";
      quitarLuego();
    } else {
      d.style.transform = "";
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      data-sin-tiron
      data-hoja
      data-saliendo={saliendo || undefined}
      onClose={() => {
        // Si ya se ha vuelto a abrir, este aviso es de la vez anterior.
        if (!ref.current?.open) acabar();
      }}
      onCancel={(e) => {
        e.preventDefault();
        cerrar();
      }}
      // Tocar fuera (en el fondo oscuro) la cierra: el clic llega al propio `<dialog>`, no a lo de dentro.
      onClick={(e) => {
        if (e.target === e.currentTarget) cerrar();
      }}
      className={cn(
        "hoja inset-x-0 bottom-0 m-0 mx-auto mt-auto max-h-[88dvh] w-full max-w-full overflow-hidden rounded-t-3xl border-t border-tono/10 bg-card p-0 text-foreground shadow-2xl",
        "sm:my-auto sm:max-w-lg sm:rounded-3xl sm:border",
        className,
      )}
    >
      <div className="flex max-h-[88dvh] flex-col">
        {/* El asa: se arrastra hacia abajo para cerrar. */}
        <div
          className="flex shrink-0 touch-none cursor-grab flex-col px-5 pt-2.5 sm:pt-4"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button")) return;
            arrastre.current = { y: e.clientY, dy: 0 };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            if (ref.current) ref.current.style.transition = "none";
          }}
          onPointerMove={(e) => {
            const a = arrastre.current;
            if (!a || !ref.current) return;
            a.dy = Math.max(0, e.clientY - a.y);
            ref.current.style.transform = `translateY(${a.dy}px)`;
          }}
          onPointerUp={soltar}
          onPointerCancel={soltar}
        >
          <span aria-hidden="true" className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-tono/20 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <h2 id={idTitulo} className="pt-1 text-xl leading-tight font-bold">
              {titulo}
            </h2>
            <button
              type="button"
              onClick={cerrar}
              aria-label="Cerrar"
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-tono/10 hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-3 overflow-y-auto overscroll-contain px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  );
}

/**
 * Un botón que abre una hoja desde abajo con lo que lleve dentro. Lo de dentro puede venir ya hecho del servidor
 * (enlaces, otros componentes), así que vale para juntar en una hoja lo que antes ocupaba la pantalla.
 */
export function BotonConHoja({
  texto,
  titulo,
  icono,
  children,
  className,
}: {
  texto: ReactNode;
  titulo: ReactNode;
  icono?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        aria-haspopup="dialog"
        className={cn(
          // El mismo botón que los demás secundarios («Añadir a mi calendario», «Editar…»): antes era blanco y los otros
          // grises, y en la ficha de la salida se veían dos estilos seguidos.
          buttonVariants({ variant: "outline" }),
          className,
        )}
      >
        {icono}
        {texto}
      </button>
      <Hoja abierta={abierta} alCerrar={() => setAbierta(false)} titulo={titulo}>
        {children}
      </Hoja>
    </>
  );
}
