"use client";

import { useEffect, useRef } from "react";
import type { LayerGroup, Map as MapaLeaflet } from "leaflet";
import { cn } from "@/lib/utils";

export type PuntoEnMapa = {
  id: string;
  lat: number;
  lon: number;
  /** Color de la chincheta (el del club). */
  color: string;
  titulo: string;
  detalle?: string;
  href: string;
};

const CENTRO: [number, number] = [40.2, -3.7];

/**
 * Mapa (OpenStreetMap) con muchos puntos: clubes o salidas. Cada chincheta lleva el color de su club y, al tocarla,
 * un cartelito con el nombre y un enlace. Se encuadra solo para que se vean todas.
 */
export function MapaPuntos({ puntos, etiqueta, className }: { puntos: PuntoEnMapa[]; etiqueta: string; className?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLeaflet | null>(null);
  const capa = useRef<LayerGroup | null>(null);
  const firma = puntos.map((p) => p.id).join(",");

  useEffect(() => {
    let vivo = true;
    void import("leaflet").then((L) => {
      if (!vivo || !caja.current || mapa.current) return;
      const m = L.map(caja.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView(CENTRO, 5);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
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
    if (!m || !c) return;
    c.clearLayers();
    for (const p of puntos) {
      const color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#f97316";
      const chincheta = L.divIcon({
        className: "",
        iconSize: [32, 40],
        iconAnchor: [16, 38],
        html: `<svg viewBox="0 0 36 44" width="32" height="40" aria-hidden="true"><path d="M18 43C18 43 33 27 33 16A15 15 0 0 0 3 16C3 27 18 43 18 43Z" fill="${color}" stroke="#0c0a09" stroke-width="2.5"/><circle cx="18" cy="16" r="5.5" fill="#0c0a09"/></svg>`,
      });
      // El cartelito se arma con texto, no con HTML: los nombres los escribe cada club.
      const cartel = document.createElement("a");
      cartel.href = p.href;
      cartel.style.cssText = "display:block;color:#0c0a09;text-decoration:none;min-width:150px";
      const titulo = document.createElement("strong");
      titulo.textContent = p.titulo;
      titulo.style.cssText = "display:block;font-size:15px";
      cartel.appendChild(titulo);
      if (p.detalle) {
        const detalle = document.createElement("span");
        detalle.textContent = p.detalle;
        detalle.style.cssText = "display:block;font-size:13px;color:#57534e";
        cartel.appendChild(detalle);
      }
      const ver = document.createElement("span");
      ver.textContent = "Ver →";
      ver.style.cssText = "display:block;margin-top:4px;font-weight:700;color:#c2410c";
      cartel.appendChild(ver);
      L.marker([p.lat, p.lon], { icon: chincheta, title: p.titulo }).addTo(c).bindPopup(cartel);
    }
    if (puntos.length === 1) m.setView([puntos[0]!.lat, puntos[0]!.lon], 9);
    else if (puntos.length) m.fitBounds(L.latLngBounds(puntos.map((p) => [p.lat, p.lon] as [number, number])), { padding: [30, 30], maxZoom: 9 });
    else m.setView(CENTRO, 5);
  }

  useEffect(() => {
    if (!mapa.current) return;
    void import("leaflet").then(pintar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);

  return <div ref={caja} role="application" aria-label={etiqueta} className={cn("isolate z-0 h-80 w-full overflow-hidden rounded-2xl border bg-muted lg:h-[28rem]", className)} />;
}
