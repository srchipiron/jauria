"use client";

// Control antirrobots de Cloudflare (Turnstile) dentro de un formulario. Casi siempre pasa solo, sin pulsar nada.
// Mete en el formulario el campo `cf-turnstile-response`, que comprueba `esUnaPersona` en el servidor.
// Sin `NEXT_PUBLIC_TURNSTILE_SITEKEY` no enseña nada.
// Pesa mucho (más de 1,5 MB entre su programa y su comprobación): no se carga hasta que el formulario está cerca de
// verse o alguien toca uno de sus campos. Así la web del club carga rápido para quien solo mira.
import { useEffect, useRef } from "react";

const PROGRAMA = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** Pone el programa de Cloudflare en la página una sola vez. */
function cargarPrograma() {
  if (document.querySelector(`script[src="${PROGRAMA}"]`)) return;
  const script = document.createElement("script");
  script.src = PROGRAMA;
  script.async = true;
  document.head.appendChild(script);
}

type Turnstile = {
  render: (el: HTMLElement, opciones: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const CLAVE = process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY;

export function Antirrobots() {
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!CLAVE || !caja.current) return;
    const el = caja.current;
    let id: string | null = null;
    let espera: ReturnType<typeof setInterval> | null = null;
    let reinicio: ReturnType<typeof setTimeout> | null = null;

    const pintar = () => {
      if (!window.turnstile || id) return false;
      id = window.turnstile.render(el, { sitekey: CLAVE, language: "es", theme: "dark", "refresh-expired": "auto" });
      return true;
    };
    let empezado = false;
    const empezar = () => {
      if (empezado) return;
      empezado = true;
      vista?.disconnect();
      cargarPrograma();
      if (!pintar()) espera = setInterval(() => pintar() && espera && clearInterval(espera), 200);
    };
    // Cuando el formulario está a menos de una pantalla, o en cuanto se toca un campo: lo que pase antes.
    const vista =
      "IntersectionObserver" in window
        ? new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && empezar(), { rootMargin: "800px 0px" })
        : null;
    if (vista) vista.observe(el);
    else empezar();

    // Cada respuesta vale una sola vez: tras enviar, se pide otra por si hay que volver a mandarlo.
    const formulario = el.closest("form");
    const alEnviar = () => {
      reinicio = setTimeout(() => id && window.turnstile?.reset(id), 1500);
    };
    formulario?.addEventListener("submit", alEnviar);
    formulario?.addEventListener("focusin", empezar);

    return () => {
      vista?.disconnect();
      formulario?.removeEventListener("focusin", empezar);
      if (espera) clearInterval(espera);
      if (reinicio) clearTimeout(reinicio);
      formulario?.removeEventListener("submit", alEnviar);
      if (id) window.turnstile?.remove(id);
    };
  }, []);

  if (!CLAVE) return null;
  return <div ref={caja} className="min-h-[65px]" />;
}
