// Lo común a todos los mapas de Jauría (solo en el navegador; Leaflet se carga desde cada mapa):
// - el fondo, claro u oscuro como esté la app (con un botón para cambiarlo en ese mapa). Si el sitio tiene el mapa de
//   España en su propio almacén (`mapas/espana.pmtiles`, Protomaps, sacado de OpenStreetMap), se dibuja con él: mapa de
//   verdad en claro y en oscuro y sin pedir nada a nadie de fuera. Si no está, las teselas de OpenStreetMap de siempre;
// - pantalla completa con un toque (por CSS, así funciona también en el iPhone, que no deja poner un trozo de web a
//   pantalla completa);
// - controles con la cara de la app.

import type { ControlPosition, Map as MapaLeaflet } from "leaflet";

type L = typeof import("leaflet");

/** Dónde está el mapa de España: `NEXT_PUBLIC_MAPA_URL` o, si no, junto a las fotos (R2). Sin ninguno, no hay. */
const MAPA_URL =
  process.env.NEXT_PUBLIC_MAPA_URL ||
  (process.env.NEXT_PUBLIC_FOTOS_URL ? `${process.env.NEXT_PUBLIC_FOTOS_URL.replace(/\/+$/, "")}/mapas/espana.pmtiles` : "");
const ATRIBUCION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ATRIBUCION_PROTOMAPS = `${ATRIBUCION} · <a href="https://protomaps.com">Protomaps</a>`;

/**
 * El mapa propio, uno para toda la visita: la herramienta de dibujo, el estilo y el fichero (con su índice ya leído).
 * Se piden a la vez; leer la cabecera del fichero hace de comprobación (si no está o no es un mapa, falla y se usa
 * OpenStreetMap). Al ser el mismo fichero para todos los mapas de la visita, lo ya leído no se vuelve a pedir.
 */
type MapaPropio = {
  pm: import("pmtiles").PMTiles;
  pl: typeof import("protomaps-leaflet");
  estilo: typeof import("@protomaps/basemaps").namedFlavor;
};
let mapaPropioListo: Promise<MapaPropio | null> | null = null;
function mapaPropio(): Promise<MapaPropio | null> {
  if (!MAPA_URL) return Promise.resolve(null);
  mapaPropioListo ??= Promise.all([import("pmtiles"), import("protomaps-leaflet"), import("@protomaps/basemaps")])
    .then(async ([{ PMTiles }, pl, { namedFlavor }]) => {
      const pm = new PMTiles(MAPA_URL);
      await pm.getHeader();
      return { pm, pl, estilo: namedFlavor };
    })
    .catch(() => null);
  return mapaPropioListo;
}

/** Empieza a buscar el mapa propio antes de que haga falta (al abrir una pantalla con mapa). */
export function prepararMapa() {
  if (MAPA_URL && typeof document !== "undefined" && !document.querySelector("link[data-mapa]")) {
    // Abre ya la conexión con el almacén del mapa, mientras se carga lo demás.
    const l = document.createElement("link");
    l.rel = "preconnect";
    l.href = new URL(MAPA_URL, location.href).origin;
    l.crossOrigin = "anonymous";
    l.dataset.mapa = "";
    document.head.appendChild(l);
  }
  void mapaPropio();
}

function pintura(pl: MapaPropio["pl"], f: ReturnType<typeof estiloJauria>, claro: boolean) {
  // protomaps-leaflet pinta todas las carreteras de un mismo color fijo (no usa los de cada estilo): se cambian aquí
  // las de las autovías y las carreteras principales. Las reglas son nuevas en cada llamada, así que se pueden tocar.
  const colores: Record<string, string> = claro ? { highway: "#ee9b4f", major_road: "#d9cdbd" } : { highway: "#b0662a", major_road: "#5a4e43" };
  const reglas = pl.paintRules(f);
  for (const r of reglas) {
    if (r.dataLayer !== "roads") continue;
    const tipo = Object.keys(colores).find((k) => String(r.filter).includes(`"${k}"`));
    const color = (r.symbolizer as { color?: { str?: unknown } }).color;
    if (tipo && color && typeof color.str === "string") color.str = colores[tipo];
  }
  return reglas;
}

/**
 * Los colores del mapa propio, con la cara de Jauría: el papel y la tinta de la app y las carreteras principales en
 * naranja, que es lo que buscamos al mirar un mapa en moto. Lo demás, como lo trae Protomaps.
 */
function estiloJauria(estilo: MapaPropio["estilo"], claro: boolean) {
  const base = estilo(claro ? "light" : "dark");
  return claro
    ? {
        ...base,
        background: "#efe9df",
        earth: "#efe9df",
        city_label: "#3b342e",
        city_label_halo: "#f4f0ea",
      }
    : {
        ...base,
        background: "#17130f",
        earth: "#17130f",
        water: "#1c2830",
        city_label: "#bdb3a8",
        city_label_halo: "#17130f",
      };
}

/** El mapa empieza como esté la app: claro con el tema claro y oscuro con el oscuro. */
function appClara() {
  return typeof document !== "undefined" && document.documentElement.hasAttribute("data-claro");
}

/** Escapa un texto para meterlo en el HTML de un marcador (los nombres los escribe cada persona o club). */
export const sinHtml = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Un color válido para pintar (el del club) o el naranja de Jauría. */
export const colorSeguro = (c: string | null | undefined) => (c && /^#[0-9a-f]{6}$/i.test(c.trim()) ? c.trim() : "#f97316");

/** Las iniciales de un nombre (para quien no tiene foto o el club sin logo). */
const GENERICAS = new Set(["moto", "motos", "club", "motoclub", "motoclube", "mc", "grupo", "de", "del", "la", "las", "el", "los", "y", "en"]);
export function iniciales(nombre: string) {
  // Sin las palabras que llevan todos («Moto Club», «Grupo de…»): «Moto Club Cabo Mayor» → «CM».
  const todas = nombre.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const propias = todas.filter((p) => !GENERICAS.has(p.toLowerCase()));
  const palabras = propias.length ? propias : todas;
  return ((palabras[0]?.[0] ?? nombre[0] ?? "?") + (palabras[1]?.[0] ?? "")).toUpperCase();
}

/** Un botón propio dentro del mapa (pantalla completa, claro/oscuro, cerca de mí…). */
export function boton(L: L, opciones: { titulo: string; icono: string; posicion?: ControlPosition; alPulsar: (b: HTMLButtonElement) => void }) {
  const Control = L.Control.extend({
    onAdd() {
      const b = L.DomUtil.create("button", "mapa-boton") as HTMLButtonElement;
      b.type = "button";
      b.title = opciones.titulo;
      b.setAttribute("aria-label", opciones.titulo);
      b.innerHTML = opciones.icono;
      L.DomEvent.disableClickPropagation(b);
      L.DomEvent.on(b, "click", (e) => {
        L.DomEvent.preventDefault(e);
        opciones.alPulsar(b);
      });
      return b;
    },
  });
  return new Control({ position: opciones.posicion ?? "topright" });
}

const ICONO_COMPLETA =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const ICONO_SALIR =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
const ICONO_SOL =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const ICONO_LUNA =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';
export const ICONO_CERCA =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/></svg>';

/**
 * Crea un mapa con el fondo de Jauría (claro u oscuro como la app), el botón claro/oscuro y el de pantalla completa.
 * `caja` es el elemento donde va; la pantalla completa se la pone a él (clase `mapa-completo`).
 */
export function crearMapa(L: L, caja: HTMLElement, opciones: { centro: [number, number]; zoom: number; ruedaDelRaton?: boolean }): MapaLeaflet {
  // zoomSnap de un cuarto: al encuadrar una ruta se acerca lo justo para que llene el mapa, no un nivel entero menos.
  const m = L.map(caja, { zoomControl: false, attributionControl: true, zoomSnap: 0.25, scrollWheelZoom: opciones.ruedaDelRaton ?? true }).setView(
    opciones.centro,
    opciones.zoom,
  );
  // El fondo: primero se mira si está el mapa propio; mientras tanto, el color de fondo de la caja.
  let fondo: import("leaflet").Layer | null = null;
  // Con el mapa propio hay una sola capa: al cambiar de claro a oscuro solo cambia el estilo y se vuelve a pintar con
  // lo ya descargado.
  let cambiarEstilo: ((claro: boolean) => void) | null = null;
  const conOpenStreetMap = () => {
    if (fondo) return;
    fondo = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      // OpenStreetMap bloquea las teselas que llegan sin decir desde qué web se piden (sale un texto repetido en vez del
      // mapa). Algunos navegadores o ajustes de privacidad no lo mandan si no se pide expresamente.
      referrerPolicy: "strict-origin-when-cross-origin",
      attribution: ATRIBUCION,
    }).addTo(m);
  };
  let vivo = true;
  m.on("unload", () => (vivo = false));
  void mapaPropio().then((propio) => {
    if (!vivo) return;
    if (!propio) return conOpenStreetMap();
    try {
      const { pm, pl, estilo } = propio;
      // protomaps-leaflet construye su capa sobre el Leaflet global.
      (globalThis as unknown as { L: L }).L = L;
      const claro = !caja.classList.contains("mapa-oscuro");
      const inicial = estiloJauria(estilo, claro);
      const capa = pl.leafletLayer({
        url: pm,
        paintRules: pintura(pl, inicial, claro),
        labelRules: pl.labelRules(inicial, "es"),
        backgroundColor: inicial.background,
        maxDataZoom: 14,
        maxZoom: 19,
        // Las pantallas de 3x pintan más del doble que las de 2x y no se nota: menos batería y más soltura.
        devicePixelRatio: Math.min(2, window.devicePixelRatio || 1),
        attribution: ATRIBUCION_PROTOMAPS,
      });
      cambiarEstilo = (claro) => {
        const f = estiloJauria(estilo, claro);
        capa.paintRules = pintura(pl, f, claro);
        capa.labelRules = pl.labelRules(f, "es");
        capa.backgroundColor = f.background;
        capa.clearLayout();
        capa.rerenderTiles();
      };
      caja.classList.add("mapa-vector");
      fondo = (capa as unknown as import("leaflet").Layer).addTo(m);
    } catch {
      conOpenStreetMap();
    }
  });
  m.attributionControl.setPrefix(false);
  L.control.zoom({ position: "bottomright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);

  // Empieza como la app y la sigue si se cambia el tema; con el botón se cambia solo ese mapa, mientras está abierto.
  let tocado = false;
  let botonTema: HTMLElement | null = null;
  const ponerClaro = (claro: boolean) => {
    const antes = !caja.classList.contains("mapa-oscuro");
    caja.classList.toggle("mapa-oscuro", !claro);
    if (cambiarEstilo && antes !== claro) cambiarEstilo(claro);
    if (botonTema) botonTema.innerHTML = claro ? ICONO_LUNA : ICONO_SOL;
  };
  ponerClaro(appClara());
  const control = boton(L, {
    titulo: "Ver el mapa claro u oscuro",
    icono: appClara() ? ICONO_LUNA : ICONO_SOL,
    alPulsar: () => {
      tocado = true;
      ponerClaro(caja.classList.contains("mapa-oscuro"));
    },
  }).addTo(m);
  botonTema = control.getContainer() ?? null;
  const vigilaTema = new MutationObserver(() => {
    if (!tocado) ponerClaro(appClara());
  });
  vigilaTema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-claro"] });
  m.on("unload", () => vigilaTema.disconnect());

  const salirConEscape = (e: KeyboardEvent) => {
    if (e.key === "Escape" && caja.classList.contains("mapa-completo")) alternarCompleta();
  };
  let botonCompleta: HTMLButtonElement | null = null;
  function alternarCompleta() {
    const ahora = !caja.classList.contains("mapa-completo");
    caja.classList.toggle("mapa-completo", ahora);
    document.documentElement.classList.toggle("con-mapa-completo", ahora);
    if (botonCompleta) {
      botonCompleta.innerHTML = ahora ? ICONO_SALIR : ICONO_COMPLETA;
      botonCompleta.title = ahora ? "Salir de pantalla completa" : "Ver a pantalla completa";
      botonCompleta.setAttribute("aria-label", botonCompleta.title);
    }
    if (ahora) document.addEventListener("keydown", salirConEscape);
    else document.removeEventListener("keydown", salirConEscape);
    setTimeout(() => m.invalidateSize(), 50);
  }
  boton(L, {
    titulo: "Ver a pantalla completa",
    icono: ICONO_COMPLETA,
    alPulsar: (b) => {
      botonCompleta = b;
      alternarCompleta();
    },
  }).addTo(m);
  m.on("unload", () => {
    document.removeEventListener("keydown", salirConEscape);
    document.documentElement.classList.remove("con-mapa-completo");
  });
  if (opciones.ruedaDelRaton === false) ruedaConCuidado(m, caja);
  return m;
}

/**
 * Para mapas en mitad de una página larga (como «Rutas abiertas»): la rueda del ratón sigue bajando por la página, pero
 * se puede acercar como en Google Maps. Con Ctrl (⌘ en el Mac) + rueda siempre; y tras hacer clic en el mapa, con la
 * rueda sola hasta que el ratón sale de él. A pantalla completa, la rueda acerca siempre. Si alguien usa la rueda sin
 * más, un aviso le dice cómo.
 */
function ruedaConCuidado(m: MapaLeaflet, caja: HTMLElement) {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const aviso = document.createElement("div");
  aviso.className = "mapa-aviso-rueda";
  aviso.setAttribute("aria-hidden", "true");
  aviso.textContent = `Para acercar: ${mac ? "⌘" : "Ctrl"} + rueda, o haz clic en el mapa`;
  caja.appendChild(aviso);
  let quitarAviso: ReturnType<typeof setTimeout> | undefined;
  // Con el panel táctil del portátil llegan muchos pasos pequeños: se suman hasta un cuarto de nivel.
  let acumulado = 0;
  const completa = () => caja.classList.contains("mapa-completo");

  caja.addEventListener(
    "wheel",
    (e) => {
      if (m.scrollWheelZoom.enabled()) return;
      if (e.ctrlKey || e.metaKey || completa()) {
        e.preventDefault();
        acumulado += Math.max(-1, Math.min(1, -e.deltaY / 100));
        if (Math.abs(acumulado) < 0.25) return;
        m.setZoomAround(m.mouseEventToContainerPoint(e), m.getZoom() + acumulado);
        acumulado = 0;
        return;
      }
      aviso.classList.add("visible");
      clearTimeout(quitarAviso);
      quitarAviso = setTimeout(() => aviso.classList.remove("visible"), 1600);
    },
    { passive: false },
  );
  const activar = () => {
    m.scrollWheelZoom.enable();
    aviso.classList.remove("visible");
  };
  m.on("click", activar);
  m.on("dragstart", activar);
  caja.addEventListener("mouseleave", () => m.scrollWheelZoom.disable());
}
