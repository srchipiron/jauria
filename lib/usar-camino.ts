"use client";

import { useEffect, useState } from "react";
import type { Punto } from "@/lib/gpx";
import { caminoPorCarretera } from "@/lib/ruta-por-carretera";

/**
 * El camino por carretera entre las marcas, al día según se tocan. Si el servidor de rutas no responde, van en línea
 * recta (`rectas`) y se avisa. `ojo`: lo que hay que decir cuando no se ha podido ir como se pidió.
 */
export function useCamino(marcas: Punto[], sinAutovias: boolean, sinRepetir: boolean) {
  const [camino, setCamino] = useState<{ de: Punto[]; puntos: Punto[]; rectas: boolean; ojo: string } | null>(null);
  const [buscando, setBuscando] = useState(false);

  // Cada cambio pide el camino (esperando un poco por si se siguen tocando).
  useEffect(() => {
    if (marcas.length < 2) {
      setCamino(null);
      setBuscando(false);
      return;
    }
    const corte = new AbortController();
    setBuscando(true);
    const reloj = setTimeout(async () => {
      let r = await caminoPorCarretera(marcas, corte.signal, sinAutovias, sinRepetir);
      const falla = (sinAutovias || sinRepetir) && !r;
      if (falla && !corte.signal.aborted) r = await caminoPorCarretera(marcas, corte.signal);
      if (corte.signal.aborted) return;
      const ojo =
        falla && r ? (sinAutovias ? "Ahora mismo no podemos evitar las autovías." : "Ahora mismo no podemos buscar otra vuelta.") : r?.autovias ? "Pisa algún trozo de autovía." : "";
      setCamino({ de: marcas, puntos: r?.puntos ?? marcas, rectas: !r, ojo });
      setBuscando(false);
    }, 600);
    return () => {
      clearTimeout(reloj);
      corte.abort();
    };
  }, [marcas, sinAutovias, sinRepetir]);

  return {
    camino: marcas.length < 2 ? null : (camino?.puntos ?? null),
    rectas: camino?.rectas ?? false,
    ojo: camino?.ojo ?? "",
    // Recién cambiadas las marcas, el camino que hay es el de antes.
    buscando: marcas.length > 1 && (buscando || camino?.de !== marcas),
  };
}
