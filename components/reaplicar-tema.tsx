"use client";

import { useEffect } from "react";

/**
 * Vuelve a poner el tema (claro u oscuro) al montarse. Hace falta en las páginas que salen en lugar de otra a medio
 * cargar (la de «no existe» y la de error): Next las pinta a veces sin el guion del tema de app/layout.tsx, y salían
 * oscuras aunque el móvil estuviera en claro. Si el guion está, se usa; si no, hace lo mismo aquí.
 */
export function ReaplicarTema() {
  useEffect(() => {
    const guion = (window as unknown as { jauriaTema?: () => void }).jauriaTema;
    if (guion) return guion();
    let elegido: string | null = null;
    try {
      elegido = localStorage.getItem("jauria:tema");
    } catch {}
    const claro = elegido === "claro" || (elegido !== "oscuro" && window.matchMedia?.("(prefers-color-scheme: light)").matches);
    document.documentElement.toggleAttribute("data-claro", claro);
    document.documentElement.style.colorScheme = claro ? "light" : "dark";
  }, []);
  return null;
}
