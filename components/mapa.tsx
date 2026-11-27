"use client";

import { useEffect, useRef } from "react";
import type { LayerGroup, Map as MapaLeaflet } from "leaflet";
import type { Punto } from "@/lib/gpx";
import { cn } from "@/lib/utils";

type Props = {
  /** Punto de encuentro. */
  punto?: Punto | null;
  /** Trazado de la ruta. */
  ruta?: Punto[] | null;
  /** Si se da, al tocar el mapa se elige ese punto. */
  alElegir?: (punto: Punto) => void;
  /** Gente que comparte por dónde va (ubicación en directo). */
  personas?: PersonaEnElMapa[];
  /** Al tocar a alguien en el mapa (su id). */
  alTocarPersona?: (id: string) => void;
  /** Encuadre pedido desde fuera («centrar en mí», «ver a todos»): se aplica cada vez que cambia `ts`. */
  vista?: { puntos: Punto[]; ts: number } | null;
  /** Dónde empezar si todavía no hay punto ni ruta (la zona del club), con su zoom. Sin él, la península. */
  inicio?: { punto: Punto; zoom: number } | null;
  className?: string;
};

export type PersonaEnElMapa = {
  id?: string;
  nombre: string;
  lat: number;
  lon: number;
  yo?: boolean;
  /** Su foto pequeña; sin ella, su inicial. */
  foto?: string | null;
  /** Lleva un rato sin dar señal: se pinta en gris. */
  apagado?: boolean;
  /** La que se ha tocado: más grande. */
  elegido?: boolean;
};

/** Escapa un texto para meterlo en el HTML de un marcador (los nombres los escribe cada socio). */
const sinHtml = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Vista de partida cuando todavía no hay nada que enseñar: la península.
const CENTRO: Punto = [40.2, -3.7];

/** Mapa (OpenStreetMap) con el punto de encuentro y la ruta. */
export function Mapa({ punto, ruta, alElegir, personas, alTocarPersona, vista, inicio, className }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLeaflet | null>(null);
  const capa = useRef<LayerGroup | null>(null);
  const elegir = useRef(alElegir);
  elegir.current = alElegir;
  const tocar = useRef(alTocarPersona);
  tocar.current = alTocarPersona;
  // Lo último que se ajustó a la vista: para no mover el mapa cuando solo cambia el punto al tocarlo.
  const encuadre = useRef("");

  // Monta el mapa una vez. Leaflet se carga aquí porque necesita el navegador.
  useEffect(() => {
    let vivo = true;
    void import("leaflet").then((L) => {
      if (!vivo || !caja.current || mapa.current) return;
      const m = L.map(caja.current, { zoomControl: true, attributionControl: true }).setView(inicio?.punto ?? CENTRO, inicio?.zoom ?? 6);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      m.on("click", (e) => elegir.current?.([Math.round(e.latlng.lat * 1e5) / 1e5, Math.round(e.latlng.lng * 1e5) / 1e5]));
      capa.current = L.layerGroup().addTo(m);
      mapa.current = m;
      pintar(L);
    });
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
      capa.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pintar(L: typeof import("leaflet")) {
    const m = mapa.current;
    const c = capa.current;
    if (!m || !c || !caja.current) return;
    c.clearLayers();
    const color = getComputedStyle(caja.current).getPropertyValue("--primary").trim() || "#f97316";

    if (ruta?.length) {
      L.polyline(ruta, { color: "#0c0a09", weight: 8, opacity: 0.55 }).addTo(c);
      L.polyline(ruta, { color, weight: 5 }).addTo(c);
      const fin = ruta[ruta.length - 1]!;
      L.circleMarker(fin, { radius: 6, color: "#0c0a09", weight: 2, fillColor: "#fafaf9", fillOpacity: 1 }).addTo(c).bindTooltip("Fin de la ruta");
    }
    if (punto) {
      const chincheta = L.divIcon({
        className: "",
        iconSize: [36, 44],
        iconAnchor: [18, 42],
        html: `<svg viewBox="0 0 36 44" width="36" height="44" aria-hidden="true"><path d="M18 43C18 43 33 27 33 16A15 15 0 0 0 3 16C3 27 18 43 18 43Z" fill="${color}" stroke="#0c0a09" stroke-width="2.5"/><circle cx="18" cy="16" r="5.5" fill="#0c0a09"/></svg>`,
      });
      L.marker(punto, { icon: chincheta, keyboard: false }).addTo(c).bindTooltip("Punto de encuentro");
    }

    for (const persona of personas ?? []) {
      // Su cara (o su inicial) en un círculo con el color del club; tú, con borde blanco; sin señal hace rato, en gris.
      const lado = persona.elegido ? 48 : 38;
      const borde = persona.yo ? "#fafaf9" : persona.apagado ? "#78716c" : color;
      const dentro = persona.foto
        ? `<img src="${sinHtml(persona.foto)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:9999px" />`
        : `<span style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;border-radius:9999px;background:#1c1917;color:#fafaf9;font-weight:800;font-size:${lado / 2.4}px">${sinHtml(persona.nombre.charAt(0).toUpperCase())}</span>`;
      const icono = L.divIcon({
        className: "",
        iconSize: [lado, lado],
        iconAnchor: [lado / 2, lado / 2],
        html: `<div style="width:${lado}px;height:${lado}px;border-radius:9999px;border:3px solid ${borde};background:#0c0a09;box-shadow:0 2px 8px rgba(0,0,0,.6);${persona.apagado ? "filter:grayscale(1);opacity:.55;" : ""}">${dentro}</div>`,
      });
      // El nombre va como texto, no como HTML: lo escribe cada socio.
      const rotulo = document.createElement("span");
      rotulo.textContent = persona.yo ? `${persona.nombre} (tú)` : persona.nombre;
      const marcador = L.marker([persona.lat, persona.lon], { icon: icono, keyboard: false, zIndexOffset: persona.elegido ? 1000 : persona.yo ? 500 : 0 })
        .addTo(c)
        .bindTooltip(rotulo, { permanent: true, direction: "top", offset: [0, -lado / 2] });
      if (persona.id) {
        const id = persona.id;
        marcador.on("click", () => tocar.current?.(id));
      }
    }

    // Sin ruta ni punto, la primera vez que hay gente se encuadra a la gente.
    if (!ruta?.length && !punto && personas?.length && !encuadre.current) {
      encuadre.current = "gente";
      m.fitBounds(L.latLngBounds(personas.map((p) => [p.lat, p.lon] as Punto)), { padding: [40, 40], maxZoom: 14 });
      return;
    }

    // Encuadra cuando cambia la ruta, o la primera vez que hay punto; no en cada toque.
    const firma = `${ruta?.length ?? 0}:${ruta?.[0]?.join(",") ?? ""}:${ruta ? "" : punto ? "p" : ""}`;
    if (firma !== encuadre.current) {
      encuadre.current = firma;
      if (ruta?.length) m.fitBounds(L.latLngBounds([...ruta, ...(punto ? [punto] : [])]), { padding: [24, 24] });
      else if (punto) m.setView(punto, 14);
    }
  }

  useEffect(() => {
    if (!mapa.current) return;
    void import("leaflet").then(pintar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [punto?.[0], punto?.[1], ruta, personas]);

  // «Centrar en mí» / «Ver a todos»: un punto se acerca; varios se encuadran.
  useEffect(() => {
    if (!vista?.puntos.length) return;
    void import("leaflet").then((L) => {
      const m = mapa.current;
      if (!m) return;
      if (vista.puntos.length === 1) m.setView(vista.puntos[0]!, Math.max(m.getZoom(), 15));
      else m.fitBounds(L.latLngBounds(vista.puntos), { padding: [40, 40], maxZoom: 15 });
    });
  }, [vista?.ts, vista?.puntos]);

  return (
    <div
      ref={caja}
      role="application"
      aria-label={alElegir ? "Mapa: toca para marcar el punto de encuentro" : "Mapa de la salida"}
      className={cn("isolate z-0 h-72 w-full overflow-hidden rounded-xl border bg-muted", alElegir && "cursor-crosshair", className)}
    />
  );
}
