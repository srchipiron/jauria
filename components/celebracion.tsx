"use client";

import { useEffect, useState } from "react";

/**
 * Pequeñas celebraciones: una insignia nueva, un reto cumplido, «Estoy aquí»… Un momento corto (se va solo en unos
 * segundos o con un toque), con confeti del color del club. Sin sonido y sin repetir: lo mismo no se celebra dos veces.
 *
 * Cualquier pantalla lo pide con `festejar({...})`; lo enseña `<Festejos />`, que va en el marco del club (así sigue
 * vivo aunque la pantalla se recargue justo después).
 */

export type Festejo = { emoji: string; titulo: string; texto?: string };

const EVENTO = "jauria:festejo";

export function festejar(f: Festejo) {
  window.dispatchEvent(new CustomEvent<Festejo>(EVENTO, { detail: f }));
}

const PIEZAS = Array.from({ length: 28 }, (_, i) => i);

export function Festejos() {
  const [cola, setCola] = useState<Festejo[]>([]);
  useEffect(() => {
    const llega = (e: Event) => setCola((c) => [...c, (e as CustomEvent<Festejo>).detail]);
    window.addEventListener(EVENTO, llega);
    return () => window.removeEventListener(EVENTO, llega);
  }, []);
  const actual = cola[0];
  useEffect(() => {
    if (!actual) return;
    try {
      navigator.vibrate?.(40);
    } catch {
      // Sin vibración: no pasa nada.
    }
    const t = window.setTimeout(() => setCola((c) => c.slice(1)), 3800);
    return () => window.clearTimeout(t);
  }, [actual]);
  if (!actual) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      // No tapa la pantalla: se puede seguir tocando lo de debajo; tocar la tarjeta la cierra.
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-6"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {PIEZAS.map((i) => (
          <span
            key={i}
            className="festejo-pieza"
            style={{
              left: `${(i * 37) % 100}%`,
              animationDelay: `${(i % 7) * 70}ms`,
              animationDuration: `${1400 + ((i * 53) % 900)}ms`,
              background: i % 3 === 0 ? "var(--primary)" : i % 3 === 1 ? "#facc15" : "#ffffff",
              transform: `rotate(${(i * 47) % 360}deg)`,
            }}
          />
        ))}
      </div>
      <div
        key={`${actual.titulo}-${actual.texto ?? ""}-${cola.length}`}
        onClick={() => setCola((c) => c.slice(1))}
        className="festejo-entra pointer-events-auto relative flex max-w-xs flex-col items-center rounded-3xl border border-primary/50 bg-card/95 px-8 py-7 text-center shadow-2xl backdrop-blur">
        <span className="text-7xl leading-none" aria-hidden="true">{actual.emoji}</span>
        <p className="titular mt-3 text-3xl text-primary">{actual.titulo}</p>
        {actual.texto ? <p className="mt-2 text-lg text-foreground/90">{actual.texto}</p> : null}
      </div>
    </div>
  );
}

/**
 * Celebra los logros nuevos desde la última vez que se miraron en este móvil (insignias, retos del mes…). La primera
 * vez solo los apunta: no se celebra de golpe lo que ya se tenía.
 */
export function CelebrarLogros({ clave, logros }: { clave: string; logros: (Festejo & { id: string })[] }) {
  const ids = logros.map((l) => l.id).join("|");
  useEffect(() => {
    const k = `jauria:logros:${clave}`;
    let antes: string[] | null = null;
    try {
      antes = JSON.parse(localStorage.getItem(k) ?? "null");
    } catch {
      antes = null;
    }
    try {
      localStorage.setItem(k, JSON.stringify(logros.map((l) => l.id)));
    } catch {
      return; // Sin almacenamiento no se sabe qué es nuevo: mejor no celebrar nada.
    }
    if (!Array.isArray(antes)) return;
    const vistos = new Set(antes);
    for (const l of logros) if (!vistos.has(l.id)) festejar(l);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, ids]);
  return null;
}
