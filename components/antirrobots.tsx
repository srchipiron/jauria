"use client";

// Control antirrobots de Cloudflare (Turnstile) dentro de un formulario. Casi siempre pasa solo, sin pulsar nada.
// Mete en el formulario el campo `cf-turnstile-response`, que comprueba `esUnaPersona` en el servidor.
// Sin `NEXT_PUBLIC_TURNSTILE_SITEKEY` no enseña nada.
import Script from "next/script";
import { useEffect, useRef } from "react";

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
    if (!pintar()) espera = setInterval(() => pintar() && espera && clearInterval(espera), 200);

    // Cada respuesta vale una sola vez: tras enviar, se pide otra por si hay que volver a mandarlo.
    const formulario = el.closest("form");
    const alEnviar = () => {
      reinicio = setTimeout(() => id && window.turnstile?.reset(id), 1500);
    };
    formulario?.addEventListener("submit", alEnviar);

    return () => {
      if (espera) clearInterval(espera);
      if (reinicio) clearTimeout(reinicio);
      formulario?.removeEventListener("submit", alEnviar);
      if (id) window.turnstile?.remove(id);
    };
  }, []);

  if (!CLAVE) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" />
      <div ref={caja} className="min-h-[65px]" />
    </>
  );
}
