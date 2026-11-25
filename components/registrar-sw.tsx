"use client";

import { useEffect } from "react";

/**
 * Pone en marcha el ayudante del navegador (`public/sw.js`), que enseña «Sin conexión» en vez de la página de error
 * cuando no hay red. Solo en la versión publicada: en el ordenador de desarrollo estorbaría al cambiar código.
 */
export function RegistrarSw() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Sin ayudante la app funciona igual; solo no habrá pantalla «Sin conexión».
    });
  }, []);
  return null;
}
