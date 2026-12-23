"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { refrescarConRed } from "@/lib/refrescar";
import { vibrar } from "@/lib/vibrar";

const UMBRAL = 72;

/**
 * Tirar hacia abajo desde arriba del todo para ver lo último (nueva cara, 5/12/2026). Solo con la app instalada: en el
 * navegador ya lo hace el propio móvil (y recarga entera); instalada, el iPhone no lo hace y parecía que no había nada
 * nuevo. Refresca los datos de la pantalla sin recargarla.
 */
export function TirarParaRefrescar() {
  const router = useRouter();
  const [tiron, setTiron] = useState(0);
  const [cargando, setCargando] = useState(false);
  const inicio = useRef<number | null>(null);

  useEffect(() => {
    if (!window.matchMedia?.("(display-mode: standalone)").matches) return;
    const empieza = (e: TouchEvent) => {
      // Solo arriba del todo y fuera de cajas que se desplazan por dentro (el chat, un mapa).
      const dentro = (e.target as Element | null)?.closest?.("[data-sin-tiron], .leaflet-container, [role=dialog]");
      inicio.current = window.scrollY <= 0 && !dentro ? e.touches[0]!.clientY : null;
    };
    const mueve = (e: TouchEvent) => {
      if (inicio.current === null) return;
      const d = e.touches[0]!.clientY - inicio.current;
      setTiron(d > 0 ? Math.min(d * 0.5, UMBRAL * 1.4) : 0);
    };
    const suelta = () => {
      if (inicio.current === null) return;
      inicio.current = null;
      setTiron((t) => {
        if (t >= UMBRAL) {
          vibrar();
          setCargando(true);
          void refrescarConRed(router);
          setTimeout(() => setCargando(false), 900);
        }
        return 0;
      });
    };
    window.addEventListener("touchstart", empieza, { passive: true });
    window.addEventListener("touchmove", mueve, { passive: true });
    window.addEventListener("touchend", suelta);
    window.addEventListener("touchcancel", suelta);
    return () => {
      window.removeEventListener("touchstart", empieza);
      window.removeEventListener("touchmove", mueve);
      window.removeEventListener("touchend", suelta);
      window.removeEventListener("touchcancel", suelta);
    };
  }, [router]);

  if (!tiron && !cargando) return null;
  const listo = tiron >= UMBRAL || cargando;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-20 z-30 flex justify-center lg:top-6" style={{ transform: `translateY(${cargando ? 8 : tiron / 3}px)` }}>
      <span className="flex size-10 items-center justify-center rounded-full border border-tono/10 bg-card text-primary shadow-md">
        <RefreshCw className={cargando ? "size-5 animate-spin" : "size-5"} style={cargando ? undefined : { transform: `rotate(${tiron * 3}deg)`, opacity: listo ? 1 : 0.6 }} />
      </span>
    </div>
  );
}
