import type { Punto } from "@/lib/gpx";
import { cn } from "@/lib/utils";

/**
 * El trazado dibujado en pequeño, sin mapa debajo: se ve la forma de la ruta de un vistazo sin cargar un mapa por
 * tarjeta. A propósito no lleva el punto de encuentro marcado.
 */
export function TrazadoRuta({ puntos, className }: { puntos: Punto[]; className?: string }) {
  const ANCHO = 160;
  const ALTO = 100;
  const MARGEN = 8;
  // Los grados de longitud miden menos cuanto más al norte: se corrigen para que la ruta no salga estirada.
  const latMedia = puntos.reduce((s, p) => s + p[0], 0) / puntos.length;
  const k = Math.cos((latMedia * Math.PI) / 180);
  const xs = puntos.map((p) => p[1] * k);
  const ys = puntos.map((p) => -p[0]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const escala = Math.min((ANCHO - 2 * MARGEN) / (maxX - minX || 1), (ALTO - 2 * MARGEN) / (maxY - minY || 1));
  const dx = (ANCHO - (maxX - minX) * escala) / 2;
  const dy = (ALTO - (maxY - minY) * escala) / 2;
  const d = xs.map((x, i) => `${i ? "L" : "M"}${((x - minX) * escala + dx).toFixed(1)} ${((ys[i]! - minY) * escala + dy).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label="Forma de la ruta" className={cn("w-full", className)}>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Por dónde empieza, para leer el sentido. */}
      <circle cx={((xs[0]! - minX) * escala + dx).toFixed(1)} cy={((ys[0]! - minY) * escala + dy).toFixed(1)} r="4" fill="currentColor" />
    </svg>
  );
}
