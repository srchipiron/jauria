"use client";

import { useEffect, useRef } from "react";

/** Los que hay abiertos, el último encima: solo ese atiende al teclado. */
const abiertos: HTMLElement[] = [];

const SE_PUEDE_TOCAR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), audio[controls], summary, [tabindex]:not([tabindex="-1"])';

/**
 * Para lo que se abre a pantalla completa sin ser un `<dialog>` del navegador (el modo en ruta, las guías, el visor…):
 * al abrirse, el teclado y el lector de pantalla entran dentro; el tabulador no se escapa a lo de debajo, «Esc» cierra
 * (si se le pasa `alCerrar`) y al cerrar se vuelve a donde se estaba. La caja necesita `tabIndex={-1}`.
 */
export function useDialogo<T extends HTMLElement = HTMLDivElement>(alCerrar?: () => void, abierto = true) {
  const ref = useRef<T>(null);
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;

  useEffect(() => {
    const caja = ref.current;
    if (!abierto || !caja) return;
    const antes = document.activeElement;
    if (!caja.contains(antes)) caja.focus({ preventScroll: true });
    abiertos.push(caja);

    const alTeclear = (e: KeyboardEvent) => {
      // Una `Hoja` abierta por encima lleva su propio teclado.
      if (e.defaultPrevented || abiertos[abiertos.length - 1] !== caja || document.querySelector("dialog[open]")) return;
      if (e.key === "Escape" && cerrar.current) {
        e.preventDefault();
        cerrar.current();
        return;
      }
      if (e.key !== "Tab") return;
      const dentro = Array.from(caja.querySelectorAll<HTMLElement>(SE_PUEDE_TOCAR)).filter((x) => x.getClientRects().length > 0);
      const primero = dentro[0];
      const ultimo = dentro[dentro.length - 1];
      const actual = document.activeElement;
      if (!primero || !ultimo) {
        e.preventDefault();
        caja.focus();
      } else if (e.shiftKey ? actual === primero || actual === caja || !caja.contains(actual) : actual === ultimo || !caja.contains(actual)) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primero).focus();
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      const i = abiertos.lastIndexOf(caja);
      if (i >= 0) abiertos.splice(i, 1);
      // El botón que lo abrió puede haberse quitado de la pantalla: entonces, al que quede abierto debajo.
      const volver = antes instanceof HTMLElement && antes.isConnected && antes !== document.body ? antes : abiertos[abiertos.length - 1];
      volver?.focus({ preventScroll: true });
    };
  }, [abierto]);

  return ref;
}
