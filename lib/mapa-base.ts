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
/**
 * El mismo mapa en trocitos, servido por el Worker de Cloudflare (`cloudflare/mapa`), que los guarda cerca de cada
 * usuario: mucho más rápido que leer a trozos el fichero grande. `NEXT_PUBLIC_MAPA_TESELAS` o, por defecto, el dominio de
 * las fotos con «mapa» en vez de «fotos». Si no responde, se usa el fichero como siempre.
 */
const FOTOS = (process.env.NEXT_PUBLIC_FOTOS_URL ?? "").replace(/\/+$/, "");
const TESELAS_URL = (
  process.env.NEXT_PUBLIC_MAPA_TESELAS || (/^https:\/\/fotos[.-]/.test(FOTOS) ? FOTOS.replace(/^https:\/\/fotos/, "https://mapa") : "")
).replace(/\/+$/, "");
/** El relieve del IGN directamente, por si el Worker no está (el Worker lo guarda un mes cerca de cada usuario). */
const RELIEVE_IGN =
  "https://servicios.idee.es/wmts/mdt?service=WMTS&request=GetTile&version=1.0.0&layer=Relieve&style=default" +
  "&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}&format=image/jpeg";
const ATRIBUCION_IGN = 'Relieve © <a href="https://www.ign.es">IGN</a>';
/** La foto aérea (PNOA) del IGN directamente, por si el Worker no está. */
const SATELITE_IGN =
  "https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default" +
  "&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}&format=image/jpeg";
const ATRIBUCION_PNOA = 'Foto aérea PNOA © <a href="https://www.ign.es">IGN</a>';
const ATRIBUCION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ATRIBUCION_PROTOMAPS = `${ATRIBUCION} · <a href="https://protomaps.com">Protomaps</a>`;

/**
 * El mapa propio, uno para toda la visita: la herramienta de dibujo, el estilo y el fichero (con su índice ya leído).
 * Se piden a la vez; leer la cabecera del fichero hace de comprobación (si no está o no es un mapa, falla y se usa
 * OpenStreetMap). Al ser el mismo fichero para todos los mapas de la visita, lo ya leído no se vuelve a pedir.
 */
type MapaPropio = {
  /** La dirección de los trocitos (`…/{z}/{x}/{y}.mvt`) o el fichero entero. */
  fuente: string | import("pmtiles").PMTiles;
  /** Hasta qué zoom tiene datos el mapa (de ahí en adelante se amplía lo que hay). */
  zoomDatos: number;
  pl: typeof import("protomaps-leaflet");
  estilo: typeof import("@protomaps/basemaps").namedFlavor;
};
let mapaPropioListo: Promise<MapaPropio | null> | null = null;
function mapaPropio(): Promise<MapaPropio | null> {
  if (!MAPA_URL && !TESELAS_URL) return Promise.resolve(null);
  mapaPropioListo ??= Promise.all([
    import("pmtiles"),
    import("protomaps-leaflet"),
    import("@protomaps/basemaps"),
    // Primero, los trocitos del Worker; si no está (o tarda más de 3 s), el fichero.
    TESELAS_URL
      ? fetch(`${TESELAS_URL}/espana.json`, { signal: AbortSignal.timeout(3000) })
          .then((r) => (r.ok ? (r.json() as Promise<{ maxzoom?: number }>) : null))
          .catch(() => null)
      : Promise.resolve(null),
  ])
    .then(async ([{ PMTiles }, pl, { namedFlavor }, worker]) => {
      if (worker && typeof worker.maxzoom === "number") {
        return { fuente: `${TESELAS_URL}/espana/{z}/{x}/{y}.mvt`, zoomDatos: Math.min(worker.maxzoom, 14), pl, estilo: namedFlavor };
      }
      if (!MAPA_URL) return null;
      const pm = new PMTiles(MAPA_URL);
      const cabecera = await pm.getHeader();
      return { fuente: pm, zoomDatos: Math.min(cabecera.maxZoom || 14, 14), pl, estilo: namedFlavor };
    })
    .catch(() => {
      // Sin cobertura al abrir: el siguiente mapa lo vuelve a buscar, en vez de quedarse sin él hasta recargar.
      mapaPropioListo = null;
      return null;
    });
  return mapaPropioListo;
}

/** Empieza a buscar el mapa propio antes de que haga falta (al abrir una pantalla con mapa). */
export function prepararMapa() {
  const destino = TESELAS_URL || MAPA_URL;
  if (destino && typeof document !== "undefined" && !document.querySelector("link[data-mapa]")) {
    // Abre ya la conexión con el almacén del mapa, mientras se carga lo demás.
    const l = document.createElement("link");
    l.rel = "preconnect";
    l.href = new URL(destino, location.href).origin;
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

/** Lo que tiene un elemento del mapa (las propiedades de cada carretera o sitio). */
type Rasgo = { props: Record<string, unknown> };

/**
 * Deja en el elemento los textos que se pintan (protomaps-leaflet pinta propiedades, no textos sueltos): el número de
 * la carretera, solo el primero si tiene varios («A-7;E-15» → «A-7»), y el nombre de la gasolinera o del mirador.
 * Devuelve su tipo (`kind`).
 */
function preparar(r: Rasgo) {
  const p = r.props;
  const tipo = String(p.kind ?? "");
  if (p.__numero === undefined) p.__numero = String(p.ref ?? "").split(";")[0]?.trim() ?? "";
  if ((tipo === "fuel" || tipo === "viewpoint") && p.__sitio === undefined) {
    const nombre = String(p["name:es"] ?? p.name ?? "").trim();
    p.__sitio = tipo === "fuel" ? nombre || "Gasolinera" : nombre ? `Mirador ${nombre.replace(/^mirador\s+(de\s+)?/i, "")}` : "Mirador";
  }
  return tipo;
}

/**
 * El número de una carretera en un cartelito con los colores de las señales: azul las autovías y autopistas
 * (A-7, AP-7, A-92N), rojo las nacionales (N-340) y blanco las demás (A-348, AL-3301). Va en el punto del medio del
 * tramo más largo: el rótulo de Protomaps que sigue la línea necesita un tramo recto y casi nunca lo encuentra.
 */
type Colocar = import("protomaps-leaflet").LineLabelSymbolizer["place"];
class Cartel {
  constructor(
    private readonly fuente: string,
    private readonly claro: boolean,
  ) {}
  place(...[layout, geom, f]: Parameters<Colocar>): ReturnType<Colocar> {
    const texto = String(f.props.__numero ?? "");
    let linea = geom[0];
    for (const l of geom) if (l.length > (linea?.length ?? 0)) linea = l;
    if (!texto || !linea || linea.length < 2) return undefined;
    const anchor = linea[Math.floor(linea.length / 2)]!;
    layout.scratch.font = this.fuente;
    const m = layout.scratch.measureText(texto);
    const ancho = m.width;
    const alto = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const hueco = 3;
    const color = /^(AP?|E)-\d{1,2}[A-Z]?$/.test(texto)
      ? { fondo: "#1d5fae", tinta: "#ffffff", borde: "#ffffff" }
      : /^N-\d/.test(texto)
        ? { fondo: "#c8312b", tinta: "#ffffff", borde: "#ffffff" }
        : { fondo: "#ffffff", tinta: "#1f1a16", borde: this.claro ? "#8a7f74" : "#ffffff" };
    const caja = { minX: -ancho / 2 - hueco, minY: -alto / 2 - hueco, maxX: ancho / 2 + hueco, maxY: alto / 2 + hueco };
    return [
      {
        anchor,
        bboxes: [{ minX: anchor.x + caja.minX - 2, minY: anchor.y + caja.minY - 2, maxX: anchor.x + caja.maxX + 2, maxY: anchor.y + caja.maxY + 2 }],
        draw: (ctx: CanvasRenderingContext2D) => {
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.roundRect(caja.minX, caja.minY, caja.maxX - caja.minX, caja.maxY - caja.minY, 3);
          ctx.fillStyle = color.fondo;
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = color.borde;
          ctx.stroke();
          ctx.font = this.fuente;
          ctx.fillStyle = color.tinta;
          ctx.textBaseline = "middle";
          ctx.fillText(texto, -ancho / 2, 0.5);
        },
        // El mismo número no se repite a menos de 300 px.
        deduplicationKey: texto,
        deduplicationDistance: 300,
      },
    ];
  }
}

/**
 * Los rótulos del mapa: los de Protomaps (ciudades, calles, mar…) y, además, lo que mira un motero:
 * - el número de la carretera (A-7, N-340, AL-3301) en su cartelito (`Cartel`): autovías desde el zoom 8 y
 *   carreteras desde el 10;
 * - las gasolineras y los miradores, con un punto y su nombre, al acercarse (zoom 13).
 */
function etiquetas(pl: MapaPropio["pl"], f: ReturnType<typeof estiloJauria>, claro: boolean) {
  const tinta = claro ? "#3b342e" : "#e7ddd2";
  const halo = claro ? "#f4f0ea" : "#17130f";
  const naranja = claro ? "#b45309" : "#f59e0b";
  const fuente = "Arial, Helvetica, sans-serif";
  const escudo = new Cartel(`700 11px ${fuente}`, claro);
  return [
    ...pl.labelRules(f, "es"),
    { dataLayer: "roads", minzoom: 8, filter: (_z: number, r: Rasgo) => preparar(r) === "highway" && r.props.__numero !== "", symbolizer: escudo },
    { dataLayer: "roads", minzoom: 10, filter: (_z: number, r: Rasgo) => preparar(r) === "major_road" && r.props.__numero !== "", symbolizer: escudo },
    {
      dataLayer: "pois",
      minzoom: 13,
      filter: (_z: number, r: Rasgo) => ["fuel", "viewpoint"].includes(preparar(r)),
      symbolizer: new pl.GroupSymbolizer([
        new pl.CircleSymbolizer({ radius: 4, fill: naranja, stroke: halo, width: 1.5 }),
        new pl.OffsetTextSymbolizer({ labelProps: ["__sitio"], font: `600 11px ${fuente}`, fill: tinta, stroke: halo, width: 2, offsetX: 6 }),
      ]),
    },
  ];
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
const ICONO_SATELITE =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l5-6 4 4 3-3 6 5"/><rect x="3" y="4" width="18" height="16" rx="2"/></svg>';
const ICONO_MAPA =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/></svg>';
export const ICONO_CERCA =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/></svg>';

/**
 * Crea un mapa con el fondo de Jauría (claro u oscuro como la app), el botón claro/oscuro y el de pantalla completa.
 * `caja` es el elemento donde va; la pantalla completa se la pone a él (clase `mapa-completo`).
 */
export function crearMapa(L: L, caja: HTMLElement, opciones: { centro: [number, number]; zoom: number }): MapaLeaflet {
  // zoomSnap de un cuarto: al encuadrar una ruta se acerca lo justo para que llene el mapa, no un nivel entero menos.
  const m = L.map(caja, { zoomControl: false, attributionControl: true, zoomSnap: 0.25, scrollWheelZoom: true }).setView(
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
  // Al recuperar la cobertura se piden otra vez los trozos del mapa que se quedaron en blanco.
  const alVolverLaRed = () => m.eachLayer((c) => "redraw" in c && typeof c.redraw === "function" && "getTileSize" in c && c.redraw());
  window.addEventListener("online", alVolverLaRed);
  m.on("unload", () => {
    vivo = false;
    window.removeEventListener("online", alVolverLaRed);
  });
  void mapaPropio().then((propio) => {
    if (!vivo) return;
    if (!propio) return conOpenStreetMap();
    try {
      const { fuente, zoomDatos, pl, estilo } = propio;
      // protomaps-leaflet construye su capa sobre el Leaflet global.
      (globalThis as unknown as { L: L }).L = L;
      const claro = !caja.classList.contains("mapa-oscuro");
      const inicial = estiloJauria(estilo, claro);
      const capa = pl.leafletLayer({
        url: fuente,
        paintRules: pintura(pl, inicial, claro),
        labelRules: etiquetas(pl, inicial, claro),
        backgroundColor: inicial.background,
        maxDataZoom: zoomDatos,
        maxZoom: 19,
        // Las pantallas de 3x pintan más del doble que las de 2x y no se nota: menos batería y más soltura.
        devicePixelRatio: Math.min(2, window.devicePixelRatio || 1),
        attribution: ATRIBUCION_PROTOMAPS,
      });
      // El relieve (sombreado del terreno del IGN) por encima del mapa y por debajo de rutas y marcadores, mezclado
      // para que solo oscurezca las laderas: se ven las sierras y los puertos sin tapar nada. En oscuro, al revés.
      const panel = m.getPane("relieve") ?? m.createPane("relieve");
      panel.style.zIndex = "250";
      panel.style.pointerEvents = "none";
      const tonoRelieve = (claro: boolean) => {
        panel.style.mixBlendMode = claro ? "multiply" : "screen";
        panel.style.filter = claro ? "" : "invert(1)";
        panel.style.opacity = claro ? "0.5" : "0.22";
      };
      tonoRelieve(claro);
      L.tileLayer(typeof fuente === "string" ? `${TESELAS_URL}/relieve/{z}/{x}/{y}.jpg` : RELIEVE_IGN, {
        pane: "relieve",
        // De cerca (calles) el relieve ya no aporta y se vería borroso: hasta el zoom 15.
        minZoom: 5,
        maxNativeZoom: 14,
        maxZoom: 15,
        attribution: ATRIBUCION_IGN,
      })
        // Con zoom a cuartos, entre cuadro y cuadro quedaba una raya clara: Leaflet suma los bordes de los cuadros
        // (`mix-blend-mode: plus-lighter`), que con la mezcla del relieve se ve. Cada cuadro se pinta normal y un píxel
        // más grande, para que se monten.
        .on("tileload", (e: import("leaflet").TileEvent) => {
          const t = e.tile;
          t.style.mixBlendMode = "normal";
          t.style.width = `${parseFloat(t.style.width) + 1}px`;
          t.style.height = `${parseFloat(t.style.height) + 1}px`;
        })
        .addTo(m);
      cambiarEstilo = (claro) => {
        tonoRelieve(claro);
        const f = estiloJauria(estilo, claro);
        capa.paintRules = pintura(pl, f, claro);
        capa.labelRules = etiquetas(pl, f, claro);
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

  // Satélite: la foto aérea del IGN en lugar del mapa (para ver cómo es un sitio antes de ir). Tapa el mapa y el
  // relieve; las rutas, los puntos y los marcadores siguen encima. Se pide al pulsar, no antes.
  let satelite: import("leaflet").TileLayer | null = null;
  boton(L, {
    titulo: "Ver la foto aérea",
    icono: ICONO_SATELITE,
    alPulsar: (b) => {
      void mapaPropio().then((propio) => {
        if (!vivo) return;
        if (!satelite) {
          const panel = m.getPane("satelite") ?? m.createPane("satelite");
          panel.style.zIndex = "260";
          panel.style.pointerEvents = "none";
          satelite = L.tileLayer(typeof propio?.fuente === "string" ? `${TESELAS_URL}/satelite/{z}/{x}/{y}.jpg` : SATELITE_IGN, {
            pane: "satelite",
            maxNativeZoom: 19,
            maxZoom: 19,
            attribution: ATRIBUCION_PNOA,
          });
        }
        const ahora = !m.hasLayer(satelite);
        if (ahora) satelite.addTo(m);
        else satelite.remove();
        b.innerHTML = ahora ? ICONO_MAPA : ICONO_SATELITE;
        b.title = ahora ? "Volver al mapa" : "Ver la foto aérea";
        b.setAttribute("aria-label", b.title);
        b.setAttribute("aria-pressed", String(ahora));
      });
    },
  }).addTo(m);
  return m;
}
