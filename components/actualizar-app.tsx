"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { APK, APK_ID, APK_NUMERO, COOKIE_APK } from "@/lib/apk";

const QUITADO = "jauria:actualizar-app-quitado";
/** Con «Ahora no», el aviso se calla un día (antes, solo hasta cerrar la app: salía en cada arranque). */
const UN_DIA = 24 * 3600 * 1000;

/** Si se ha dicho «Ahora no» a esta versión hace menos de un día. */
function callado() {
  try {
    const [numero, cuando] = (localStorage.getItem(QUITADO) ?? "").split(":");
    return numero === String(APK_NUMERO) && Date.now() - Number(cuando) < UN_DIA;
  } catch {
    return false;
  }
}

/**
 * Aviso de que hay una versión nueva de la app de Android (v0.65.2). La app dice su número al arrancar (`/app?apk=`,
 * en una cookie); si la publicada es más nueva, sale «Actualizar», que abre la pantalla de la app que la descarga y
 * abre el instalador (ActualizarActivity). Las apps de antes no dicen su número: se las reconoce por venir de la app
 * (`android-app://`) y su «Actualizar» descarga el archivo con el navegador. Solo dentro de la app, nunca en el navegador.
 * v0.89.26: dice claro que es una versión nueva de la app (no «App nueva», que parecía otra app) y que no se pierde
 * nada; «Ahora no» lo calla un día.
 */
export function ActualizarApp() {
  const [instalada, setInstalada] = useState<number | null>(null);

  useEffect(() => {
    try {
      if (!window.matchMedia("(display-mode: standalone)").matches) return;
      if (callado()) return;
      let numero = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_APK}=(\\d+)`))?.[1];
      if (!numero && document.referrer.startsWith("android-app://club.jauria")) {
        numero = "0";
        document.cookie = `${COOKIE_APK}=0; path=/; max-age=${365 * 24 * 3600}; samesite=lax`;
      }
      if (numero) setInstalada(Number(numero));
    } catch {
      // Sin cookies o sin sessionStorage: no se avisa.
    }
  }, []);

  if (instalada === null || instalada >= APK_NUMERO) return null;
  // La app nueva sabe actualizarse sola; la de antes, no: a esa se le baja el archivo y se instala encima.
  const enlace = instalada > 0 ? `intent://actualizar#Intent;scheme=${APK_ID};package=${APK_ID};end` : APK;
  return (
    <section aria-label="Versión nueva de la app" className="flex items-center gap-3 border-l-4 border-primary py-2 pl-3">
      <Download className="size-6 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 flex-1 leading-snug">
        <p className="font-semibold">Hay una versión nueva de la app</p>
        <p className="text-sm text-muted-foreground">
          {instalada > 0 ? "Un minuto, y no pierdes nada." : "Se descarga y la instalas encima. No pierdes nada."}
        </p>
      </div>
      <a href={enlace} className="flex h-11 shrink-0 items-center rounded-xl bg-primary px-4 font-bold text-primary-foreground">
        Actualizar
      </a>
      <button
        type="button"
        aria-label="Ahora no"
        onClick={() => {
          try {
            localStorage.setItem(QUITADO, `${APK_NUMERO}:${Date.now()}`);
          } catch {}
          setInstalada(null);
        }}
        className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-tono/5"
      >
        <X className="size-5" />
      </button>
    </section>
  );
}
