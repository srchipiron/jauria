"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { anotar, configurarMedidor, deDondeLlega, esRedireccionDeNext, esRuidoDelNavegador, limpiarTexto, normalizarRuta, vaciarCola } from "@/lib/medir";

const CADA_CUANTO_MANDO = 10_000;
/**
 * La primera pantalla se manda enseguida, sin esperar a los 10 s ni a que se cierre: al cerrar de golpe, el navegador
 * tira parte de los envíos aunque diga que han salido (medido el 23/12/2026) y se perdían las visitas cortas.
 */
const PRIMERA_ENSEGUIDA = 1_000;
/** Un error igual no se apunta más de estas veces por visita (para no llenar la cola con el mismo). */
const MISMO_ERROR = 3;

/** Lo que tarda la primera pantalla en cargar, del propio navegador. */
function tiempoDeCarga() {
  const entrada = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (!entrada) return undefined;
  const fin = entrada.loadEventEnd || entrada.domContentLoadedEventEnd || entrada.responseEnd;
  return fin > 0 ? Math.round(fin) : undefined;
}

/**
 * Métricas de uso propias: apunta cada pantalla que se abre (con lo que ha tardado) y los errores, y lo manda todo
 * junto cada ~10 s y al esconder la app. No pinta nada. Ver `lib/medir.ts`.
 */
export function Medidor({ version, entorno }: { version: string; entorno: string }) {
  const ruta = usePathname();
  const primera = useRef(true);
  const ultima = useRef<string | null>(null);
  const inicio = useRef<number | null>(null);

  useEffect(() => {
    configurarMedidor({ version, local: entorno === "local" });
  }, [version, entorno]);

  useEffect(() => {
    const vistos = new Map<string, number>();
    function error(nombre: string, mensaje: string) {
      // Lo que meten los propios navegadores en la página no es nuestro: no se apunta.
      if (esRuidoDelNavegador(mensaje)) return;
      // Ir a otra pantalla con `redirect()` no es un error.
      if (esRedireccionDeNext(mensaje)) return;
      const detalle = limpiarTexto(mensaje || "sin mensaje");
      const veces = (vistos.get(detalle) ?? 0) + 1;
      vistos.set(detalle, veces);
      if (veces <= MISMO_ERROR) anotar({ tipo: "error", nombre, detalle });
    }
    const alError = (e: ErrorEvent) => error("js", e.message);
    const alRechazo = (e: PromiseRejectionEvent) => {
      const razon = e.reason as unknown;
      error("promesa", razon instanceof Error ? razon.message : typeof razon === "string" ? razon : "");
    };
    // El momento en que se toca un enlace de la app: desde ahí se cuenta lo que tarda la pantalla siguiente.
    const alTocar = (e: MouseEvent) => {
      const enlace = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!enlace || enlace.target === "_blank" || enlace.origin !== window.location.origin) return;
      if (enlace.pathname !== window.location.pathname) inicio.current = performance.now();
    };
    const alVolverAtras = () => {
      inicio.current = performance.now();
    };
    // Rendimiento de verdad en el móvil (lo da el propio navegador): cuándo se ve lo principal de la primera pantalla
    // (`lcp`) y el toque que más ha tardado en responder en cada pantalla (`toque`). El nombre lleva la pantalla, para
    // saber cuál va lenta.
    let lcp: number | null = null;
    let lcpApuntado = false;
    let peorToque = 0;
    const pantalla = () => normalizarRuta(window.location.pathname).ruta;
    let pantallaDelToque = pantalla();
    const apuntarRendimiento = () => {
      if (lcp !== null && !lcpApuntado) {
        lcpApuntado = true;
        anotar({ tipo: "rendimiento", nombre: `lcp ${pantalla()}`.slice(0, 120), duracion_ms: Math.round(lcp) });
      }
      if (peorToque > 0) {
        anotar({ tipo: "rendimiento", nombre: `toque ${pantallaDelToque}`.slice(0, 120), duracion_ms: Math.round(peorToque) });
        peorToque = 0;
      }
    };
    const observadores: PerformanceObserver[] = [];
    const observar = (tipo: string, alVer: (e: PerformanceEntry) => void, extra: Record<string, unknown> = {}) => {
      try {
        if (!PerformanceObserver.supportedEntryTypes?.includes(tipo)) return;
        const o = new PerformanceObserver((lista) => lista.getEntries().forEach(alVer));
        o.observe({ type: tipo, buffered: true, ...extra } as PerformanceObserverInit);
        observadores.push(o);
      } catch {
        // Navegadores sin esto: no se mide y ya está.
      }
    };
    observar("largest-contentful-paint", (e) => {
      if (!lcpApuntado) lcp = e.startTime;
    });
    observar(
      "event",
      (e) => {
        const ahora = pantalla();
        if (ahora !== pantallaDelToque) {
          apuntarRendimiento();
          pantallaDelToque = ahora;
        }
        // Solo los toques de verdad (los que el navegador agrupa como interacción), no el paso del ratón.
        if ((e as PerformanceEventTiming & { interactionId?: number }).interactionId) peorToque = Math.max(peorToque, e.duration);
      },
      { durationThreshold: 40 },
    );

    const alEsconder = () => {
      if (document.visibilityState === "hidden") {
        apuntarRendimiento();
        vaciarCola();
      }
    };

    window.addEventListener("error", alError);
    window.addEventListener("unhandledrejection", alRechazo);
    document.addEventListener("click", alTocar, true);
    window.addEventListener("popstate", alVolverAtras);
    document.addEventListener("visibilitychange", alEsconder);
    window.addEventListener("pagehide", vaciarCola);
    const reloj = setInterval(vaciarCola, CADA_CUANTO_MANDO);
    return () => {
      window.removeEventListener("error", alError);
      window.removeEventListener("unhandledrejection", alRechazo);
      document.removeEventListener("click", alTocar, true);
      window.removeEventListener("popstate", alVolverAtras);
      document.removeEventListener("visibilitychange", alEsconder);
      window.removeEventListener("pagehide", vaciarCola);
      clearInterval(reloj);
      observadores.forEach((o) => o.disconnect());
    };
  }, []);

  useEffect(() => {
    // Una pantalla se apunta una vez (en desarrollo React repite los efectos al montar).
    if (ultima.current === ruta) return;
    ultima.current = ruta;
    const { ruta: nombre, club } = normalizarRuta(ruta);

    if (primera.current) {
      primera.current = false;
      // De qué web llega (un foro, una red…): solo en la primera pantalla, que es la que trae el referente.
      const origen = deDondeLlega(window.location.href, document.referrer, window.location.origin);
      if (origen) anotar({ tipo: "accion", nombre: "llegada", detalle: `${origen} → ${nombre}`, club });
      const apuntar = () => {
        anotar({ tipo: "vista", nombre, club, duracion_ms: tiempoDeCarga() });
        setTimeout(vaciarCola, PRIMERA_ENSEGUIDA);
      };
      if (document.readyState === "complete") apuntar();
      else window.addEventListener("load", apuntar, { once: true });
      return;
    }

    // Navegación dentro de la app: desde el toque (o desde ahora, si no lo hubo) hasta que se pinta la pantalla.
    const desde = inicio.current !== null && performance.now() - inicio.current < 30_000 ? inicio.current : performance.now();
    inicio.current = null;
    requestAnimationFrame(() =>
      setTimeout(() => anotar({ tipo: "vista", nombre, club, duracion_ms: Math.round(performance.now() - desde) }), 0),
    );
  }, [ruta]);

  return null;
}
