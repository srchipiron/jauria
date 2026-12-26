"use client";

import { useMemo, useRef, useState } from "react";
import { Check, RotateCcw, Undo2, X } from "lucide-react";
import { LienzoDeRuta } from "@/components/lienzo-de-ruta";
import { ProponerVuelta } from "@/components/proponer-vuelta";
import { Button } from "@/components/ui/button";
import { curvasDe } from "@/lib/curvas";
import { aligerar, kilometros, type Punto } from "@/lib/gpx";
import { useCamino } from "@/lib/usar-camino";
import { MAXIMO_DE_MARCAS } from "@/lib/ruta-por-carretera";

type Props = {
  /** Donde empieza: el punto de encuentro, si ya está (y entonces es la primera marca). */
  desde: Punto | null;
  /** Dónde abrir el mapa si no hay punto (la zona del club). */
  inicio?: { punto: Punto; zoom: number } | null;
  /** `marcas` y `sinAutovias`: con lo que se ha hecho, para poder volver a dibujarla igual (un enlace). */
  alTerminar: (ruta: Punto[], como: { marcas: Punto[]; sinAutovias: boolean; sinRepetir: boolean }) => void;
  /** Una ya empezada (la de un enlace), en vez de solo la salida. */
  empezada?: { marcas: Punto[]; sinAutovias: boolean; sinRepetir?: boolean } | null;
  /** Sin él no sale «Cancelar» (en un asistente, para volver ya está «Atrás»). */
  alCancelar?: () => void;
};

export const mismoSitio = (a: Punto, b: Punto) => a[0] === b[0] && a[1] === b[1];

/**
 * Añadir un sitio: al final o, si la ruta ya vuelve a la salida, en el tramo que menos rodeo dé. Si fuera al final, la
 * vuelta de un enlace de Kurviger no se podría corregir tocando: saldría otra ruta detrás.
 */
export function meterMarca(marcas: Punto[], p: Punto): Punto[] {
  const n = marcas.length;
  if (n < 3 || !mismoSitio(marcas[0]!, marcas[n - 1]!)) return [...marcas, p];
  const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos((p[0] * Math.PI) / 180));
  let mejor = 1;
  let menos = Infinity;
  for (let i = 1; i < n; i++) {
    const rodeo = lejos(marcas[i - 1]!, p) + lejos(p, marcas[i]!) - lejos(marcas[i - 1]!, marcas[i]!);
    if (rodeo < menos) [menos, mejor] = [rodeo, i];
  }
  return [...marcas.slice(0, mejor), p, ...marcas.slice(mejor)];
}

/** Mover una marca; al mover la salida de una vuelta, se mueve también donde acaba. */
export const moverMarca = (marcas: Punto[], i: number, p: Punto) =>
  marcas.map((x, j) => (j === i || (i === 0 && j === marcas.length - 1 && mismoSitio(x, marcas[0]!)) ? p : x));

/**
 * Dibujar la ruta tocando el mapa: cada toque es un sitio por el que pasar y la línea va sola por las carreteras
 * (`lib/ruta-por-carretera.ts`). Las marcas se pueden arrastrar. Si el servidor de rutas no responde, se unen en
 * línea recta y se avisa.
 */
export function DibujarRuta({ desde, inicio, alTerminar, alCancelar, empezada }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const [marcas, setMarcas] = useState<Punto[]>(empezada?.marcas ?? (desde ? [desde] : []));
  const [sinAutovias, setSinAutovias] = useState(empezada?.sinAutovias ?? false);
  const [sinRepetir, setSinRepetir] = useState(empezada?.sinRepetir ?? false);
  const { camino, rectas, ojo, buscando } = useCamino(marcas, sinAutovias, sinRepetir);
  const [encuadre, setEncuadre] = useState<{ puntos: Punto[] } | null>(empezada && empezada.marcas.length > 1 ? { puntos: empezada.marcas } : null);

  const km = camino ? kilometros(camino) : 0;
  const curvas = useMemo(() => (camino && !rectas ? curvasDe(aligerar(camino)) : null), [camino, rectas]);
  const proponer = (nuevas: Punto[], sin: boolean) => {
    setSinAutovias(sin);
    setMarcas(nuevas);
    setEncuadre({ puntos: nuevas });
    caja.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  const lleno = marcas.length >= MAXIMO_DE_MARCAS;

  return (
    <div className="flex min-w-0 flex-col gap-3 border-l-4 border-primary pl-3">
      <ProponerVuelta marcas={marcas} sinAutovias={sinAutovias} alProponer={proponer} />
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" checked={sinAutovias} onChange={(e) => setSinAutovias(e.target.checked)} className="size-6 accent-primary" />
        Sin autovías
      </label>
      <label className="-mt-3 flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" checked={sinRepetir} onChange={(e) => setSinRepetir(e.target.checked)} className="size-6 shrink-0 accent-primary" />
        Volver por otra carretera, si la hay
      </label>
      <p className="text-sm">
        O dibújala tú: toca el mapa por los sitios por donde vais a pasar, en orden. La línea va sola por las carreteras; para que vaya
        por otra, toca un punto en ella o arrastra una marca.
      </p>
      <div ref={caja}>
        <LienzoDeRuta
          etiqueta="Mapa para dibujar la ruta: toca para añadir un paso"
          marcas={marcas}
          linea={camino ?? (marcas.length > 1 ? marcas : null)}
          rectas={rectas}
          buscando={buscando}
          alTocar={(p) => setMarcas((v) => (v.length < MAXIMO_DE_MARCAS ? [...v, p] : v))}
          alMoverMarca={(i, p) => setMarcas((v) => moverMarca(v, i, p))}
          inicio={desde ? { punto: desde, zoom: 12 } : inicio}
          encuadre={encuadre}
          className="h-[28rem] lg:h-[32rem]"
        />
      </div>
      <p data-testid="estado-dibujo" aria-live="polite" className="text-sm text-muted-foreground">
        {marcas.length === 0
          ? "Toca donde empieza la ruta."
          : marcas.length === 1
            ? "Ahora toca el siguiente sitio por el que pasáis."
            : buscando
              ? "Buscando el camino por carretera…"
              : rectas
                ? "Ahora mismo no podemos seguir las carreteras: va en línea recta. Puedes seguir o probar en un rato."
                : `${marcas.length} pasos · unos ${km.toLocaleString("es-ES")} km${curvas ? ` · ${curvas.nombre}` : ""}${lleno ? " · no caben más pasos" : ""}${ojo ? `. ${ojo}` : ""}`}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-11 gap-1 px-1 text-sm [&_svg]:size-4" disabled={!marcas.length} onClick={() => setMarcas((v) => v.slice(0, -1))}>
          <Undo2 />
          Quitar el último
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 gap-1 px-1 text-sm [&_svg]:size-4"
          disabled={marcas.length < 2}
          onClick={() => setMarcas((v) => (v.length > 1 ? [...v, v[0]!] : v))}
        >
          <RotateCcw />
          Volver a la salida
        </Button>
        {alCancelar ? (
          <Button type="button" variant="ghost" className="h-11" onClick={alCancelar}>
            <X />
            Cancelar
          </Button>
        ) : null}
        <Button type="button" className={alCancelar ? "h-11" : "col-span-2 h-11"} disabled={!camino || buscando} onClick={() => camino && alTerminar(aligerar(camino), { marcas, sinAutovias, sinRepetir })}>
          <Check />
          Usar esta ruta
        </Button>
      </div>
    </div>
  );
}
