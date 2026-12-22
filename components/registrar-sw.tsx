"use client";

import { useEffect } from "react";

const HOJAS = "jauria-hojas";

/**
 * Pone en marcha el ayudante del navegador (`public/sw.js`), que enseña «Sin conexión» en vez de la página de error
 * cuando no hay red. Solo en la versión publicada: en el ordenador de desarrollo estorbaría al cambiar código.
 */
export function RegistrarSw() {
  // Las hojas para ir sin cobertura llevan teléfonos: se van al cerrar la sesión (los botones de «Salir» van en un
  // formulario con `data-salir`), al borrar la cuenta o dejar el club, y las de salidas pasadas en cuanto se abre la app.
  useEffect(() => {
    if (!("caches" in window)) return;
    const tirarTodas = () => void caches.delete(HOJAS).catch(() => undefined);
    const alEnviar = (e: Event) => (e.target as Element | null)?.closest?.("form[data-salir]") && tirarTodas();
    document.addEventListener("submit", alEnviar, true);
    if (window.location.pathname === "/hasta-pronto") tirarTodas();
    else
      void (async () => {
        if (!(await caches.has(HOJAS))) return;
        const cache = await caches.open(HOJAS);
        for (const peticion of await cache.keys()) {
          const hasta = (await cache.match(peticion))?.headers.get("X-Jauria-Hasta");
          if (!hasta || new Date(hasta).getTime() < Date.now()) await cache.delete(peticion);
        }
      })().catch(() => undefined);
    return () => document.removeEventListener("submit", alEnviar, true);
  }, []);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Sin ayudante la app funciona igual; solo no habrá pantalla «Sin conexión».
    });
  }, []);
  return null;
}
