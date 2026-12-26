"use client";

import { useRef, useState } from "react";
import { Undo2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Punto } from "@/lib/gpx";
import { caminoPorCarretera } from "@/lib/ruta-por-carretera";
import { GRADOS, KM_MAXIMOS, KM_MINIMOS, RUMBOS, proponerVuelta, type Pueblo, type Rumbo } from "@/lib/ruta-circular";
import { cn } from "@/lib/utils";

const lista = (nombres: string[]) => (nombres.length < 2 ? nombres.join("") : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`);

/**
 * «¿No sabéis por dónde?»: con los km y hacia dónde, propone una vuelta que sale y acaba en la primera marca. Lo que sale
 * son marcas normales del dibujo, para retocarlas. `antes` son las que había, por si se quieren de vuelta.
 */
export function ProponerVuelta({
  marcas,
  sinAutovias,
  alProponer,
  alEmpezar,
  alAcabar,
}: {
  marcas: Punto[];
  sinAutovias: boolean;
  /** `false`: mientras se buscaba ha cambiado la ruta, y esta ya no se pone. */
  alProponer: (marcas: Punto[], sinAutovias: boolean) => boolean | void;
  alEmpezar?: () => void;
  alAcabar?: () => void;
}) {
  const [km, setKm] = useState(120);
  const [rumbo, setRumbo] = useState<Rumbo | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [antes, setAntes] = useState<{ marcas: Punto[]; sinAutovias: boolean } | null>(null);
  const [propuesta, setPropuesta] = useState<Punto[] | null>(null);
  const vistas = useRef<string[]>([]);
  const salida = marcas[0];
  // Si ya la han retocado o borrado, el aviso de por dónde pasa no vale.
  const sigue = propuesta === marcas;

  const proponer = async () => {
    if (!salida || buscando) return;
    setBuscando(true);
    alEmpezar?.();
    setAviso(null);
    try {
      const radio = Math.round(km / 2.2);
      const r = await fetch(`/api/pueblos-cerca?lat=${salida[0].toFixed(1)}&lon=${salida[1].toFixed(1)}&radio=${radio + 10}`);
      const pueblos = r.ok ? ((await r.json()) as Pueblo[]) : [];
      // Sin rumbo elegido, uno al azar; y si por ahí no sale, se prueba por el lado contrario.
      const suerte = Math.random() * 360;
      const rumbos = rumbo ? [GRADOS[rumbo]] : [suerte, suerte + 180];
      let sinServidor = false;
      // Una vuelta para disfrutar va sin autovías. Si ese servidor no contesta, con el de siempre.
      let sin = true;
      const camino = async (m: Punto[]) => {
        let c = await caminoPorCarretera(m, undefined, sin);
        if (!c && sin) {
          sin = false;
          c = await caminoPorCarretera(m);
        }
        sinServidor = !c;
        return c;
      };
      for (const grados of rumbos) {
        const v = await proponerVuelta({ salida, km, grados, pueblos, vistas: vistas.current }, camino);
        if (!v) continue;
        vistas.current.push(v.clave);
        if (alProponer(v.marcas, sin) === false) {
          setAviso("Has cambiado algo mientras buscábamos. Si la quieres, pídela otra vez.");
          return;
        }
        // Lo que había dibujado a mano, para poder volver; otra propuesta encima no lo pisa.
        if (!sigue) setAntes({ marcas, sinAutovias });
        setPropuesta(v.marcas);
        setAviso(`Por ${lista(v.por)}. Si algo no te cuadra, arrastra sus marcas.`);
        return;
      }
      setAviso(
        sinServidor
          ? "Ahora mismo no podemos buscar rutas. Prueba en un rato o dibújala tú."
          : vistas.current.length
            ? "No nos sale otra distinta por ahí. Cambia los km o el rumbo."
            : `No nos sale una vuelta buena de ${km} km${rumbo ? ` hacia el ${rumbo}` : ""}. Cambia los km o el rumbo.`,
      );
    } catch {
      setAviso("No hay conexión. Prueba en un rato.");
    } finally {
      setBuscando(false);
      alAcabar?.();
    }
  };

  const cambiar = () => {
    vistas.current = [];
    setAviso((a) => (sigue ? a : null));
  };

  return (
    <fieldset className="flex min-w-0 flex-col gap-3" disabled={buscando}>
      <legend className="mb-1 font-bold">¿No sabéis por dónde? Te propongo una vuelta</legend>
      <label className="flex flex-col gap-1">
        <span className="flex justify-between text-sm">
          Cuánto <strong className="tabular-nums">unos {km} km</strong>
        </span>
        <input
          type="range"
          min={KM_MINIMOS}
          max={KM_MAXIMOS}
          step={10}
          value={km}
          onChange={(e) => (setKm(Number(e.target.value)), cambiar())}
          aria-label="Kilómetros de la vuelta"
          className="h-11 w-full accent-primary"
        />
      </label>
      <div role="group" aria-label="Hacia dónde" className="grid grid-cols-4 gap-2">
        {([null, ...RUMBOS] as const).map((r) => (
          <button
            key={r ?? "donde-sea"}
            type="button"
            aria-pressed={rumbo === r}
            onClick={() => (setRumbo(r), cambiar())}
            className={cn(
              "h-11 rounded-lg border font-semibold first-letter:uppercase",
              r === null && "col-span-4",
              rumbo === r ? "border-primary bg-primary/15 text-primary" : "border-tono/15 text-muted-foreground hover:bg-muted",
            )}
          >
            {r ?? "Hacia donde sea"}
          </button>
        ))}
      </div>
      <Button type="button" variant="outline" className="h-12" disabled={!salida || buscando} onClick={proponer}>
        <Wand2 />
        {buscando ? "Buscando carreteras…" : sigue ? "Proponme otra" : "Proponme una vuelta"}
      </Button>
      <p aria-live="polite" data-testid="vuelta-propuesta" className="text-sm empty:hidden">
        {!salida ? "Toca antes en el mapa el sitio de donde salís." : buscando ? "Tarda unos segundos: prueba varias y se queda con la mejor." : propuesta && !sigue ? null : aviso}
      </p>
      {sigue && antes && antes.marcas.length > 1 && !buscando ? (
        <Button type="button" variant="ghost" className="h-11 self-start" onClick={() => (alProponer(antes.marcas, antes.sinAutovias), setPropuesta(null), setAntes(null), setAviso(null))}>
          <Undo2 />
          Volver a la que tenía dibujada
        </Button>
      ) : null}
    </fieldset>
  );
}
