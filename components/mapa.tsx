"use client";

import { useEffect, useRef } from "react";
import type { LayerGroup, Map as MapaLeaflet } from "leaflet";
import type { Punto } from "@/lib/gpx";
import { NOMBRE_DE_PELIGRO, type AvisoEnMapa } from "@/lib/peligros";
import { crearMapa, prepararMapa, sinHtml } from "@/lib/mapa-base";
import { cargarLeaflet } from "@/lib/leaflet";
import { cn } from "@/lib/utils";
import { inicial } from "@/lib/formato";

type Props = {
  /** Punto de encuentro (o la sede del club, con otro `rotulo`). */
  punto?: Punto | null;
  /** El nombre que sale sobre el punto; por defecto, «Punto de encuentro». */
  rotulo?: string;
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
  /** Avisos de peligro (gravilla, obras…): un triángulo amarillo en cada uno. */
  avisos?: AvisoEnMapa[];
  /** Al tocar un aviso (su id). */
  alTocarAviso?: (id: string) => void;
  /** Lo que dice el lector de pantalla del mapa (por defecto, el del punto de encuentro o el de la salida). */
  etiqueta?: string;
  /** Dónde empezar si todavía no hay punto ni ruta (la zona del club), con su zoom. Sin él, la península. */
  inicio?: { punto: Punto; zoom: number } | null;
  /** No cargarlo hasta que está cerca de verse (en páginas largas donde el mapa queda abajo, como la web del club). */
  perezoso?: boolean;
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

/** Cada cuántos km se marca la ruta: que salgan unas pocas marcas, no un rosario. */
function pasoDeKm(total: number) {
  return total <= 60 ? 0 : total <= 160 ? 25 : total <= 400 ? 50 : 100;
}

/** Puntos de la ruta cada `paso` km (con su km), midiendo por el camino. */
function marcasDeKm(ruta: Punto[], paso: number): { punto: Punto; km: number }[] {
  if (!paso) return [];
  const rad = (g: number) => (g * Math.PI) / 180;
  const marcas: { punto: Punto; km: number }[] = [];
  let hecho = 0;
  let siguiente = paso;
  for (let i = 1; i < ruta.length; i++) {
    const [a1, o1] = ruta[i - 1]!;
    const [a2, o2] = ruta[i]!;
    const h = Math.sin(rad(a2 - a1) / 2) ** 2 + Math.cos(rad(a1)) * Math.cos(rad(a2)) * Math.sin(rad(o2 - o1) / 2) ** 2;
    hecho += 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
    if (hecho >= siguiente) {
      marcas.push({ punto: ruta[i]!, km: siguiente });
      siguiente += paso;
    }
  }
  // La última marca, si queda pegada a la llegada, sobra.
  if (marcas.length && hecho - marcas[marcas.length - 1]!.km < paso / 3) marcas.pop();
  return marcas;
}

function totalKm(ruta: Punto[]) {
  return marcasDeKm(ruta, 1).length;
}

/** El triángulo de cada aviso: amarillo los de los socios, naranja los de la DGT y rojo los tramos de riesgo para motos. */
const COLOR_DE_AVISO = { socio: "#facc15", dgt: "#fb923c", motos: "#f87171" } as const;
/** Los radares no son un peligro: una señal redonda de velocidad y no un triángulo. */
const SENAL_DE_RADAR = `<svg viewBox="0 0 34 32" width="34" height="32" aria-hidden="true" class="mapa-sombra"><circle cx="17" cy="17" r="12" fill="#fff" stroke="#dc2626" stroke-width="4"/><path d="M11 14h2l1-2h6l1 2h2v8H11z" fill="#0c0a09"/><circle cx="17" cy="17.8" r="2.3" fill="#fff"/></svg>`;

/** Con mucha gente junta, los nombres solo salen al acercarse (si no, se tapan unos a otros y al mapa). */
const NOMBRES_SIEMPRE_HASTA = 6;

// Vista de partida cuando todavía no hay nada que enseñar: la península.
const CENTRO: Punto = [40.2, -3.7];

/**
 * Margen al encuadrar: a la derecha van los botones (claro/oscuro, pantalla completa, + y −) y arriba hace falta sitio
 * para el banderín del punto y su rótulo; así la ruta no se mete debajo de nada.
 */
const MARGEN = { paddingTopLeft: [20, 56] as [number, number], paddingBottomRight: [72, 32] as [number, number] };

/** Mapa (OpenStreetMap) con el punto de encuentro y la ruta. */
export function Mapa({ punto, ruta, rotulo, alElegir, personas, alTocarPersona, avisos, alTocarAviso, etiqueta, vista, inicio, perezoso, className }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLeaflet | null>(null);
  // Dos capas: la ruta con su punto (cambia poco) y la gente con los avisos (cambia cada pocos segundos en el directo).
  // Así, cuando se mueve alguien, no se vuelve a dibujar una ruta de miles de puntos.
  const capa = useRef<LayerGroup | null>(null);
  const capaViva = useRef<LayerGroup | null>(null);
  const elegir = useRef(alElegir);
  elegir.current = alElegir;
  const tocar = useRef(alTocarPersona);
  tocar.current = alTocarPersona;
  const tocarAviso = useRef(alTocarAviso);
  tocarAviso.current = alTocarAviso;
  // Lo último que se ajustó a la vista: para no mover el mapa cuando solo cambia el punto al tocarlo.
  const encuadre = useRef("");
  const personasAhora = useRef(personas);
  personasAhora.current = personas;
  const dejarDeVigilar = useRef<(() => void) | null>(null);

  // Monta el mapa una vez. Leaflet se carga aquí porque necesita el navegador.
  useEffect(() => {
    let vivo = true;
    let cerca: IntersectionObserver | null = null;
    const montar = () => {
      prepararMapa();
      void cargarLeaflet(() => vivo).then((L) => {
        if (!L || !vivo || !caja.current || mapa.current) return;
        const m = crearMapa(L, caja.current, { centro: inicio?.punto ?? CENTRO, zoom: inicio?.zoom ?? 6 });
        // Al acercarse o alejarse cambia si caben los nombres de la gente.
        m.on("zoomend", () => {
          if (personasAhora.current?.length) pintarVivoAhora.current(L);
        });
        m.on("click", (e) => elegir.current?.([Math.round(e.latlng.lat * 1e5) / 1e5, Math.round(e.latlng.lng * 1e5) / 1e5]));
        capa.current = L.layerGroup().addTo(m);
        capaViva.current = L.layerGroup().addTo(m);
        mapa.current = m;
        // Lo de ahora, no lo de cuando se empezó a cargar el mapa.
        pintarFijoAhora.current(L);
        pintarVivoAhora.current(L);
        // Si el mapa nace escondido (en «Modo en ruta», con la pantalla negra) o cambia de tamaño, se vuelve a medir y,
        // si aún no se había encuadrado, se encuadra ahora: si no, sale con el zoom de un mapa de 0 píxeles.
        const vigia = new ResizeObserver(() => {
          if (!mapa.current || !caja.current?.clientHeight) return;
          mapa.current.invalidateSize();
          pintarVivoAhora.current(L);
        });
        vigia.observe(caja.current);
        dejarDeVigilar.current = () => vigia.disconnect();
      });
    };
    // Perezoso: Leaflet y el mapa (cientos de KB) solo cuando el mapa está a menos de una pantalla.
    if (perezoso && caja.current && "IntersectionObserver" in window) {
      cerca = new IntersectionObserver(
        (e) => {
          if (!e.some((x) => x.isIntersecting)) return;
          cerca?.disconnect();
          montar();
        },
        { rootMargin: "600px 0px" },
      );
      cerca.observe(caja.current);
    } else montar();
    return () => {
      vivo = false;
      cerca?.disconnect();
      dejarDeVigilar.current?.();
      mapa.current?.remove();
      mapa.current = null;
      capa.current = null;
      capaViva.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pintarFijo(L: typeof import("leaflet")) {
    const m = mapa.current;
    const c = capa.current;
    if (!m || !c || !caja.current) return;
    c.clearLayers();
    const color = getComputedStyle(caja.current).getPropertyValue("--primary").trim() || "#f97316";

    if (ruta?.length) {
      // La ruta con su borde oscuro (se lee sobre cualquier fondo), la salida, la llegada y los km cada tramo.
      L.polyline(ruta, { color: "#0c0a09", weight: 9, opacity: 0.6, lineCap: "round", lineJoin: "round", interactive: false }).addTo(c);
      L.polyline(ruta, { color, weight: 5, lineCap: "round", lineJoin: "round", interactive: false }).addTo(c);
      const salida = ruta[0]!;
      const fin = ruta[ruta.length - 1]!;
      const circular = Math.abs(salida[0] - fin[0]) + Math.abs(salida[1] - fin[1]) < 0.002;
      if (!circular) {
        L.marker(salida, {
          icon: L.divIcon({ className: "", iconSize: [26, 26], iconAnchor: [13, 13], html: `<span class="mapa-extremo mapa-salida">S</span>` }),
          keyboard: false,
          interactive: false,
        }).addTo(c);
      }
      L.marker(fin, {
        icon: L.divIcon({ className: "", iconSize: [28, 28], iconAnchor: [14, 14], html: `<span class="mapa-extremo mapa-llegada" aria-hidden="true"></span>` }),
        keyboard: false,
      })
        .addTo(c)
        .bindTooltip(circular ? "Salida y llegada" : "Llegada", { className: "rotulo-mapa", direction: "top", offset: [0, -14] });
      for (const { punto: p, km } of marcasDeKm(ruta, pasoDeKm(totalKm(ruta)))) {
        L.marker(p, {
          icon: L.divIcon({ className: "", iconSize: [44, 20], iconAnchor: [22, 10], html: `<span class="mapa-km">${km} km</span>` }),
          keyboard: false,
          interactive: false,
        }).addTo(c);
      }
    }
    if (punto) {
      const chincheta = L.divIcon({
        className: "",
        iconSize: [40, 50],
        iconAnchor: [20, 48],
        html: `<svg viewBox="0 0 40 50" width="40" height="50" aria-hidden="true" class="mapa-sombra"><path d="M20 48C20 48 37 30 37 18A17 17 0 0 0 3 18C3 30 20 48 20 48Z" fill="${color}" stroke="#0c0a09" stroke-width="2.5"/><path d="M14 11v15M14 11h12l-3 4 3 4H14" fill="#0c0a09" stroke="#0c0a09" stroke-width="2" stroke-linejoin="round"/></svg>`,
      });
      L.marker(punto, { icon: chincheta, keyboard: false, zIndexOffset: 200 })
        .addTo(c)
        .bindTooltip(rotulo ?? "Punto de encuentro", { className: "rotulo-mapa", direction: "top", offset: [0, -46], permanent: !personas?.length });
    }

    encuadrar(L);
  }

  function pintarVivo(L: typeof import("leaflet")) {
    const m = mapa.current;
    const c = capaViva.current;
    if (!m || !c || !caja.current) return;
    c.clearLayers();
    const color = getComputedStyle(caja.current).getPropertyValue("--primary").trim() || "#f97316";

    // Peligros: un triángulo amarillo con su admiración; al pasar o tocar, qué es y su nota (como texto: la escribe un socio).
    for (const aviso of avisos ?? []) {
      const icono = L.divIcon({
        className: "",
        iconSize: [34, 32],
        iconAnchor: [17, 28],
        html: aviso.origen === "radar" ? SENAL_DE_RADAR : `<svg viewBox="0 0 34 32" width="34" height="32" aria-hidden="true" class="mapa-sombra"><path d="M17 2L32 29H2Z" fill="${COLOR_DE_AVISO[aviso.origen ?? "socio"]}" stroke="#0c0a09" stroke-width="2.5" stroke-linejoin="round"/><path d="M17 11v8" stroke="#0c0a09" stroke-width="3.2" stroke-linecap="round"/><circle cx="17" cy="24" r="1.9" fill="#0c0a09"/></svg>`,
      });
      const texto = document.createElement("span");
      texto.textContent = aviso.rotulo ?? NOMBRE_DE_PELIGRO[aviso.tipo] + (aviso.nota ? ` · ${aviso.nota}` : "");
      const marcador = L.marker([aviso.lat, aviso.lon], { icon: icono, keyboard: false, title: aviso.rotulo ?? NOMBRE_DE_PELIGRO[aviso.tipo], zIndexOffset: 300 })
        .addTo(c)
        .bindTooltip(texto, { direction: "top", offset: [0, -26], className: "rotulo-mapa" });
      const id = aviso.id;
      marcador.on("click", () => tocarAviso.current?.(id));
    }

    // Un nombre se queda fijo solo si nadie está pegado a esa persona en la pantalla (si no, se pisan); los demás salen
    // al tocar o al acercar el mapa. El tuyo y el de quien has tocado, siempre.
    const enPantalla = (personas ?? []).map((q) => m.latLngToLayerPoint([q.lat, q.lon]));
    const pegada = (i: number) => enPantalla.some((o, j) => j !== i && Math.abs(o.x - enPantalla[i]!.x) < 90 && Math.abs(o.y - enPantalla[i]!.y) < 56);
    const muchos = (personas?.length ?? 0) > NOMBRES_SIEMPRE_HASTA && m.getZoom() < 13;
    for (const [i, persona] of (personas ?? []).entries()) {
      // Su cara (o su inicial) en una chincheta redonda con el color del club; tú, con un halo que late; sin señal
      // hace rato, en gris. La punta marca dónde está.
      const lado = persona.elegido ? 52 : 42;
      const borde = persona.apagado ? "#78716c" : persona.yo ? "#fafaf9" : color;
      const dentro = persona.foto
        ? `<img src="${sinHtml(persona.foto)}" alt="" />`
        : `<span class="mapa-inicial" style="font-size:${Math.round(lado / 2.5)}px">${sinHtml(inicial(persona.nombre))}</span>`;
      const icono = L.divIcon({
        className: "",
        iconSize: [lado, lado + 10],
        iconAnchor: [lado / 2, lado + 8],
        html: `<div class="mapa-persona${persona.yo ? " es-yo" : ""}${persona.apagado ? " apagada" : ""}" style="--lado:${lado}px;--borde:${borde}"><div class="cara">${dentro}</div></div>`,
      });
      // El nombre va como texto, no como HTML: lo escribe cada socio.
      const rotulo = document.createElement("span");
      rotulo.textContent = (persona.yo ? "Tú" : persona.nombre) + (persona.apagado ? " · sin señal" : "");
      const fijo = persona.elegido || (!muchos && !pegada(i));
      const marcador = L.marker([persona.lat, persona.lon], {
        icon: icono,
        keyboard: false,
        title: persona.yo ? "Tú" : persona.nombre,
        zIndexOffset: persona.elegido ? 1000 : persona.yo ? 500 : persona.apagado ? -100 : 0,
      })
        .addTo(c)
        .bindTooltip(rotulo, { permanent: fijo, direction: "top", offset: [0, -lado - 6], className: "rotulo-mapa rotulo-persona" });
      if (persona.id) {
        const id = persona.id;
        marcador.on("click", () => tocar.current?.(id));
      }
    }

    encuadrar(L);
  }

  function encuadrar(L: typeof import("leaflet")) {
    const m = mapa.current;
    if (!m || !caja.current) return;
    // Escondido no se encuadra (no mide nada): se hará al enseñarlo.
    if (!caja.current.clientHeight) return;
    // Sin ruta ni punto, la primera vez que hay gente se encuadra a la gente.
    if (!ruta?.length && !punto && personas?.length && !encuadre.current) {
      encuadre.current = "gente";
      m.fitBounds(L.latLngBounds(personas.map((p) => [p.lat, p.lon] as Punto)), { ...MARGEN, maxZoom: 14 });
      return;
    }

    // Encuadra cuando cambia la ruta, o la primera vez que hay punto; no en cada toque.
    const firma = `${ruta?.length ?? 0}:${ruta?.[0]?.join(",") ?? ""}:${ruta ? "" : punto ? "p" : ""}`;
    if (firma !== encuadre.current) {
      encuadre.current = firma;
      if (ruta?.length) m.fitBounds(L.latLngBounds([...ruta, ...(punto ? [punto] : [])]), { ...MARGEN, maxZoom: 15 });
      else if (punto) m.setView(punto, 14);
    }
  }

  const pintarFijoAhora = useRef(pintarFijo);
  pintarFijoAhora.current = pintarFijo;
  const pintarVivoAhora = useRef(pintarVivo);
  pintarVivoAhora.current = pintarVivo;

  const hayGente = Boolean(personas?.length);
  useEffect(() => {
    if (!mapa.current) return;
    void import("leaflet").then((L) => pintarFijoAhora.current(L), () => undefined);
  }, [punto?.[0], punto?.[1], ruta, rotulo, hayGente]);

  useEffect(() => {
    if (!mapa.current) return;
    void import("leaflet").then((L) => pintarVivoAhora.current(L), () => undefined);
  }, [personas, avisos]);

  // «Centrar en mí» / «Ver a todos»: un punto se acerca; varios se encuadran.
  useEffect(() => {
    if (!vista?.puntos.length) return;
    void import("leaflet").then((L) => {
      const m = mapa.current;
      if (!m) return;
      if (vista.puntos.length === 1) m.setView(vista.puntos[0]!, Math.max(m.getZoom(), 15));
      else m.fitBounds(L.latLngBounds(vista.puntos), { ...MARGEN, maxZoom: 15 });
    }, () => undefined);
  }, [vista?.ts, vista?.puntos]);

  return (
    <div
      ref={caja}
      role="application"
      aria-label={etiqueta ?? (alElegir ? "Mapa: toca para marcar el punto de encuentro" : "Mapa de la salida")}
      className={cn("mapa-jauria isolate z-0 h-72 w-full overflow-hidden rounded-xl border bg-muted", alElegir && "cursor-crosshair", className)}
    />
  );
}
