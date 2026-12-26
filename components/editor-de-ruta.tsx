"use client";

import { useState, type ReactNode } from "react";
import { EditarParadas } from "@/components/editar-paradas";
import { MapaDeLaSalida, type PropsDelMapa } from "@/components/mapa-de-la-salida";
import type { ParadaDeSiempre } from "@/lib/inicio-mapa";
import type { Parada } from "@/lib/tiempo-ruta";

type Props = PropsDelMapa & {
  /** Lo que va entre el mapa y las paradas (al crear, un botón para acabar ya). */
  trasElMapa?: ReactNode;
  /** Las paradas, aquí para que sepan los km de la ruta en cuanto se pone. `deSiempre`: los sitios donde el club ya ha
   *  parado, para elegirlos con un toque. */
  paradas: { inicial: Parada[]; salidaIso: string | null; vuelta: string | null; deSiempre?: ParadaDeSiempre[] };
};

/** Bloque del formulario de una salida (al crearla y al editarla): el mapa, con el punto y la ruta, y las paradas. */
export function EditorDeRuta({ trasElMapa, paradas, ...mapa }: Props) {
  const [km, setKm] = useState<number | null>(null);
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <MapaDeLaSalida {...mapa} alCambiarRuta={(r) => setKm(r?.km ?? null)} />
      {trasElMapa}
      <EditarParadas inicial={paradas.inicial} salidaIso={paradas.salidaIso} km={km} vuelta={paradas.vuelta} deSiempre={paradas.deSiempre ?? []} />
    </div>
  );
}
