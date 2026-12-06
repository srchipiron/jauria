"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { APK, APK_ID, APK_NUMERO, COOKIE_APK } from "@/lib/apk";

const QUITADO = "jauria:actualizar-app-quitado";

/**
 * Aviso de que hay una versión nueva de la app de Android (v0.65.2). La app dice su número al arrancar (`/app?apk=`,
 * en una cookie); si la publicada es más nueva, sale «Actualizar», que abre la pantalla de la app que la descarga y
 * abre el instalador (ActualizarActivity). Las apps de antes no dicen su número: se las reconoce por venir de la app
 * (`android-app://`) y su «Actualizar» descarga el archivo con el navegador. Solo dentro de la app, nunca en el navegador.
 */
export function ActualizarApp() {
  const [instalada, setInstalada] = useState<number | null>(null);

  useEffect(() => {
    try {
      if (!window.matchMedia("(display-mode: standalone)").matches) return;
      if (sessionStorage.getItem(QUITADO) === String(APK_NUMERO)) return;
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
    <section aria-label="Versión nueva de la app" className="flex items-center gap-3 rounded-2xl border border-primary/50 bg-primary/10 p-3">
      <Download className="size-6 shrink-0 text-primary" aria-hidden="true" />
      <p className="min-w-0 flex-1 font-semibold leading-snug">
        App nueva<span className="hidden sm:inline">: hay una versión más reciente para instalar</span>
      </p>
      <a href={enlace} className="flex h-11 shrink-0 items-center rounded-xl bg-primary px-4 font-bold text-primary-foreground">
        Actualizar
      </a>
      <button
        type="button"
        aria-label="Ahora no"
        onClick={() => {
          try {
            sessionStorage.setItem(QUITADO, String(APK_NUMERO));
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
