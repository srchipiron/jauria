"use client";

import { useEffect, type RefObject } from "react";

/** Por formulario: el botón con el que se quiso enviar mientras aún se preparaba algo. */
const enEspera = new WeakMap<HTMLFormElement, HTMLElement | null>();

/**
 * Si se pulsa «Guardar» mientras el móvil aún prepara una foto, el envío espera y sale solo cuando está lista. Antes
 * salía sin la foto y sin avisar (lo pilló la prueba de recorrido en GitHub; le pasaría igual a un móvil lento).
 * `data-preparando` cuenta cuántos campos del formulario están en ello.
 */
export function useEsperarAlPreparar(campo: RefObject<HTMLInputElement | null>, trabajando: boolean) {
  useEffect(() => {
    const formulario = campo.current?.form;
    if (!formulario) return;
    const alEnviar = (evento: SubmitEvent) => {
      if (Number(formulario.dataset.preparando ?? 0) <= 0) return;
      evento.preventDefault();
      evento.stopImmediatePropagation();
      enEspera.set(formulario, evento.submitter);
    };
    formulario.addEventListener("submit", alEnviar, true);
    return () => formulario.removeEventListener("submit", alEnviar, true);
  }, [campo]);
  useEffect(() => {
    const formulario = campo.current?.form;
    if (!formulario || !trabajando) return;
    formulario.dataset.preparando = String(Number(formulario.dataset.preparando ?? 0) + 1);
    return () => {
      const quedan = Math.max(0, Number(formulario.dataset.preparando ?? 1) - 1);
      formulario.dataset.preparando = String(quedan);
      if (quedan === 0 && enEspera.has(formulario)) {
        const boton = enEspera.get(formulario) ?? null;
        enEspera.delete(formulario);
        // Después de que las fotos preparadas hayan pasado al campo oculto.
        setTimeout(() => formulario.requestSubmit(boton));
      }
    };
  }, [campo, trabajando]);
}
