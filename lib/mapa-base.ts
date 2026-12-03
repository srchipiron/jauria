// Lo común a todos los mapas de Jauría (solo en el navegador; Leaflet se carga desde cada mapa):
// - el fondo de OpenStreetMap, oscurecido para que vaya con la app (con un botón para verlo claro, que se recuerda);
// - pantalla completa con un toque (por CSS, así funciona también en el iPhone, que no deja poner un trozo de web a
//   pantalla completa);
// - controles con la cara de la app.
// Sin servicios nuevos: las mismas teselas de OpenStreetMap de siempre (gratis, con su atribución).

import type { ControlPosition, Map as MapaLeaflet } from "leaflet";

type L = typeof import("leaflet");

const CLAVE_CLARO = "jauria:mapa-claro";

/** Claro u oscuro: lo que se eligió en el botón del mapa y, si nunca se tocó, como esté la app. */
function quiereClaro() {
  try {
    const guardado = localStorage.getItem(CLAVE_CLARO);
    if (guardado === "1") return true;
    if (guardado === "0") return false;
  } catch {
    // Sin almacenamiento: se sigue al móvil.
  }
  // Como esté la app (claro u oscuro, según el móvil o lo elegido en Perfil).
  return typeof document !== "undefined" && document.documentElement.hasAttribute("data-claro");
}

function guardarClaro(claro: boolean) {
  try {
    localStorage.setItem(CLAVE_CLARO, claro ? "1" : "0");
  } catch {
    // Sin almacenamiento (modo privado): vale para esta vez.
  }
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
 * Crea un mapa con el fondo de Jauría (oscuro por defecto), el botón claro/oscuro y el de pantalla completa.
 * `caja` es el elemento donde va; la pantalla completa se la pone a él (clase `mapa-completo`).
 */
export function crearMapa(L: L, caja: HTMLElement, opciones: { centro: [number, number]; zoom: number; ruedaDelRaton?: boolean }): MapaLeaflet {
  const m = L.map(caja, { zoomControl: false, attributionControl: true, scrollWheelZoom: opciones.ruedaDelRaton ?? true }).setView(
    opciones.centro,
    opciones.zoom,
  );
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    // OpenStreetMap bloquea las teselas que llegan sin decir desde qué web se piden (sale un texto repetido en vez del
    // mapa). Algunos navegadores o ajustes de privacidad no lo mandan si no se pide expresamente.
    referrerPolicy: "strict-origin-when-cross-origin",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(m);
  m.attributionControl.setPrefix(false);
  L.control.zoom({ position: "bottomright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);

  caja.classList.toggle("mapa-oscuro", !quiereClaro());
  boton(L, {
    titulo: "Ver el mapa claro u oscuro",
    icono: quiereClaro() ? ICONO_LUNA : ICONO_SOL,
    alPulsar: (b) => {
      const claro = caja.classList.contains("mapa-oscuro");
      caja.classList.toggle("mapa-oscuro", !claro);
      guardarClaro(claro);
      b.innerHTML = claro ? ICONO_LUNA : ICONO_SOL;
    },
  }).addTo(m);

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
  return m;
}
