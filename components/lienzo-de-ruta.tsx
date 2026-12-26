"use client";

import { useEffect, useRef, useState } from "react";
import type { LayerGroup, Map as MapaLeaflet } from "leaflet";
import type { Punto } from "@/lib/gpx";
import { crearMapa, prepararMapa } from "@/lib/mapa-base";
import { cargarLeaflet } from "@/lib/leaflet";
import { ATRIBUCION_RUTAS } from "@/lib/ruta-por-carretera";
import { cn } from "@/lib/utils";

/** Con un solo punto, `zoom` dice de cerca o de lejos (de cerca, si no). */
export type Encuadre = { puntos: Punto[]; zoom?: number };

type Props = {
  etiqueta: string;
  /** El punto de encuentro (el banderín). */
  punto?: Punto | null;
  /** La línea que se pinta. */
  linea: Punto[] | null;
  /** Los sitios por los que se ha pedido pasar, numerados; el primero es la salida. */
  marcas: Punto[];
  /** La línea va recta porque no se ha podido seguir la carretera. */
  rectas?: boolean;
  /** Se está buscando otra: la de ahora, más floja. */
  buscando?: boolean;
  alTocar: (p: Punto) => void;
  alMoverMarca?: (i: number, p: Punto) => void;
  /** Sin él, el banderín no se arrastra. */
  alMoverPunto?: (p: Punto) => void;
  inicio?: { punto: Punto; zoom: number } | null;
  /** Lo que hay que enseñar entero; se aplica cada vez que cambia (por identidad). */
  encuadre?: Encuadre | null;
  className?: string;
};

export const redondo = (p: Punto): Punto => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5];
const igual = (a: Punto | null | undefined, b: Punto | null | undefined) => !!a && !!b && a[0] === b[0] && a[1] === b[1];

/** El mapa donde se pone el punto y se hace la ruta: solo pinta y dice dónde se toca o qué se arrastra. */
export function LienzoDeRuta({ etiqueta, punto, linea, marcas, rectas, buscando, alTocar, alMoverMarca, alMoverPunto, inicio, encuadre, className }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLeaflet | null>(null);
  const capa = useRef<LayerGroup | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const [listo, setListo] = useState(false);
  const ahora = useRef({ alTocar, alMoverMarca, alMoverPunto });
  ahora.current = { alTocar, alMoverMarca, alMoverPunto };

  useEffect(() => {
    let vivo = true;
    prepararMapa();
    void cargarLeaflet(() => vivo).then((L) => {
      if (!L || !vivo || !caja.current || mapa.current) return;
      const m = crearMapa(L, caja.current, { centro: inicio?.punto ?? [40.2, -3.7], zoom: inicio?.zoom ?? 6 });
      m.attributionControl.addAttribution(ATRIBUCION_RUTAS);
      m.on("click", (e) => ahora.current.alTocar(redondo([e.latlng.lat, e.latlng.lng])));
      capa.current = L.layerGroup().addTo(m);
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

  const moverPunto = Boolean(alMoverPunto);
  const moverMarcas = Boolean(alMoverMarca);
  useEffect(() => {
    const L = leaflet.current;
    const c = capa.current;
    if (!L || !c || !caja.current) return;
    c.clearLayers();
    const color = getComputedStyle(caja.current).getPropertyValue("--primary").trim() || "#f97316";
    if (linea && linea.length > 1) {
      L.polyline(linea, { color: "#0c0a09", weight: 9, opacity: 0.6, lineCap: "round", lineJoin: "round", interactive: false }).addTo(c);
      L.polyline(linea, { color, weight: 5, opacity: buscando ? 0.55 : 1, dashArray: rectas ? "8 10" : undefined, lineCap: "round", lineJoin: "round", interactive: false }).addTo(c);
      // Una ruta de un fichero no trae marcas: se señala dónde acaba.
      if (!marcas.length) {
        L.marker(linea[linea.length - 1]!, {
          icon: L.divIcon({ className: "", iconSize: [28, 28], iconAnchor: [14, 14], html: `<span class="mapa-extremo mapa-llegada" aria-hidden="true"></span>` }),
          keyboard: false,
          interactive: false,
        }).addTo(c);
      }
    }
    marcas.forEach((p, i) => {
      const marcador = L.marker(p, {
        draggable: moverMarcas,
        interactive: moverMarcas,
        keyboard: false,
        // En una vuelta, la última marca cae en la salida: que se vea la «S».
        zIndexOffset: i === 0 ? 500 : 0,
        title: i === 0 ? "Salida (arrástrala para moverla)" : `Paso ${i + 1} (arrástralo para moverlo)`,
        icon: L.divIcon({
          className: "",
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          html: `<span class="mapa-extremo ${i === 0 ? "mapa-salida" : "mapa-paso"}">${i === 0 ? "S" : i + 1}</span>`,
        }),
      }).addTo(c);
      marcador.on("dragend", () => {
        const q = marcador.getLatLng();
        ahora.current.alMoverMarca?.(i, redondo([q.lat, q.lng]));
      });
    });
    // Haciendo la ruta, la «S» ya dice dónde quedáis: el banderín encima la taparía.
    if (punto && !(moverMarcas && igual(punto, marcas[0]))) {
      const banderin = L.marker(punto, {
        draggable: moverPunto,
        interactive: moverPunto,
        keyboard: false,
        zIndexOffset: 700,
        title: moverPunto ? "Punto de encuentro (arrástralo para moverlo)" : "Punto de encuentro",
        icon: L.divIcon({
          className: "",
          iconSize: [40, 50],
          iconAnchor: [20, 48],
          html: `<svg viewBox="0 0 40 50" width="40" height="50" aria-hidden="true" class="mapa-sombra"><path d="M20 48C20 48 37 30 37 18A17 17 0 0 0 3 18C3 30 20 48 20 48Z" fill="${color}" stroke="#0c0a09" stroke-width="2.5"/><path d="M14 11v15M14 11h12l-3 4 3 4H14" fill="#0c0a09" stroke="#0c0a09" stroke-width="2" stroke-linejoin="round"/></svg>`,
        }),
      }).addTo(c);
      banderin.on("dragend", () => {
        const q = banderin.getLatLng();
        ahora.current.alMoverPunto?.(redondo([q.lat, q.lng]));
      });
    }
  }, [punto, linea, marcas, rectas, buscando, moverPunto, moverMarcas, listo]);

  useEffect(() => {
    const L = leaflet.current;
    const m = mapa.current;
    if (!L || !m || !encuadre?.puntos.length) return;
    if (encuadre.puntos.length === 1) m.setView(encuadre.puntos[0]!, encuadre.zoom ?? 14);
    // A la derecha van los botones del mapa; arriba, el banderín.
    else m.fitBounds(L.latLngBounds(encuadre.puntos), { paddingTopLeft: [28, 56], paddingBottomRight: [72, 32], maxZoom: 15 });
  }, [encuadre, listo]);

  return <div ref={caja} role="application" aria-label={etiqueta} className={cn("mapa-jauria isolate z-0 w-full cursor-crosshair overflow-hidden rounded-xl border bg-muted", className)} />;
}
