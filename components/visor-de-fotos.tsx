"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, Share2, X } from "lucide-react";

import { useDialogo } from "@/lib/dialogo";

type Foto = { url: string; alt: string };

/**
 * Visor de fotos a pantalla completa. Envuelve cualquier trozo de pantalla: los enlaces que lleven `data-foto` (con la
 * foto grande en `href`) dejan de abrirse en otra pestaña y se ven aquí, pasando de una a otra con el dedo, con las
 * flechas o con el teclado. Sin JavaScript siguen siendo enlaces normales.
 */
export function Visor({ children, className }: { children: ReactNode; className?: string }) {
  const [fotos, setFotos] = useState<Foto[] | null>(null);
  const [indice, setIndice] = useState(0);
  const carril = useRef<HTMLDivElement>(null);
  const abierto = fotos !== null;

  function alTocar(evento: MouseEvent<HTMLDivElement>) {
    if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey) return;
    const enlace = (evento.target as HTMLElement).closest<HTMLAnchorElement>("a[data-foto]");
    if (!enlace || !evento.currentTarget.contains(enlace)) return;
    evento.preventDefault();
    const todos = Array.from(evento.currentTarget.querySelectorAll<HTMLAnchorElement>("a[data-foto]"));
    setFotos(todos.map((a) => ({ url: a.href, alt: a.querySelector("img")?.alt || a.getAttribute("aria-label") || "" })));
    setIndice(Math.max(0, todos.indexOf(enlace)));
    // Para que el botón «atrás» del móvil cierre el visor en vez de salir de la pantalla.
    history.pushState({ visor: true }, "");
  }

  const cerrar = useCallback(() => {
    if (history.state?.visor) history.back();
    else setFotos(null);
  }, []);

  const caja = useDialogo(cerrar, abierto);

  const ir = useCallback((a: number) => {
    const caja = carril.current;
    if (caja) caja.scrollTo({ left: a * caja.clientWidth, behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const caja = carril.current;
    if (caja) caja.scrollTo({ left: indice * caja.clientWidth, behavior: "instant" as ScrollBehavior });
    const alVolver = () => setFotos(null);
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") ir(Math.round((carril.current?.scrollLeft ?? 0) / (carril.current?.clientWidth || 1)) + 1);
      if (e.key === "ArrowLeft") ir(Math.round((carril.current?.scrollLeft ?? 0) / (carril.current?.clientWidth || 1)) - 1);
    };
    window.addEventListener("popstate", alVolver);
    window.addEventListener("keydown", alTeclear);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("popstate", alVolver);
      window.removeEventListener("keydown", alTeclear);
      document.body.style.overflow = antes;
    };
    // Solo al abrir: después el índice lo lleva el propio deslizamiento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  async function compartir(foto: Foto) {
    try {
      if (navigator.share) await navigator.share({ url: foto.url });
      else await navigator.clipboard.writeText(foto.url);
    } catch {
      // Lo ha cancelado: nada.
    }
  }

  const actual = fotos?.[indice];
  const boton = "flex size-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur hover:bg-white/20";

  return (
    <div className={className} onClick={alTocar}>
      {children}
      {abierto && fotos
        ? createPortal(
            <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Fotos" className="fixed inset-0 z-[200] bg-black outline-none">
              <div
                ref={carril}
                onScroll={(e) => setIndice(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1)))}
                className="flex size-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none]"
              >
                {fotos.map((foto, i) => (
                  <div key={foto.url} className="flex size-full shrink-0 snap-center snap-always items-center justify-center" onClick={(e) => e.target === e.currentTarget && cerrar()}>
                    {/* Solo se cargan la que se ve y sus vecinas. */}
                    {Math.abs(i - indice) <= 1 ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={foto.url} alt={foto.alt} decoding="async" className="max-h-full max-w-full object-contain select-none" draggable={false} />
                    ) : null}
                  </div>
                ))}
              </div>

              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
                <span className="rounded-full bg-black/50 px-3 py-1 text-sm font-semibold text-white">
                  {indice + 1} / {fotos.length}
                </span>
                <span className="pointer-events-auto flex gap-2">
                  {actual ? (
                    <>
                      <button type="button" aria-label="Compartir la foto" onClick={() => compartir(actual)} className={boton}>
                        <Share2 className="size-5" />
                      </button>
                      <a href={actual.url} download target="_blank" rel="noreferrer" aria-label="Guardar la foto" className={boton}>
                        <Download className="size-5" />
                      </a>
                    </>
                  ) : null}
                  <button type="button" aria-label="Cerrar" onClick={cerrar} className={boton}>
                    <X className="size-6" />
                  </button>
                </span>
              </div>

              {fotos.length > 1 ? (
                <>
                  {indice > 0 ? (
                    <button type="button" aria-label="Foto anterior" onClick={() => ir(indice - 1)} className={`${boton} absolute top-1/2 left-3 hidden -translate-y-1/2 md:flex`}>
                      <ChevronLeft className="size-6" />
                    </button>
                  ) : null}
                  {indice < fotos.length - 1 ? (
                    <button type="button" aria-label="Foto siguiente" onClick={() => ir(indice + 1)} className={`${boton} absolute top-1/2 right-3 hidden -translate-y-1/2 md:flex`}>
                      <ChevronRight className="size-6" />
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
