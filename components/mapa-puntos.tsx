"use client";

import { useEffect, useRef } from "react";
import type { LayerGroup, Map as MapaLeaflet } from "leaflet";
import { boton, colorSeguro, crearMapa, prepararMapa, ICONO_CERCA, iniciales, sinHtml } from "@/lib/mapa-base";
import { cargarLeaflet } from "@/lib/leaflet";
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
  /** Logo del club (pequeño). Sin él, sus iniciales sobre su color. */
  logo?: string | null;
  /** Nombre del club, para las iniciales y el cartel (si el título es el de una salida). */
  club?: string;
  /** Si es una salida: su día, que sale en la chincheta como un dorsal. */
  fecha?: string;
};

const CENTRO: [number, number] = [40.2, -3.7];
// Dos chinchetas a menos de esto (en píxeles de pantalla) se juntan en una burbuja con el número.
const JUNTAR_A = 46;
const dia = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric" });
const mes = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", month: "short" });

/**
 * Mapa con muchos puntos: clubes o salidas. Cada club con su logo (o sus iniciales) sobre su color; cada salida con su
 * día como un dorsal. Las que caen muy juntas se agrupan en una burbuja con el número (al tocarla, se acerca).
 * Al tocar una, un cartel con su nombre y el botón para verla. «Cerca de mí» centra el mapa donde estás.
 */
export function MapaPuntos({ puntos, etiqueta, className }: { puntos: PuntoEnMapa[]; etiqueta: string; className?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLeaflet | null>(null);
  const capa = useRef<LayerGroup | null>(null);
  const actuales = useRef(puntos);
  actuales.current = puntos;
  const firma = puntos.map((p) => p.id).join(",");

  useEffect(() => {
    let vivo = true;
    prepararMapa();
    void cargarLeaflet(() => vivo).then((L) => {
      if (!L || !vivo || !caja.current || mapa.current) return;
      const m = crearMapa(L, caja.current, { centro: CENTRO, zoom: 5 });
      boton(L, {
        titulo: "Cerca de mí",
        icono: ICONO_CERCA,
        alPulsar: (b) => {
          if (!navigator.geolocation) return;
          b.classList.add("buscando");
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              b.classList.remove("buscando");
              m.setView([pos.coords.latitude, pos.coords.longitude], 9);
              L.circleMarker([pos.coords.latitude, pos.coords.longitude], { radius: 8, color: "#fafaf9", weight: 3, fillColor: "#3b82f6", fillOpacity: 1 })
                .addTo(m)
                .bindTooltip("Estás aquí", { className: "rotulo-mapa", direction: "top" });
            },
            () => b.classList.remove("buscando"),
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
          );
        },
      }).addTo(m);
      capa.current = L.layerGroup().addTo(m);
      mapa.current = m;
      m.on("zoomend", () => pintar(L, false));
      pintar(L, true);
    });
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
      capa.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function cartelDe(p: PuntoEnMapa) {
    // Se arma con texto, no con HTML: los nombres los escribe cada club.
    const cartel = document.createElement("a");
    cartel.href = p.href;
    cartel.className = "mapa-cartel";
    if (p.logo) {
      const img = document.createElement("img");
      img.src = p.logo;
      img.alt = "";
      cartel.appendChild(img);
    }
    const texto = document.createElement("span");
    const titulo = document.createElement("strong");
    titulo.textContent = p.titulo;
    texto.appendChild(titulo);
    if (p.detalle) {
      const detalle = document.createElement("small");
      detalle.textContent = p.detalle;
      texto.appendChild(detalle);
    }
    const ver = document.createElement("em");
    ver.textContent = p.fecha ? "Ver la salida →" : "Ver su web →";
    texto.appendChild(ver);
    cartel.appendChild(texto);
    return cartel;
  }

  function iconoDe(L: typeof import("leaflet"), p: PuntoEnMapa) {
    const color = colorSeguro(p.color);
    if (p.fecha) {
      const f = new Date(p.fecha);
      return L.divIcon({
        className: "",
        iconSize: [46, 56],
        iconAnchor: [23, 54],
        html: `<div class="mapa-dorsal" style="--color:${color}"><b>${sinHtml(dia.format(f))}</b><span>${sinHtml(mes.format(f).replace(".", ""))}</span></div>`,
      });
    }
    const dentro = p.logo ? `<img src="${sinHtml(p.logo)}" alt="" />` : `<span>${sinHtml(iniciales(p.club ?? p.titulo))}</span>`;
    return L.divIcon({
      className: "",
      iconSize: [48, 58],
      iconAnchor: [24, 56],
      html: `<div class="mapa-club" style="--color:${color}"><div class="cara">${dentro}</div></div>`,
    });
  }

  function pintar(L: typeof import("leaflet"), encuadrar: boolean) {
    const m = mapa.current;
    const c = capa.current;
    if (!m || !c) return;
    c.clearLayers();
    const lista = actuales.current;

    // Agrupa por cercanía en la pantalla, con el zoom de ahora (sencillo y sin librerías: hay pocas decenas).
    const grupos: { centro: { x: number; y: number }; puntos: PuntoEnMapa[] }[] = [];
    for (const p of lista) {
      const px = m.latLngToLayerPoint([p.lat, p.lon]);
      const g = grupos.find((x) => Math.hypot(x.centro.x - px.x, x.centro.y - px.y) < JUNTAR_A);
      if (g) g.puntos.push(p);
      else grupos.push({ centro: { x: px.x, y: px.y }, puntos: [p] });
    }
    for (const g of grupos) {
      if (g.puntos.length === 1 || m.getZoom() >= 13) {
        for (const p of g.puntos) {
          L.marker([p.lat, p.lon], { icon: iconoDe(L, p), title: p.titulo, riseOnHover: true })
            .addTo(c)
            .bindPopup(cartelDe(p), { className: "mapa-popup", closeButton: false, offset: [0, -48] });
        }
        continue;
      }
      const limites = L.latLngBounds(g.puntos.map((p) => [p.lat, p.lon] as [number, number]));
      const n = g.puntos.length;
      const lado = n < 10 ? 44 : n < 50 ? 52 : 60;
      L.marker(limites.getCenter(), {
        icon: L.divIcon({
          className: "",
          iconSize: [lado, lado],
          iconAnchor: [lado / 2, lado / 2],
          html: `<div class="mapa-grupo" style="--lado:${lado}px;--color:${colorSeguro(g.puntos[0]!.color)}">${n}</div>`,
        }),
        title: `${n} juntos: toca para acercarte`,
      })
        .addTo(c)
        .on("click", () => m.fitBounds(limites.pad(0.4), { maxZoom: 13 }));
    }

    if (!encuadrar) return;
    if (lista.length === 1) m.setView([lista[0]!.lat, lista[0]!.lon], 9);
    else if (lista.length) m.fitBounds(L.latLngBounds(lista.map((p) => [p.lat, p.lon] as [number, number])), { padding: [40, 40], maxZoom: 9 });
    else m.setView(CENTRO, 5);
  }

  useEffect(() => {
    if (!mapa.current) return;
    void import("leaflet").then((L) => pintar(L, true), () => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);

  return (
    <div
      ref={caja}
      role="application"
      aria-label={etiqueta}
      className={cn("mapa-jauria isolate z-0 h-80 w-full overflow-hidden rounded-2xl border bg-muted lg:h-[28rem]", className)}
    />
  );
}
