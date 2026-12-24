"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LayerGroup, Map as MapaLeaflet } from "leaflet";
import { Check, RotateCcw, Undo2, X } from "lucide-react";
import { ProponerVuelta } from "@/components/proponer-vuelta";
import { Button } from "@/components/ui/button";
import { curvasDe } from "@/lib/curvas";
import { aligerar, kilometros, type Punto } from "@/lib/gpx";
import { crearMapa, prepararMapa } from "@/lib/mapa-base";
import { cargarLeaflet } from "@/lib/leaflet";
import { ATRIBUCION_RUTAS, MAXIMO_DE_MARCAS, caminoPorCarretera } from "@/lib/ruta-por-carretera";

type Props = {
  /** Donde empieza: el punto de encuentro, si ya está (y entonces es la primera marca). */
  desde: Punto | null;
  /** Dónde abrir el mapa si no hay punto (la zona del club). */
  inicio?: { punto: Punto; zoom: number } | null;
  /** `marcas` y `sinAutovias`: con lo que se ha hecho, para poder volver a dibujarla igual (un enlace). */
  alTerminar: (ruta: Punto[], como: { marcas: Punto[]; sinAutovias: boolean }) => void;
  /** Una ya empezada (la de un enlace), en vez de solo la salida. */
  empezada?: { marcas: Punto[]; sinAutovias: boolean } | null;
  /** Sin él no sale «Cancelar» (en un asistente, para volver ya está «Atrás»). */
  alCancelar?: () => void;
};

const redondo = (p: Punto): Punto => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5];

/**
 * Dibujar la ruta tocando el mapa: cada toque es un sitio por el que pasar y la línea va sola por las carreteras
 * (`lib/ruta-por-carretera.ts`). Las marcas se pueden arrastrar. Si el servidor de rutas no responde, se unen en
 * línea recta y se avisa.
 */
export function DibujarRuta({ desde, inicio, alTerminar, alCancelar, empezada }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLeaflet | null>(null);
  const capa = useRef<LayerGroup | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const [marcas, setMarcas] = useState<Punto[]>(empezada?.marcas ?? (desde ? [desde] : []));
  const [camino, setCamino] = useState<Punto[] | null>(null);
  const [rectas, setRectas] = useState(false);
  const [sinAutovias, setSinAutovias] = useState(empezada?.sinAutovias ?? false);
  /** Lo que hay que decir de las autovías cuando se pidió ir sin ellas y no ha salido del todo. */
  const [ojo, setOjo] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [listo, setListo] = useState(false);
  const marcasAhora = useRef(marcas);
  marcasAhora.current = marcas;

  useEffect(() => {
    let vivo = true;
    prepararMapa();
    void cargarLeaflet(() => vivo).then((L) => {
      if (!L || !vivo || !caja.current || mapa.current) return;
      const centro = desde ?? inicio?.punto ?? ([40.2, -3.7] as Punto);
      const m = crearMapa(L, caja.current, { centro, zoom: desde ? 12 : (inicio?.zoom ?? 6) });
      m.attributionControl.addAttribution(ATRIBUCION_RUTAS);
      m.on("click", (e) => {
        if (marcasAhora.current.length >= MAXIMO_DE_MARCAS) return;
        setMarcas((v) => [...v, redondo([e.latlng.lat, e.latlng.lng])]);
      });
      capa.current = L.layerGroup().addTo(m);
      if (empezada && empezada.marcas.length > 1) m.fitBounds(L.latLngBounds(empezada.marcas), { padding: [40, 40] });
      leaflet.current = L;
      mapa.current = m;
      setListo(true);
    });
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cada cambio en las marcas pide el camino (esperando un poco por si se siguen tocando).
  useEffect(() => {
    if (marcas.length < 2) {
      setCamino(null);
      setRectas(false);
      setBuscando(false);
      return;
    }
    const corte = new AbortController();
    setBuscando(true);
    const reloj = setTimeout(async () => {
      let r = await caminoPorCarretera(marcas, corte.signal, sinAutovias);
      const falla = sinAutovias && !r;
      if (falla && !corte.signal.aborted) r = await caminoPorCarretera(marcas, corte.signal);
      if (corte.signal.aborted) return;
      setOjo(falla && r ? "Ahora mismo no podemos evitar las autovías." : r?.autovias ? "Pisa algún trozo de autovía." : "");
      setBuscando(false);
      setRectas(!r);
      setCamino(r ? r.puntos : marcas);
    }, 600);
    return () => {
      clearTimeout(reloj);
      corte.abort();
    };
  }, [marcas, sinAutovias]);

  // Pinta la línea y las marcas.
  useEffect(() => {
    const L = leaflet.current;
    const c = capa.current;
    if (!L || !c || !caja.current) return;
    c.clearLayers();
    const color = getComputedStyle(caja.current).getPropertyValue("--primary").trim() || "#f97316";
    const linea = camino ?? (marcas.length > 1 ? marcas : null);
    if (linea) {
      L.polyline(linea, { color: "#0c0a09", weight: 9, opacity: 0.6, lineCap: "round", lineJoin: "round", interactive: false }).addTo(c);
      L.polyline(linea, { color, weight: 5, opacity: buscando ? 0.55 : 1, dashArray: rectas ? "8 10" : undefined, lineCap: "round", lineJoin: "round", interactive: false }).addTo(c);
    }
    marcas.forEach((p, i) => {
      const texto = i === 0 ? "S" : String(i + 1);
      const marcador = L.marker(p, {
        draggable: true,
        keyboard: false,
        // En una vuelta, la última marca cae en la salida: que se vea la «S».
        zIndexOffset: i === 0 ? 500 : 0,
        title: i === 0 ? "Salida (arrástrala para moverla)" : `Paso ${i + 1} (arrástralo para moverlo)`,
        icon: L.divIcon({
          className: "",
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          html: `<span class="mapa-extremo ${i === 0 ? "mapa-salida" : "mapa-paso"}">${texto}</span>`,
        }),
      }).addTo(c);
      marcador.on("dragend", () => {
        const q = marcador.getLatLng();
        const aqui = redondo([q.lat, q.lng]);
        // Al mover la salida de una vuelta, se mueve también donde acaba.
        setMarcas((v) => v.map((x, j) => (j === i || (i === 0 && j === v.length - 1 && x[0] === v[0]![0] && x[1] === v[0]![1]) ? aqui : x)));
      });
    });
  }, [marcas, camino, rectas, buscando, listo]);

  const km = camino ? kilometros(camino) : 0;
  const curvas = useMemo(() => (camino && !rectas ? curvasDe(aligerar(camino)) : null), [camino, rectas]);
  const proponer = (nuevas: Punto[], sin: boolean) => {
    setSinAutovias(sin);
    setMarcas(nuevas);
    if (leaflet.current) mapa.current?.fitBounds(leaflet.current.latLngBounds(nuevas), { padding: [40, 40] });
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
      <p className="text-sm">
        O dibújala tú: toca el mapa por los sitios por donde vais a pasar, en orden. La línea va sola por las carreteras; para que vaya
        por otra, toca un punto en ella o arrastra una marca.
      </p>
      <div ref={caja} role="application" aria-label="Mapa para dibujar la ruta: toca para añadir un paso" className="mapa-jauria isolate z-0 h-[28rem] w-full cursor-crosshair overflow-hidden rounded-xl border bg-muted lg:h-[32rem]" />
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
        <Button type="button" className={alCancelar ? "h-11" : "col-span-2 h-11"} disabled={!camino || buscando} onClick={() => camino && alTerminar(aligerar(camino), { marcas, sinAutovias })}>
          <Check />
          Usar esta ruta
        </Button>
      </div>
    </div>
  );
}
