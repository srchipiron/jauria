// El dibujo del taller de Jauría: una habitación en perspectiva (isométrica) con suelo de baldosas, dos paredes, la
// pizarra con la versión, una ventana que cambia de día a noche, una moto sobre la alfombra y una mesa por agente con su
// monigote pixelado (casco del color de su mesa). Devuelve el SVG en texto y dónde queda la cabeza de cada uno, para
// poner los bocadillos encima. Lo usan /admin/taller (components/taller.tsx) y, copiado, la página «El taller de Jauría»
// de Claude. Sin dependencias: solo texto.

export type AgenteEnEscena = { id: string; corto: string; c: string; estado: string };
/** Un texto de la pared: se pinta aparte, nítido (en HTML), con la misma inclinación que la pared. */
export type Rotulo = { texto: string; x: number; y: number; tam: number; color: string; peso: number; pared: "der" | "izq" };
export type Escena = { svg: string; cabezas: Record<string, [number, number]>; etiquetas: Record<string, [number, number]>; rotulos: Rotulo[]; velo?: Velo };
/** La luz de la sala por capas (de noche, oscuro y unos charcos de luz sobre las mesas): la pone el lienzo encima. */
export type Velo = { color: string; opacidad: number; luces: [number, number][]; luzOpacidad: number };

const ANCHO = 900;
const ALTO = 580;
const OX = 420;
const OY = 200;
const FONDO_X = 13;
const FONDO_Y = 11; // una baldosa más de fondo desde que caben ocho mesas
const PARED = 170;

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

function iso(x: number, y: number, z = 0): [number, number] {
  return [OX + (x - y) * 30, OY + (x + y) * 15 - z];
}
const pts = (...p: [number, number][]) => p.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

function caja(x: number, y: number, z: number, w: number, d: number, h: number, arriba: string, izq: string, der: string) {
  const borde = `stroke="#1b1410" stroke-width="1.6" stroke-linejoin="round"`;
  return `<polygon points="${pts(iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h))}" fill="${izq}" ${borde}/>
  <polygon points="${pts(iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h))}" fill="${der}" ${borde}/>
  <polygon points="${pts(iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h))}" fill="${arriba}" ${borde}/>
  <polyline points="${pts(iso(x + 0.06, y + d - 0.06, z + h), iso(x + w - 0.06, y + d - 0.06, z + h), iso(x + w - 0.06, y + 0.06, z + h))}" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.4"/>`;
}

// Textos de las paredes: se apuntan aquí y la pantalla los pone encima del dibujo, nítidos.
let rotulos: Rotulo[] = [];
const enParedDerecha = (x: number, z: number, texto: string, tam: number, color: string, peso = 800) => {
  const [a, b] = iso(x, 0, z);
  rotulos.push({ texto, x: (a / ANCHO) * 100, y: (b / ALTO) * 100, tam, color, peso, pared: "der" });
  return "";
};
const enParedIzquierda = (y: number, z: number, texto: string, tam: number, color: string) => {
  const [a, b] = iso(0, y, z);
  rotulos.push({ texto, x: (a / ANCHO) * 100, y: (b / ALTO) * 100, tam, color, peso: 800, pared: "izq" });
  return "";
};

// Cómo es cada uno: pelo, color de pelo y algún detalle (gafas, cascos de música). Personajes propios del taller.
/** Un color hecho más oscuro (f < 1) o más claro (f > 1). */
const oscuro = (hex: string, f: number) => {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, "0")).join("")}`;
};

// Cada uno se distingue por algo más que su color: ropa, tono de piel y sus detalles.
type Estilo = {
  pelo: "corto" | "coleta" | "rizos" | "gorra" | "obra" | "mono" | "calvo" | "melena";
  color: string;
  piel?: string;
  gafas?: boolean;
  cascos?: boolean;
  barba?: boolean;
  bigote?: boolean;
  ojeras?: boolean;
  /** Lo que lleva puesto encima: mono de mecánico, chaqueta de punto, sudadera con capucha, mangas remangadas,
   * blusa con cuello o chaleco reflectante. */
  ropa?: "mono" | "rebeca" | "sudadera" | "remangada" | "blusa" | "chaleco";
  collar?: boolean;
  pendientes?: boolean;
  lapiz?: boolean;
  gafasArriba?: boolean;
  panuelo?: boolean;
};
const ESTILOS: Record<string, Estilo> = {
  // Juanjo: el jefe del taller, con su mono de mecánico, la llave inglesa en el bolsillo y bigote.
  jefe: { pelo: "gorra", color: "#3a2416", piel: "#e8b48c", bigote: true, ropa: "mono" },
  // Vicenta: la supervisora, moño gris, gafas con cadenita, chaqueta de punto y collar.
  supervisor: { pelo: "mono", color: "#a7a7b0", gafas: true, ropa: "rebeca", collar: true },
  // Nico: el de noche, sudadera con capucha, cascos y ojeras de trasnochar.
  nocturno: { pelo: "corto", color: "#15120e", piel: "#c98d63", cascos: true, ojeras: true, ropa: "sudadera" },
  // Toñi: la del día, pañuelo de lunares en la cabeza y las mangas remangadas, lista para arreglar.
  dia: { pelo: "coleta", color: "#7a4a24", panuelo: true, ropa: "remangada" },
  // Dominga: la del domingo, rizos, gafas de leer subidas a la cabeza, pendientes y rebeca.
  domingo: { pelo: "rizos", color: "#4a2a18", piel: "#a8714c", gafasArriba: true, pendientes: true, ropa: "rebeca" },
  // Esther: la de las cifras, media melena con flequillo, gafas, blusa con cuello y el lápiz en la oreja.
  metricas: { pelo: "melena", color: "#e2b45a", piel: "#f5d0b0", gafas: true, ropa: "blusa", lapiz: true },
  // La cuadrilla: casco de obra, chaleco reflectante y barba de tres días.
  ayudantes: { pelo: "obra", color: "#5a3a22", piel: "#d9a27c", barba: true, ropa: "chaleco" },
  // Puri: la de publicar, coleta pelirroja, gafas y blusa; la que pone orden en lo que sale.
  publicador: { pelo: "coleta", color: "#a33a2a", piel: "#f2c7a0", gafas: true, ropa: "blusa", pendientes: true },
  // Toni: el que intenta romperlo todo, sudadera oscura con capucha, barba de tres días y gafas de pirata informático.
  rompedor: { pelo: "corto", color: "#2a1a14", piel: "#d9a27c", ropa: "sudadera", barba: true, gafas: true },
  // Remedios: la que mejora a los agentes, rizos, gafas subidas a la cabeza, blusa y el lápiz en la oreja.
  mejora: { pelo: "rizos", color: "#6b3a1e", piel: "#e8b48c", gafasArriba: true, ropa: "blusa", lapiz: true, pendientes: true },
  // Consuelo: la de contrataciones, media melena oscura, blusa y pendientes; seria pero maja.
  personal: { pelo: "melena", color: "#2a1a14", piel: "#e8b48c", ropa: "blusa", pendientes: true, collar: true },
  // Paco: el de captar clubes y el estreno, gorra de feria, barba y chaleco de calle; siempre a punto de salir a pregonar.
  pregones: { pelo: "gorra", color: "#5a3a22", piel: "#c98d63", barba: true, ropa: "chaleco" },
  reche: { pelo: "calvo", color: "#3a2a1e", barba: true },
};
/** Quien se contrate sin estilo propio: uno sacado de su nombre, para que no sean todos iguales. */
function estiloDe(id: string): Estilo {
  if (ESTILOS[id]) return ESTILOS[id]!;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pelos: Estilo["pelo"][] = ["corto", "coleta", "rizos", "melena", "gorra"];
  const colores = ["#3a2416", "#15120e", "#7a4a24", "#e2b45a", "#a33a2a"];
  const pieles = ["#f2c7a0", "#e8b48c", "#c98d63", "#a8714c"];
  const ropas: NonNullable<Estilo["ropa"]>[] = ["mono", "rebeca", "sudadera", "remangada", "blusa", "chaleco"];
  return { pelo: pelos[h % 5]!, color: colores[(h >> 3) % 5]!, piel: pieles[(h >> 6) % 4], ropa: ropas[(h >> 9) % 6], gafas: (h >> 12) % 3 === 0, barba: (h >> 14) % 4 === 0 };
}

/** La silla de oficina: respaldo, asiento, columna y patas con ruedas en el suelo. */
function silla(px: number, py: number) {
  const O = "#1b1410";
  const pata = (dx: number, dy: number) => `<line x1="${px}" y1="${py - 5}" x2="${px + dx}" y2="${py - 5 + dy}" stroke="${O}" stroke-width="3"/><circle cx="${px + dx}" cy="${py - 4 + dy}" r="2" fill="${O}"/>`;
  return `${pata(-11, 3)}${pata(11, 3)}${pata(-6, -3)}${pata(6, -3)}
    <rect x="${px - 2}" y="${py - 22}" width="4" height="17" fill="#6b737c" stroke="${O}" stroke-width="1"/>
    <rect x="${px - 14}" y="${py - 64}" width="28" height="38" rx="3" fill="#3b3b46" stroke="${O}" stroke-width="1.5"/>
    <rect x="${px - 11}" y="${py - 61}" width="22" height="3" fill="#ffffff" opacity=".15"/>
    <rect x="${px - 15}" y="${py - 27}" width="30" height="7" rx="2" fill="#4a4a57" stroke="${O}" stroke-width="1.5"/>`;
}

export function monigote(px: number, py: number, c: string, estado: string, hablando: boolean, fotograma = 0, id = "", conSilla = true, brazoDerecho = true) {
  const e = estiloDe(id);
  const O = "#1b1410";
  const piel = e.piel ?? "#f2c7a0";
  const sombraPiel = e.piel ? oscuro(e.piel, 0.85) : "#d9a27c";
  // Los fotogramas van a ~9 por segundo; los gestos cambian cada dos (teclear, humo, boca).
  const par = Math.floor(fotograma / 2) % 2 === 1;
  const dormido = estado === "durmiendo";
  const cd = dormido ? 6 : 0; // la cabeza cae un poco al dormir
  const brazo = estado === "trabajando" && par ? -2 : 0;
  const hy = py - 78 + cd; // arriba de la cabeza

  const pelo = (() => {
    const base = `<path d="M${px - 11} ${hy + 10} V${hy + 3} Q${px - 11} ${hy - 3} ${px} ${hy - 3} Q${px + 11} ${hy - 3} ${px + 11} ${hy + 3} V${hy + 7} H${px - 4} V${hy + 10} Z" fill="${e.color}" stroke="${O}" stroke-width="1.5"/>
      <rect x="${px - 11}" y="${hy + 3}" width="4" height="12" fill="${e.color}" stroke="${O}" stroke-width="1.2"/>`;
    switch (e.pelo) {
      case "gorra":
        return `${base}<path d="M${px - 12} ${hy + 5} Q${px - 12} ${hy - 5} ${px} ${hy - 5} Q${px + 12} ${hy - 5} ${px + 12} ${hy + 5} Z" fill="${c}" stroke="${O}" stroke-width="1.5"/>
          <rect x="${px + 7}" y="${hy + 2}" width="10" height="4" rx="1" fill="${c}" stroke="${O}" stroke-width="1.3"/>
          <rect x="${px - 8}" y="${hy - 2}" width="6" height="2" fill="#fff" opacity=".45"/>`;
      case "obra":
        return `${base}<path d="M${px - 11} ${hy + 6} Q${px - 11} ${hy - 7} ${px} ${hy - 7} Q${px + 11} ${hy - 7} ${px + 11} ${hy + 6} Z" fill="#ffd23f" stroke="${O}" stroke-width="1.5"/>
          <rect x="${px - 14}" y="${hy + 4}" width="28" height="4" rx="1.5" fill="#ffd23f" stroke="${O}" stroke-width="1.3"/>
          <rect x="${px - 1.5}" y="${hy - 6}" width="3" height="10" fill="#e0b020"/>`;
      case "coleta":
        return `${base}<ellipse cx="${px + 13}" cy="${hy + 10}" rx="4.5" ry="7" fill="${e.color}" stroke="${O}" stroke-width="1.4"/>
          <rect x="${px + 9}" y="${hy + 4}" width="4" height="3" fill="#ff5c7a" stroke="${O}" stroke-width="1"/>`;
      case "rizos":
        return [-9, -3, 3, 9].map((d) => `<circle cx="${px + d}" cy="${hy + 1}" r="5" fill="${e.color}" stroke="${O}" stroke-width="1.3"/>`).join("") +
          `<circle cx="${px - 11}" cy="${hy + 8}" r="4.5" fill="${e.color}" stroke="${O}" stroke-width="1.3"/><circle cx="${px + 11}" cy="${hy + 8}" r="4.5" fill="${e.color}" stroke="${O}" stroke-width="1.3"/>`;
      case "calvo":
        // Medio calvo: pelo solo por los lados y por detrás, y la coronilla brillando.
        return `<rect x="${px - 10.5}" y="${hy + 8}" width="3" height="4" fill="${e.color}"/>
          <rect x="${px + 7.5}" y="${hy + 8}" width="3" height="4" fill="${e.color}"/>
          <rect x="${px - 5}" y="${hy + 4}" width="6" height="2" fill="#fff" opacity=".7"/><rect x="${px - 6}" y="${hy + 6}" width="2" height="2" fill="#fff" opacity=".5"/>`;
      case "mono":
        return `${base}<circle cx="${px + 2}" cy="${hy - 6}" r="5.5" fill="${e.color}" stroke="${O}" stroke-width="1.4"/>`;
      case "melena":
        // Media melena hasta los hombros, con flequillo recto.
        return `<path d="M${px - 13} ${hy + 22} V${hy + 4} Q${px - 13} ${hy - 4} ${px} ${hy - 4} Q${px + 13} ${hy - 4} ${px + 13} ${hy + 4} V${hy + 22} H${px + 9} V${hy + 8} H${px - 9} V${hy + 22} Z" fill="${e.color}" stroke="${O}" stroke-width="1.5"/>
          <rect x="${px - 9}" y="${hy + 3}" width="18" height="5" fill="${e.color}"/><path d="M${px - 9} ${hy + 8} H${px + 9}" stroke="${O}" stroke-width="1"/>`;
      default:
        return base;
    }
  })();

  const parpadea = !dormido && (Math.floor(fotograma / 2) + id.length * 3) % 17 === 0;
  const ojos = dormido || parpadea
    ? `<rect x="${px - 6}" y="${hy + 13}" width="4" height="1.6" fill="${O}"/><rect x="${px + 2}" y="${hy + 13}" width="4" height="1.6" fill="${O}"/>`
    : `<rect x="${px - 5.5}" y="${hy + 11}" width="2.6" height="4" fill="${O}"/><rect x="${px + 2.5}" y="${hy + 11}" width="2.6" height="4" fill="${O}"/>
       <rect x="${px - 5}" y="${hy + 11.5}" width="1" height="1" fill="#fff"/><rect x="${px + 3}" y="${hy + 11.5}" width="1" height="1" fill="#fff"/>`;
  const gafas = e.gafas
    ? `<rect x="${px - 8}" y="${hy + 10}" width="7" height="6" fill="none" stroke="${O}" stroke-width="1.4"/><rect x="${px + 1}" y="${hy + 10}" width="7" height="6" fill="none" stroke="${O}" stroke-width="1.4"/><line x1="${px - 1}" y1="${hy + 12}" x2="${px + 1}" y2="${hy + 12}" stroke="${O}" stroke-width="1.2"/>`
    : "";
  const cascos = e.cascos
    ? `<path d="M${px - 12} ${hy + 12} Q${px - 12} ${hy - 6} ${px} ${hy - 6} Q${px + 12} ${hy - 6} ${px + 12} ${hy + 12}" fill="none" stroke="#5aa9ff" stroke-width="2.5"/>
       <rect x="${px - 15}" y="${hy + 9}" width="5" height="9" rx="2" fill="#5aa9ff" stroke="${O}" stroke-width="1.2"/><rect x="${px + 10}" y="${hy + 9}" width="5" height="9" rx="2" fill="#5aa9ff" stroke="${O}" stroke-width="1.2"/>`
    : "";
  const bigote = e.bigote ? `<rect x="${px - 5}" y="${hy + 15.5}" width="10" height="2.4" rx="1" fill="${e.color}" stroke="${O}" stroke-width=".6"/>` : "";
  const ojeras = e.ojeras && !dormido ? `<rect x="${px - 6}" y="${hy + 15.5}" width="4" height="1.2" fill="#7a4a6a" opacity=".55"/><rect x="${px + 2}" y="${hy + 15.5}" width="4" height="1.2" fill="#7a4a6a" opacity=".55"/>` : "";
  const panuelo = e.panuelo
    ? `<path d="M${px - 12} ${hy + 6} Q${px - 12} ${hy - 5} ${px} ${hy - 5} Q${px + 12} ${hy - 5} ${px + 12} ${hy + 6} Z" fill="#d0362a" stroke="${O}" stroke-width="1.4"/>
       ${[[-6, 0], [1, -2], [6, 2], [-2, 3]].map(([dx, dy]) => `<rect x="${px + dx!}" y="${hy + dy!}" width="2" height="2" fill="#fff"/>`).join("")}
       <path d="M${px + 3} ${hy - 4} l3 -5 l3 4 Z" fill="#d0362a" stroke="${O}" stroke-width="1"/>`
    : "";
  const gafasArriba = e.gafasArriba
    ? `<rect x="${px - 8}" y="${hy - 3}" width="6.5" height="4.5" fill="#bfe3ff" fill-opacity=".5" stroke="${O}" stroke-width="1.2"/><rect x="${px + 1.5}" y="${hy - 3}" width="6.5" height="4.5" fill="#bfe3ff" fill-opacity=".5" stroke="${O}" stroke-width="1.2"/>`
    : "";
  const pendientes = e.pendientes ? `<circle cx="${px - 11}" cy="${hy + 18}" r="1.8" fill="#ffd23f" stroke="${O}" stroke-width=".7"/>` : "";
  const lapiz = e.lapiz ? `<rect x="${px - 15}" y="${hy + 7}" width="2.2" height="9" fill="#ffd23f" stroke="${O}" stroke-width=".7" transform="rotate(-25 ${px - 14} ${hy + 11})"/>` : "";
  const cadenita = e.collar && e.gafas ? `<path d="M${px - 8} ${hy + 15} Q${px - 11} ${hy + 22} ${px - 8} ${hy + 25}" stroke="#ffd23f" stroke-width=".8" fill="none"/>` : "";
  // La ropa: encima del cuerpo, con lo que la distingue.
  const ropa = (() => {
    const T = py - 52; // hombros
    switch (e.ropa) {
      case "mono":
        return `<path d="M${px - 7} ${T + 1} V${py - 24} M${px + 7} ${T + 1} V${py - 24}" stroke="${oscuro(c, 0.7)}" stroke-width="2.4"/>
          <rect x="${px - 8}" y="${T + 9}" width="16" height="8" fill="${oscuro(c, 0.85)}" stroke="${O}" stroke-width="1"/>
          <rect x="${px + 2}" y="${T + 5}" width="2" height="7" fill="#9aa3ad" stroke="${O}" stroke-width=".6"/><rect x="${px + 0.8}" y="${T + 3.5}" width="4.4" height="3" fill="#9aa3ad" stroke="${O}" stroke-width=".6"/>
          <rect x="${px - 11}" y="${py - 30}" width="22" height="3" fill="${oscuro(c, 0.7)}"/>`;
      case "rebeca":
        return `<path d="M${px} ${T + 4} V${py - 24}" stroke="${O}" stroke-width="1.2"/>
          ${[T + 9, T + 15, T + 21].map((yy) => `<circle cx="${px - 2.5}" cy="${yy}" r="1.2" fill="#f4ecdc" stroke="${O}" stroke-width=".5"/>`).join("")}
          <path d="M${px - 4} ${T} L${px} ${T + 6} L${px + 4} ${T}" fill="#f4ecdc" stroke="${O}" stroke-width="1"/>
          ${e.collar ? [-3, -1.5, 0, 1.5, 3].map((dx) => `<circle cx="${px + dx}" cy="${T + 2 + Math.abs(dx) * -0.4 + 1.6}" r="1" fill="#fff" stroke="${O}" stroke-width=".4"/>`).join("") : ""}`;
      case "sudadera":
        return `<path d="M${px - 9} ${T + 1} Q${px} ${T - 5} ${px + 9} ${T + 1} Q${px} ${T + 4} ${px - 9} ${T + 1} Z" fill="${oscuro(c, 0.8)}" stroke="${O}" stroke-width="1.2"/>
          <path d="M${px - 2} ${T + 3} V${T + 11} M${px + 2} ${T + 3} V${T + 10}" stroke="#f4ecdc" stroke-width="1.2"/>
          <rect x="${px - 7}" y="${py - 34}" width="14" height="7" rx="2" fill="${oscuro(c, 0.85)}" stroke="${O}" stroke-width=".9"/>`;
      case "blusa":
        return `<path d="M${px - 6} ${T} L${px} ${T + 6} L${px + 6} ${T} L${px + 3} ${T + 5} L${px} ${T + 6} L${px - 3} ${T + 5} Z" fill="#ffffff" stroke="${O}" stroke-width="1"/>
          <circle cx="${px}" cy="${T + 12}" r="1" fill="#ffffff"/><circle cx="${px}" cy="${T + 18}" r="1" fill="#ffffff"/>`;
      case "chaleco":
        return `<path d="M${px - 12} ${T + 3} V${py - 24} H${px - 3} V${T + 4} Z M${px + 12} ${T + 3} V${py - 24} H${px + 3} V${T + 4} Z" fill="#c6f53f" stroke="${O}" stroke-width="1.1"/>
          <rect x="${px - 12}" y="${py - 36}" width="9" height="3" fill="#e8eef2"/><rect x="${px + 3}" y="${py - 36}" width="9" height="3" fill="#e8eef2"/>`;
      default:
        return "";
    }
  })();
  const remangada = e.ropa === "remangada"
    ? `<rect x="${px - 17}" y="${py - 39}" width="7" height="7" fill="${piel}" stroke="${O}" stroke-width="1"/><rect x="${px - 17.5}" y="${py - 41}" width="8" height="3" rx="1" fill="${oscuro(c, 0.8)}" stroke="${O}" stroke-width=".8"/>
       <rect x="${px + 10}" y="${py - 39}" width="7" height="7" fill="${sombraPiel}" stroke="${O}" stroke-width="1"/><rect x="${px + 9.5}" y="${py - 41}" width="8" height="3" rx="1" fill="${oscuro(c, 0.8)}" stroke="${O}" stroke-width=".8"/>`
    : "";
  const barba = e.barba
    ? `<rect x="${px - 5}" y="${hy + 16}" width="10" height="2" fill="${e.color}"/><rect x="${px - 4}" y="${hy + 20}" width="8" height="3" rx="1" fill="${e.color}" opacity=".8"/>`
    : "";
  const boca = hablando && par
    ? `<rect x="${px - 2.5}" y="${hy + 17}" width="5" height="3.5" fill="#8a2b1d"/>`
    : `<rect x="${px - 2}" y="${hy + 18}" width="4" height="1.4" fill="#8a2b1d"/>`;
  const taza =
    estado === "esperando"
      ? `<rect x="${px + 12}" y="${py - 44}" width="7" height="8" fill="#f4ecdc" stroke="${O}" stroke-width="1"/>
         <path d="M${px + 14} ${py - 47 - (par ? 3 : 0)} q-2 -4 1 -8 M${px + 17} ${py - 47 - (par ? 0 : 3)} q-2 -4 1 -8" stroke="#f4ecdc" stroke-width="1.4" fill="none"/>`
      : "";
  const zetas = dormido
    ? `<text x="${px + 12 + (par ? 2 : 0)}" y="${hy - 2 - (par ? 4 : 0)}" font-size="15" font-weight="800" fill="#e8e1d4" stroke="${O}" stroke-width="2" paint-order="stroke">Z</text><text x="${px + 21 - (par ? 2 : 0)}" y="${hy - 14 - (par ? 0 : 4)}" font-size="11" font-weight="800" fill="#e8e1d4" stroke="${O}" stroke-width="2" paint-order="stroke">z</text>`
    : "";

  return `<g>
    ${conSilla ? silla(px, py) : ""}
    <path d="M${px - 12} ${py - 24} V${py - 46} Q${px - 12} ${py - 52} ${px - 6} ${py - 52} H${px + 6} Q${px + 12} ${py - 52} ${px + 12} ${py - 46} V${py - 24} Z" fill="${c}" stroke="${O}" stroke-width="1.5"/>
    <path d="M${px + 3} ${py - 51} H${px + 6} Q${px + 11} ${py - 51} ${px + 11} ${py - 46} V${py - 25} H${px + 3} Z" fill="#000" opacity=".2"/>
    <path d="M${px - 4} ${py - 52} L${px} ${py - 47} L${px + 4} ${py - 52}" fill="#fff" opacity=".55" stroke="${O}" stroke-width="1"/>
    <g transform="translate(0 ${brazo})">
      <rect x="${px - 17}" y="${py - 49}" width="7" height="18" rx="2" fill="${c}" stroke="${O}" stroke-width="1.3"/>
      <rect x="${px - 17}" y="${py - 33}" width="7" height="5" rx="1.5" fill="${piel}" stroke="${O}" stroke-width="1.1"/>
      ${brazoDerecho ? `<rect x="${px + 10}" y="${py - 49}" width="7" height="18" rx="2" fill="${c}" stroke="${O}" stroke-width="1.3"/>
      <rect x="${px + 10}" y="${py - 49}" width="7" height="18" rx="2" fill="#000" opacity=".2"/>
      <rect x="${px + 10}" y="${py - 33}" width="7" height="5" rx="1.5" fill="${sombraPiel}" stroke="${O}" stroke-width="1.1"/>` : ""}
      ${remangada}
    </g>
    ${ropa}
    <rect x="${px - 3}" y="${py - 57 + cd}" width="6" height="6" fill="${sombraPiel}"/>
    <rect x="${px - 10}" y="${hy + 2}" width="20" height="21" rx="4" fill="${piel}" stroke="${O}" stroke-width="1.5"/>
    <rect x="${px + 4}" y="${hy + 4}" width="5" height="17" rx="2" fill="${sombraPiel}" opacity=".7"/>
    <rect x="${px - 12}" y="${hy + 11}" width="3" height="5" rx="1" fill="${piel}" stroke="${O}" stroke-width="1"/>
    ${pelo}${panuelo}${gafasArriba}${ojos}${ojeras}${gafas}${cadenita}${cascos}${barba}${bigote}${boca}${pendientes}${lapiz}${taza}
  </g>${zetas}`;
}

/** Las cosas de cada mesa, según quién la usa. x, y: la esquina de la mesa; z = 26, el tablero. */
function cosasDeLaMesa(id: string, x: number, y: number, fot: number) {
  const O = "#1b1410";
  const Z = 26;
  const p = (dx: number, dy: number, dz = 0) => iso(x + dx, y + dy, Z + dz);
  const taza = (dx: number, dy: number, color: string, letras = "") => {
    const [a, b] = p(dx, dy);
    return `<rect x="${a - 4}" y="${b - 9}" width="8" height="9" rx="1" fill="${color}" stroke="${O}" stroke-width="1"/><path d="M${a + 4} ${b - 7} q3 0 3 3 q0 3 -3 3" stroke="${O}" stroke-width="1" fill="none"/>${letras ? `<rect x="${a - 3}" y="${b - 6}" width="6" height="2" fill="#fff" opacity=".8"/>` : ""}`;
  };
  const papeles = (dx: number, dy: number, n: number) =>
    Array.from({ length: n }, (_, k) => `<polygon points="${pts(p(dx, dy, k * 1.5), p(dx + 0.32, dy, k * 1.5), p(dx + 0.32, dy + 0.28, k * 1.5), p(dx, dy + 0.28, k * 1.5))}" fill="${k % 2 ? "#f4ecdc" : "#ffffff"}" stroke="${O}" stroke-width=".6"/>`).join("");
  const planta = (dx: number, dy: number, color: string) => {
    const [a, b] = p(dx, dy);
    return `<rect x="${a - 4}" y="${b - 7}" width="8" height="7" fill="#b5651d" stroke="${O}" stroke-width="1"/><ellipse cx="${a}" cy="${b - 11}" rx="6" ry="6" fill="${color}" stroke="${O}" stroke-width="1"/>`;
  };
  switch (id) {
    case "jefe": {
      const [a, b] = p(1.75, 0.55, 2);
      return `${papeles(1.45, 0.4, 4)}${taza(0.25, 0.6, "#ff7a1a", "JEFE")}
        <rect x="${a - 3}" y="${b - 14}" width="6" height="5" fill="#ffd23f" stroke="${O}" stroke-width="1"/><rect x="${a - 1}" y="${b - 9}" width="2" height="5" fill="#ffd23f"/><rect x="${a - 4}" y="${b - 4}" width="8" height="3" fill="#8a5a34" stroke="${O}" stroke-width=".8"/>`;
    }
    case "publicador": {
      // Puri: un sello de «PUBLICADO», una bandeja de entrada con peticiones y un cohete de juguete.
      const [a, b] = p(1.6, 0.55);
      const [c, d] = p(0.3, 0.6);
      return `<rect x="${a - 7}" y="${b - 7}" width="14" height="7" fill="#e63946" stroke="${O}" stroke-width="1"/><rect x="${a - 6}" y="${b - 10}" width="12" height="3" fill="#ffffff" stroke="${O}" stroke-width=".7"/><rect x="${a - 6}" y="${b - 12.5}" width="12" height="2.5" fill="#f4ecdc" stroke="${O}" stroke-width=".6"/>
        <rect x="${c - 2}" y="${d - 9}" width="4" height="6" rx="1" fill="#3a3129" stroke="${O}" stroke-width=".8"/><rect x="${c - 4}" y="${d - 3}" width="8" height="3" fill="#6fd49a" stroke="${O}" stroke-width=".8"/>`;
    }
    case "rompedor": {
      // Toni: un martillo, una ganzúa y una lista de trampas con muchas tachaduras.
      const [a, b] = p(1.6, 0.55);
      const [c, d] = p(0.3, 0.6);
      return `<rect x="${a - 6}" y="${b - 9}" width="12" height="9" fill="#ffffff" stroke="${O}" stroke-width=".8"/>${[0, 1, 2].map((k) => `<line x1="${a - 4}" y1="${b - 7 + k * 2.6}" x2="${a + 4}" y2="${b - 7 + k * 2.6}" stroke="#d0362a" stroke-width="1"/>`).join("")}
        <rect x="${c - 1}" y="${d - 10}" width="2.4" height="9" fill="#8a5a34" stroke="${O}" stroke-width=".7"/><rect x="${c - 4}" y="${d - 12}" width="8" height="3.5" fill="#6b737c" stroke="${O}" stroke-width=".8"/>`;
    }
    case "mejora": {
      // Remedios: una gráfica que sube y una bombilla (ideas para que los demás trabajen mejor).
      const [a, b] = p(1.6, 0.55);
      const [c, d] = p(0.3, 0.6);
      return `<rect x="${a - 8}" y="${b - 11}" width="16" height="11" fill="#ffffff" stroke="${O}" stroke-width="1"/><polyline points="${a - 6},${b - 3} ${a - 2},${b - 5} ${a + 1},${b - 4} ${a + 6},${b - 9}" fill="none" stroke="#17a34a" stroke-width="1.6"/>
        <circle cx="${c}" cy="${d - 11}" r="4.5" fill="#ffe680" stroke="${O}" stroke-width="1"/><rect x="${c - 2}" y="${d - 7}" width="4" height="4" fill="#9aa3ad" stroke="${O}" stroke-width=".7"/>`;
    }
    case "personal": {
      // Consuelo: carpeta de fichas de personal, un sello de «CONTRATADO» y un tarjetero.
      const [a, b] = p(1.55, 0.55);
      const [c, d] = p(0.3, 0.6);
      return `<rect x="${a - 7}" y="${b - 6}" width="14" height="6" fill="#e86ad8" stroke="${O}" stroke-width="1"/><rect x="${a - 6}" y="${b - 9}" width="12" height="3" fill="#f4ecdc" stroke="${O}" stroke-width=".7"/>
        <rect x="${c - 3}" y="${d - 8}" width="6" height="5" fill="#3a3129" stroke="${O}" stroke-width=".8"/><rect x="${c - 4}" y="${d - 3}" width="8" height="3" fill="#d0362a" stroke="${O}" stroke-width=".8"/>`;
    }
    case "supervisor": {
      const [a, b] = p(1.6, 0.6);
      return `${planta(0.25, 0.55, "#4fa95b")}
        <rect x="${a - 6}" y="${b - 12}" width="12" height="14" fill="#a8703f" stroke="${O}" stroke-width="1"/><rect x="${a - 4.5}" y="${b - 9}" width="9" height="10" fill="#fff"/>
        ${[0, 1, 2].map((k) => `<line x1="${a - 3}" y1="${b - 7 + k * 3}" x2="${a + 3}" y2="${b - 7 + k * 3}" stroke="#5aa9ff" stroke-width="1"/>`).join("")}<rect x="${a - 2}" y="${b - 13}" width="4" height="3" fill="#9aa3ad" stroke="${O}" stroke-width=".6"/>`;
    }
    case "nocturno": {
      const [a, b] = p(1.6, 0.55);
      const [c, d] = p(0.25, 0.5);
      return `${[0, 1].map((k) => `<rect x="${a - 6 + k * 6}" y="${b - 10}" width="5" height="10" rx="1" fill="${k ? "#6fd49a" : "#5aa9ff"}" stroke="${O}" stroke-width="1"/>`).join("")}
        <rect x="${c - 2}" y="${d - 14}" width="4" height="14" fill="#3a3129"/><circle cx="${c}" cy="${d - 16}" r="5" fill="#fff3b0" stroke="${O}" stroke-width="1"/><circle cx="${c + 2}" cy="${d - 17}" r="4" fill="#3a3129"/>`;
    }
    case "dia": {
      const notas = ["#ffd23f", "#ff5c7a", "#6fd49a", "#5aa9ff"]
        .map((col, k) => `<polygon points="${pts(p(1.45 + (k % 2) * 0.22, 0.4 + Math.floor(k / 2) * 0.22), p(1.62 + (k % 2) * 0.22, 0.4 + Math.floor(k / 2) * 0.22), p(1.62 + (k % 2) * 0.22, 0.57 + Math.floor(k / 2) * 0.22), p(1.45 + (k % 2) * 0.22, 0.57 + Math.floor(k / 2) * 0.22))}" fill="${col}" stroke="${O}" stroke-width=".6"/>`)
        .join("");
      const [a, b] = p(0.25, 0.55);
      return `${notas}<rect x="${a - 3}" y="${b - 7}" width="6" height="7" fill="#3a8fd0" stroke="${O}" stroke-width="1"/><line x1="${a}" y1="${b - 7}" x2="${a}" y2="${b - 17}" stroke="#3f8f4a" stroke-width="2"/>
        <circle cx="${a}" cy="${b - 19}" r="5" fill="#ffd23f" stroke="${O}" stroke-width="1"/><circle cx="${a}" cy="${b - 19}" r="2" fill="#7a4a24"/>`;
    }
    case "domingo": {
      const [a, b] = p(0.3, 0.6);
      const [c, d] = p(1.7, 0.55);
      return `<polygon points="${pts(p(1.4, 0.35), p(1.95, 0.35), p(1.95, 0.8), p(1.4, 0.8))}" fill="#e8e1d4" stroke="${O}" stroke-width=".8"/>
        ${[0, 1, 2].map((k) => `<line x1="${iso(x + 1.48, y + 0.45 + k * 0.1, Z)[0]}" y1="${iso(x + 1.48, y + 0.45 + k * 0.1, Z)[1]}" x2="${iso(x + 1.88, y + 0.45 + k * 0.1, Z)[0]}" y2="${iso(x + 1.88, y + 0.45 + k * 0.1, Z)[1]}" stroke="#7d8794" stroke-width="1"/>`).join("")}
        <ellipse cx="${a}" cy="${b - 3}" rx="8" ry="4" fill="#fff" stroke="${O}" stroke-width="1"/><path d="M${a - 5} ${b - 4} q5 -7 10 0 z" fill="#e0a050" stroke="${O}" stroke-width="1"/>
        <rect x="${c - 3}" y="${d - 18}" width="6" height="2" fill="#b48cff"/>`;
    }
    case "metricas": {
      const [a, b] = p(0.3, 0.5);
      const barras = [6, 10, 7, 13].map((h, k) => `<rect x="${a - 7 + k * 4}" y="${b - 6 - h}" width="3" height="${h}" fill="${k === 3 ? "#6fd49a" : "#9adfb8"}"/>`).join("");
      const [c, d] = p(1.7, 0.6);
      return `<rect x="${a - 9}" y="${b - 22}" width="18" height="17" fill="#1b1b22" stroke="${O}" stroke-width="1.2"/>${barras}<rect x="${a - 1}" y="${b - 5}" width="2" height="5" fill="#3a3129"/>
        <rect x="${c - 5}" y="${d - 8}" width="10" height="9" rx="1" fill="#3a3a44" stroke="${O}" stroke-width="1"/><rect x="${c - 3.5}" y="${d - 6.5}" width="7" height="2.5" fill="#9adfb8"/>`;
    }
    case "pregones": {
      // Paco: un megáfono para pregonar Jauría y un montón de folletos para dejar en los clubes.
      const [a, b] = p(0.35, 0.55, 3);
      const folletos = Array.from({ length: 5 }, (_, k) => `<polygon points="${pts(p(1.42, 0.38, k * 1.6), p(1.82, 0.38, k * 1.6), p(1.82, 0.72, k * 1.6), p(1.42, 0.72, k * 1.6))}" fill="${k % 2 ? "#f4a261" : "#ffffff"}" stroke="${O}" stroke-width=".6"/>`).join("");
      return `${folletos}
        <path d="M${a - 6} ${b - 4} L${a + 4} ${b - 9} L${a + 4} ${b + 3} Z" fill="#f4a261" stroke="${O}" stroke-width="1"/>
        <ellipse cx="${a + 4}" cy="${b - 3}" rx="2.5" ry="6" fill="#ffffff" stroke="${O}" stroke-width="1"/>
        <rect x="${a - 9}" y="${b - 6}" width="4" height="4" fill="#3a3129" stroke="${O}" stroke-width=".8"/><rect x="${a - 8}" y="${b - 2}" width="2.4" height="5" fill="#3a3129" stroke="${O}" stroke-width=".7"/>`;
    }
    case "ayudantes": {
      const [a, b] = p(0.3, 0.55);
      const [c, d] = p(1.7, 0.55);
      return `<rect x="${a - 8}" y="${b - 8}" width="16" height="8" fill="#e8402a" stroke="${O}" stroke-width="1"/><path d="M${a - 4} ${b - 8} v-3 h8 v3" fill="none" stroke="${O}" stroke-width="1.4"/>
        <path d="M${c - 7} ${d - 1} q0 -11 7 -11 q7 0 7 11 z" fill="#ffd23f" stroke="${O}" stroke-width="1"/><rect x="${c - 9}" y="${d - 2}" width="18" height="3" fill="#ffd23f" stroke="${O}" stroke-width=".8"/>
        <path d="M${a + 10} ${b - 3} l9 -4" stroke="#9aa3ad" stroke-width="2.5" stroke-linecap="round"/>`;
    }
    default:
      return papeles(1.5, 0.45, 1);
  }
}

// Once mesas: dos filas de cuatro, una contra la pared y dos en el centro (caben once agentes): las de atrás, contra la pizarra; las de delante, mirando
// a la sala. Entre las dos filas queda el pasillo, con la alfombra y el sofá.
const MESAS_T: [number, number][] = [
  [1.4, 2.3], [4.5, 2.3], [7.6, 2.3], [10.7, 2.3],
  [2.9, 7.9], [5.45, 7.9], [8.05, 7.9], [10.7, 7.9],
  // La novena, contra la pared de la izquierda, entre los neumáticos y la moto.
  [0.45, 4.7],
  // La décima, en el centro, sobre la alfombra: el mostrador de la que publica, a la vista de todos.
  [7.05, 4.75],
  // La undécima, a la izquierda de la alfombra, entre la novena y la de publicar: el mostrador de la calle, de quien
  // sale a buscar clubes. Deja libres el lobo de la alfombra, el centro de la sala y el pasillo de detrás de las sillas.
  [3.75, 4.75],
];
/** El sofá (esquina de atrás a la izquierda y ancho del asiento), en el pasillo de la derecha, de cara a nosotros. */
const SOFA = { x: 11.35, y: 4.65, ancho: 1.4 };
const MESAS = MESAS_T;

export type Opciones = { ausente?: string | string[] | null; sacudido?: string | null; minuto?: number; fotograma?: number; sinTextos?: boolean; puertaAbierta?: boolean | number; figuras?: Figura[]; platos?: PlatoEnMesa[];
  /** Pintar por capas (para el móvil): «fondo» es la sala sin la gente que se mueve; «frente», la gente y lo que les
   * tapa. La luz de la noche no va en ninguna de las dos: sale en `velo`. */
  capa?: "fondo" | "frente";
  /** Fotograma de lo que no anda (pantallas, ruedecitas, vapor): con capas va más despacio que el de la gente. */
  fotogramaFondo?: number };
/** Un plato de Reche en la mesa de alguien: `comido` va de 0 (recién servido) a 1 (vacío). */
export type PlatoEnMesa = { mesa: number; plato: string; comido: number };

/** Un punto del suelo (en baldosas, y altura) pasado a % de la escena. */
const enPorcentaje = (x: number, y: number, z = 0): [number, number] => [((OX + (x - y) * 30) / ANCHO) * 100, ((OY + (x + y) * 15 - z) / ALTO) * 100];
/** Los mismos sitios en baldosas, para mover a la gente dentro de la escena. */
export const SITIO = { sofa: [SOFA.x + 0.7, SOFA.y + 0.47] as [number, number], frenteSofa: [SOFA.x + 0.7, SOFA.y + 1.45] as [number, number], cafe: [1.6, 10.45] as [number, number], puerta: [12.4, 0.5] as [number, number], centro: [6.5, 5.5] as [number, number] };
/** Silla de cada mesa (en el orden de los agentes) y el hueco al lado de la mesa donde se planta Juanjo. */
export const sillaDe = (i: number): [number, number] => [MESAS_T[i]![0] + 1, MESAS_T[i]![1] - 0.45];
export const alLadoDe = (i: number): [number, number] => [MESAS_T[i]![0] + 1, MESAS_T[i]![1] + 1.45];
export const aPorcentaje = (x: number, y: number, z = 0) => enPorcentaje(x, y, z);

/** Dónde está la puerta (pie, en % de la escena): por ahí entra y sale Reche. */
export const PUERTA: [number, number] = [((OX + (12.4 - 0.15) * 30) / ANCHO) * 100, ((OY + (12.4 + 0.15) * 15) / ALTO) * 100];

/** El plato que ha dejado Reche en una mesa, al lado del portátil y cerca de quien come: la pasta va
 * menguando según se lo come y, al final, queda el plato vacío con el tenedor dentro. */
function platoEnLaMesa(p: PlatoEnMesa | undefined, x: number, y: number) {
  if (!p) return "";
  const [cx, cy] = iso(x + 1.68, y + 0.28, 26);
  const pasta = PASTAS_DE_RECHE.find((q) => q.nombre === p.plato) ?? PASTAS_DE_RECHE[0]!;
  const queda = Math.max(0, 1 - p.comido);
  const monton = queda > 0.04
    ? `<ellipse cx="${cx}" cy="${cy - 1.5 * queda}" rx="${(2 + 5.5 * queda).toFixed(1)}" ry="${(1 + 2.6 * queda).toFixed(1)}" fill="${pasta.forma === "lamina" ? "#f6d27a" : "#f3c35a"}"/>
       <ellipse cx="${cx}" cy="${cy - 2 * queda}" rx="${(1.4 + 3.4 * queda).toFixed(1)}" ry="${(0.7 + 1.5 * queda).toFixed(1)}" fill="${pasta.salsa}" opacity=".9"/>`
    : `<circle cx="${cx - 2}" cy="${cy + 0.5}" r=".8" fill="${pasta.salsa}"/><circle cx="${cx + 2.5}" cy="${cy - 0.5}" r=".7" fill="${pasta.salsa}"/>`;
  return `<ellipse cx="${cx}" cy="${cy + 1}" rx="10" ry="5" fill="#000" opacity=".18"/>
    <ellipse cx="${cx}" cy="${cy}" rx="10" ry="5" fill="#ffffff" stroke="#1b1410" stroke-width="1.2"/>
    <ellipse cx="${cx}" cy="${cy}" rx="6.5" ry="3" fill="none" stroke="#d6dbe1" stroke-width="1"/>
    ${monton}
    <line x1="${cx + 3}" y1="${cy - 1}" x2="${cx + 10}" y2="${cy - 5}" stroke="#9aa3ad" stroke-width="1.6" stroke-linecap="round"/>`;
}

export function escenaDelTaller(
  agentes: AgenteEnEscena[],
  pizarra: { version?: string | null; texto?: string | null } | null,
  hora: number,
  habla: string | null,
  opciones: Opciones = {},
): Escena {
  rotulos = [];
  // Día y noche de verdad, con la hora de Almería (hora y minutos) y las horas de salida y puesta del sol de hoy.
  const hm = hora + (opciones.minuto ?? 0) / 60;
  // El sol de verdad sobre Almería hoy: a qué hora sale y se pone, y dónde está ahora.
  const sol = solEnAlmeria(hm);
  const { sale, pone } = sol;
  const noche = hm < sale - 0.5 || hm >= pone + 0.6;
  const tarde = !noche && (hm < sale + 1 || hm >= pone - 0.8);
  const cielo = noche ? ["#0b1430", "#24345e"] : tarde ? (hm < 12 ? ["#f7b26a", "#7f8fd0"] : ["#f2905e", "#6b5fb0"]) : ["#7fc2ff", "#d7ecff"];
  // Oscuridad de la sala: 0 de día, hasta 0.5 de noche, con su transición al amanecer y al anochecer.
  const oscuridad = (() => {
    if (hm >= sale + 1 && hm <= pone - 1) return 0;
    if (noche) return 0.5;
    const k = hm < 12 ? (sale + 1 - hm) / 2 : (hm - (pone - 1)) / 2;
    return Math.max(0, Math.min(0.5, k * 0.5));
  })();

  // Suelo de baldosas y alfombra en medio.
  let suelo = "";
  for (let x = 0; x < FONDO_X; x++)
    for (let y = 0; y < FONDO_Y; y++) {
      const color = (x * 3 + y) % 4 === 0 ? "#a0744a" : (x + y) % 2 ? "#946a42" : "#9b6f46";
      suelo += `<polygon points="${pts(iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1))}" fill="${color}" stroke="#6b4a2c" stroke-width="1"/>
        <line x1="${iso(x, y + 0.5)[0]}" y1="${iso(x, y + 0.5)[1]}" x2="${iso(x + 1, y + 0.5)[0]}" y2="${iso(x + 1, y + 0.5)[1]}" stroke="#7a5534" stroke-width="1"/>
        <line x1="${iso(x + 0.08, y + 0.08)[0]}" y1="${iso(x + 0.08, y + 0.08)[1]}" x2="${iso(x + 0.92, y + 0.08)[0]}" y2="${iso(x + 0.92, y + 0.08)[1]}" stroke="#c8966a" stroke-width="1" opacity=".6"/>`;
    }

  // Canto del suelo, como una maqueta.
  suelo = `<polygon points="${pts(iso(FONDO_X, 0), iso(FONDO_X, FONDO_Y), iso(FONDO_X, FONDO_Y, -14), iso(FONDO_X, 0, -14))}" fill="#2b2119" stroke="#1b1410" stroke-width="2"/>
    <polygon points="${pts(iso(0, FONDO_Y), iso(FONDO_X, FONDO_Y), iso(FONDO_X, FONDO_Y, -14), iso(0, FONDO_Y, -14))}" fill="#3a2c22" stroke="#1b1410" stroke-width="2"/>` + suelo;

  // Alfombra con su borde y el lobo de Jauría en medio, y la luz de la ventana en el suelo.
  suelo += `<polygon points="${pts(iso(3.8, 4.3), iso(9.2, 4.3), iso(9.2, 6.7), iso(3.8, 6.7))}" fill="#b4501a"/>
    <polygon points="${pts(iso(4.1, 4.55), iso(8.9, 4.55), iso(8.9, 6.45), iso(4.1, 6.45))}" fill="#d0661f" stroke="#f2a35e" stroke-width="2" stroke-dasharray="6 4"/>
    <polygon points="${pts(iso(6.5, 4.9), iso(7.1, 5.5), iso(6.5, 6.1), iso(5.9, 5.5))}" fill="#f2a35e" opacity=".8"/>
    <polygon points="${pts(iso(8.2, 0.1), iso(11.6, 0.1), iso(12.6, 3.2), iso(9.2, 3.2))}" fill="${noche ? "#9fb4ff" : "#fff3c4"}" opacity="${noche ? 0.06 : 0.12}"/>`;

  // Paredes con su rodapié y vetas de ladrillo.
  let vetas = "";
  for (let z = 22; z < PARED; z += 22) {
    vetas += `<polyline points="${pts(iso(0, FONDO_Y, z), iso(0, 0, z), iso(FONDO_X, 0, z))}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="2"/>`;
  }
  const paredes = `<polygon points="${pts(iso(0, 0), iso(0, FONDO_Y), iso(0, FONDO_Y, PARED), iso(0, 0, PARED))}" fill="#5b4535" stroke="#1b1410" stroke-width="2"/>
    <polygon points="${pts(iso(0, 0), iso(FONDO_X, 0), iso(FONDO_X, 0, PARED), iso(0, 0, PARED))}" fill="#6e5643" stroke="#1b1410" stroke-width="2"/>
    ${vetas}
    <polygon points="${pts(iso(0, FONDO_Y, PARED), iso(0, 0, PARED), iso(FONDO_X, 0, PARED), iso(FONDO_X, 0, PARED + 10), iso(0, 0, PARED + 10), iso(0, FONDO_Y, PARED + 10))}" fill="#8a6a4e" stroke="#1b1410" stroke-width="2"/>
    <polygon points="${pts(iso(0, FONDO_Y), iso(0, 0), iso(FONDO_X, 0), iso(FONDO_X, 0, 8), iso(0, 0, 8), iso(0, FONDO_Y, 8))}" fill="#2b2119"/>`;

  // Ventana (pared derecha) con el cielo de la hora.
  // La ventana: cielo, sol o luna recortados por el hueco, y el marco con sus listones por delante.
  const hueco = pts(iso(8.2, 0, 62), iso(11.6, 0, 62), iso(11.6, 0, 142), iso(8.2, 0, 142));
  // La ventana mira al sur: el este queda a la izquierda y el oeste a la derecha. Sol y luna se ven por ella entre los
  // acimuts 115º y 245º, y suben por el hueco según su altura (en el horizonte, abajo; a 60º, arriba del todo).
  // Fuera de esos márgenes los tapa la pared, como de verdad.
  const enVentana = (acimut: number, altura: number) => iso(8.2 + ((acimut - 115) / 130) * 3.4, 0, 66 + Math.max(-12, altura) * (72 / 60));
  const astro = (() => {
    const luna = lunaEnAlmeria(hm);
    let t = "";
    if (luna.altura > -2) {
      const [lx, ly] = enVentana(luna.acimut, luna.altura);
      t += lunaConFase(lx, ly, 7, luna.edad, !noche);
    }
    if (sol.altura > -2) {
      const [sx, sy] = enVentana(sol.acimut, sol.altura);
      t += `<circle cx="${sx}" cy="${sy}" r="9" fill="${tarde ? "#ffb36b" : "#ffe7a3"}"/>`;
    }
    return t;
  })();
  const estrellasVentana = noche
    ? Array.from({ length: 7 }, (_, k) => { const [sx, sy] = iso(8.5 + k * 0.45, 0, 70 + ((k * 23) % 64)); return `<rect x="${sx}" y="${sy}" width="2" height="2" fill="#fff"/>`; }).join("")
    : "";
  const ventana = `<clipPath id="t-hueco"><polygon points="${hueco}"/></clipPath>
    <polygon points="${hueco}" fill="url(#t-cielo)"/>
    <g clip-path="url(#t-hueco)">${estrellasVentana}${astro}</g>
    <line x1="${iso(9.9, 0, 62)[0]}" y1="${iso(9.9, 0, 62)[1]}" x2="${iso(9.9, 0, 142)[0]}" y2="${iso(9.9, 0, 142)[1]}" stroke="#2b2119" stroke-width="5"/>
    <line x1="${iso(8.2, 0, 102)[0]}" y1="${iso(8.2, 0, 102)[1]}" x2="${iso(11.6, 0, 102)[0]}" y2="${iso(11.6, 0, 102)[1]}" stroke="#2b2119" stroke-width="5"/>
    <polygon points="${hueco}" fill="none" stroke="#2b2119" stroke-width="6"/>`;

  // La puerta (pared derecha, al fondo a la derecha). Abierta cuando entra o sale alguien.
  // El hueco y el marco van en la pared; la hoja abierta y la luz que entra van sobre el suelo (si no, las baldosas
  // de delante le tapaban la parte de abajo y la puerta parecía hundida).
  let hojaAbierta = "";
  // Cuánto está abierta (0 cerrada, 1 abierta del todo): se abre y se cierra poco a poco, girando sobre sus bisagras.
  const apertura = typeof opciones.puertaAbierta === "number" ? Math.max(0, Math.min(1, opciones.puertaAbierta)) : opciones.puertaAbierta ? 1 : 0;
  const puerta = (() => {
    const marco = `<polygon points="${pts(iso(11.85, 0, 0), iso(12.95, 0, 0), iso(12.95, 0, 92), iso(11.85, 0, 92))}" fill="#2b2119" stroke="#1b1410" stroke-width="2"/>`;
    if (apertura > 0.02) {
      // Abierta: el hueco deja ver la luz de fuera (de día clara, de noche azul). Cerrada lleva el pomo a la derecha,
      // así que las bisagras están a la izquierda: la hoja gira hacia dentro sobre ese lado y el pomo queda en su
      // canto suelto. A media apertura, la hoja va en diagonal.
      const fuera = noche ? "#1d2a4f" : tarde ? "#f7b26a" : "#fff3c4";
      const H = 11.95; // la bisagra
      const g = (apertura * Math.PI) / 2;
      const punto = (k: number, z = 0) => iso(H + 0.9 * k * Math.cos(g), 0.9 * k * Math.sin(g), z);
      const [hx, hy] = punto(0.85, 42);
      const cuarteron = (z0: number, z1: number) => `<polygon points="${pts(punto(0.11, z0), punto(0.89, z0), punto(0.89, z1), punto(0.11, z1))}" fill="#a8703f" stroke="#1b1410" stroke-width="1.2"/>`;
      hojaAbierta = `<polygon points="${pts(iso(11.95, 0, 0), iso(12.85, 0, 0), iso(13, 1.5 * apertura, 0), iso(11.95, 1.5 * apertura, 0))}" fill="${fuera}" opacity="${((noche ? 0.12 : 0.25) * apertura).toFixed(2)}"/>
        <polygon points="${pts(punto(0), punto(1), punto(1, 86), punto(0, 86))}" fill="${apertura > 0.5 ? "#8a5a34" : "#7d5230"}" stroke="#1b1410" stroke-width="2"/>
        ${cuarteron(50, 78)}${cuarteron(10, 40)}
        <rect x="${hx - 2.5}" y="${hy - 2.5}" width="5" height="5" fill="#ffd23f" stroke="#1b1410" stroke-width="1"/>`;
      return `${marco}<polygon points="${pts(iso(11.95, 0, 0), iso(12.85, 0, 0), iso(12.85, 0, 86), iso(11.95, 0, 86))}" fill="${fuera}"/>`;
    }
    const [kx, ky] = iso(12.7, 0, 42);
    return `${marco}<polygon points="${pts(iso(11.95, 0, 0), iso(12.85, 0, 0), iso(12.85, 0, 86), iso(11.95, 0, 86))}" fill="#8a5a34" stroke="#1b1410" stroke-width="2"/>
      <polygon points="${pts(iso(12.05, 0, 50), iso(12.75, 0, 50), iso(12.75, 0, 78), iso(12.05, 0, 78))}" fill="#a8703f" stroke="#1b1410" stroke-width="1.2"/>
      <polygon points="${pts(iso(12.05, 0, 10), iso(12.75, 0, 10), iso(12.75, 0, 40), iso(12.05, 0, 40))}" fill="#a8703f" stroke="#1b1410" stroke-width="1.2"/>
      <rect x="${kx - 2.5}" y="${ky - 2.5}" width="5" height="5" fill="#ffd23f" stroke="#1b1410" stroke-width="1"/>`;
  })();

  // Pizarra (pared derecha) con la versión en pruebas.
  const nota = String(pizarra?.texto || "Nada en la pizarra todavía");
  // Repartida en líneas por palabras (sin cortarlas a la mitad), hasta tres.
  const lineas: string[] = [];
  for (const palabra of nota.split(/\s+/)) {
    const ultima = lineas[lineas.length - 1];
    if (ultima !== undefined && (ultima + " " + palabra).length <= 27) lineas[lineas.length - 1] = ultima + " " + palabra;
    else lineas.push(palabra.length > 27 ? palabra.slice(0, 26) + "…" : palabra);
  }
  if (lineas.length > 3) lineas.splice(2, lineas.length, lineas.slice(2).join(" ").slice(0, 25) + "…");
  const pizarraSvg = `<polygon points="${pts(iso(1.2, 0, 50), iso(6.8, 0, 50), iso(6.8, 0, 150), iso(1.2, 0, 150))}" fill="#1e3226" stroke="#8a5a34" stroke-width="7"/>
    ${enParedDerecha(1.6, 120, `EN PRUEBAS: v${pizarra?.version || "—"}`, 17, "#f4ecdc")}
    ${lineas.map((l, k) => enParedDerecha(1.6, 98 - k * 18, l, 14, "#cfe3d4", 600)).join("")}`;

  // Cartel de Jauría y reloj (pared izquierda).
  const cartel = `<polygon points="${pts(iso(0, 8.6, 72), iso(0, 3.6, 72), iso(0, 3.6, 132), iso(0, 8.6, 132))}" fill="#ff7a1a" stroke="#2b2119" stroke-width="5"/>
    ${enParedIzquierda(8.0, 92, "EL TALLER", 26, "#1b1410")}`;
  const herramientas = (() => {
    const panel = `<polygon points="${pts(iso(0, 9.6, 40), iso(0, 8.9, 40), iso(0, 8.9, 66), iso(0, 9.6, 66))}" fill="#3d4a3a" stroke="#2b2119" stroke-width="3"/>`;
    const llaves = [9.45, 9.3, 9.15, 9.0]
      .map((y, k) => {
        const [a, b] = iso(0, y, 62 - (k % 2) * 3);
        return `<rect x="${a - 1.5}" y="${b}" width="3" height="${14 + k * 2}" fill="#c9ced6" shape-rendering="crispEdges"/>`;
      })
      .join("");
    return panel + llaves;
  })();
  const estante = (() => {
    const tabla = `<polygon points="${pts(iso(0, 3.2, 150), iso(0, 1.0, 150), iso(0.35, 1.0, 150), iso(0.35, 3.2, 150))}" fill="#8a5a34"/>`;
    const cascos = ["#ff7a1a", "#5aa9ff", "#ff5c7a"]
      .map((c, k) => {
        const [a, b] = iso(0.18, 2.9 - k * 0.75, 150);
        return `<path d="M${a - 9} ${b} q0 -15 9 -15 q9 0 9 15 z" fill="${c}" stroke="#1b1410" stroke-width="1.5"/><rect x="${a - 3}" y="${b - 9}" width="11" height="3" fill="#1b1410" opacity=".7"/>`;
      })
      .join("");
    return tabla + cascos;
  })();
  const [rx, ry] = iso(0, 1.8, 108);
  // El reloj marca la hora de verdad (hora peninsular).
  const minuto = opciones.minuto ?? 0;
  const aguja = (grados: number, largo: number, grosor: number) => {
    const r = (grados * Math.PI) / 180;
    return `<line x1="${rx}" y1="${ry}" x2="${(rx + Math.sin(r) * largo * 0.85).toFixed(1)}" y2="${(ry - Math.cos(r) * largo).toFixed(1)}" stroke="#1b1410" stroke-width="${grosor}" stroke-linecap="round"/>`;
  };
  const marcas = Array.from({ length: 12 }, (_, k) => {
    const r = (k * 30 * Math.PI) / 180;
    return `<circle cx="${(rx + Math.sin(r) * 11).toFixed(1)}" cy="${(ry - Math.cos(r) * 13.5).toFixed(1)}" r="${k % 3 ? 0.8 : 1.4}" fill="#1b1410"/>`;
  }).join("");
  const reloj = `<ellipse cx="${rx}" cy="${ry}" rx="15" ry="18" fill="#f4ecdc" stroke="#2b2119" stroke-width="4"/>${marcas}
    ${aguja(((hora % 12) + minuto / 60) * 30, 8, 3)}${aguja(minuto * 6, 12.5, 2)}<circle cx="${rx}" cy="${ry}" r="1.8" fill="#ff7a1a"/>`;

  // La moto: aparcada de perfil contra la pared de la izquierda, mirando al fondo. Cada pieza tiene su anchura de
  // verdad (hacia la pared y hacia nosotros): las ruedas, finas y en línea; depósito, asiento y motor, anchos; la
  // horquilla, una barra a cada lado de la rueda; el manillar, cruzado; el escape, solo en el lado que vemos.
  // Los costados se pintan con el color de la pieza oscurecido, en muchas capas finas y sin contorno: se ve macizo.
  const moto = (() => {
    const O = "#1b1410";
    const [tx, ty] = iso(0.78, 9.3);
    const ESCALA = 0.95;
    // El perfil está dibujado en sus propias medidas; `w` es cuánto se separa del centro (en baldosas, + hacia nosotros).
    const en = (w: number, cuerpo: string) =>
      `<g transform="translate(${(30 * w).toFixed(2)} ${(15 * w).toFixed(2)})"><g transform="matrix(1,-0.5,0,1,${tx.toFixed(1)},${ty.toFixed(1)}) scale(${ESCALA})">${cuerpo}</g></g>`;
    const oscurecer = (hex: string, f: number) => {
      const n = parseInt(hex.slice(1), 16);
      const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, "0"));
      return `#${c.join("")}`;
    };
    // Un costado macizo: la pieza repetida de `desde` a `hasta` en capas finas, con sus colores oscurecidos y sin contorno.
    // La capa más lejana lleva su contorno: así se ve dónde acaba la pieza por detrás y se nota el grosor.
    // `canto`: el color de los contornos en las capas del medio (el de la pieza, para que el costado se vea liso).
    const costado = (pieza: string, desde: number, hasta: number, f = 0.62, canto = "#2a2420") => {
      const plana = pieza.replace(/(fill|stroke)="(#[0-9a-fA-F]{6})"/g, (_, q: string, c: string) => `${q}="${c === O ? canto : oscurecer(c, f)}"`);
      const conBorde = pieza.replace(/fill="(#[0-9a-fA-F]{6})"/g, (_, c: string) => `fill="${oscurecer(c, f)}"`);
      const pasos = Math.max(2, Math.round(Math.abs(hasta - desde) / 0.02));
      return Array.from({ length: pasos }, (_, k) => en(desde + ((hasta - desde) * k) / (pasos - 1), k === 0 ? conBorde : plana)).join("");
    };
    const rueda = (cx: number) => `<circle cx="${cx}" cy="-16" r="15" fill="none" stroke="#211c18" stroke-width="6"/>
       <circle cx="${cx}" cy="-16" r="18" fill="none" stroke="${O}" stroke-width="1.2"/><circle cx="${cx}" cy="-16" r="11.5" fill="#b8bec6" stroke="${O}" stroke-width="1.2"/>
       ${[0, 45, 90, 135].map((g) => { const r = (g * Math.PI) / 180; return `<line x1="${(cx - Math.cos(r) * 10).toFixed(1)}" y1="${(-16 - Math.sin(r) * 10).toFixed(1)}" x2="${(cx + Math.cos(r) * 10).toFixed(1)}" y2="${(-16 + Math.sin(r) * 10).toFixed(1)}" stroke="#6b737c" stroke-width="1.4"/>`; }).join("")}
       <circle cx="${cx}" cy="-16" r="3.5" fill="#3a3129" stroke="${O}" stroke-width="1"/>`;
    const goma = (cx: number) => `<circle cx="${cx}" cy="-16" r="18" fill="#211c18"/>`;
    const motor = `<rect x="32" y="-36" width="20" height="16" rx="2" fill="#5b636c" stroke="${O}" stroke-width="1.5"/>
      <path d="M35 -32 h14 M35 -28 h14 M35 -24 h14" stroke="#3a3f45" stroke-width="1.2"/>`;
    // Depósito en forma de gota (alto delante, cae hacia el asiento), con su franja y el tapón.
    const deposito = `<path d="M34 -41 Q35 -50 43 -54 Q53 -57 59 -52 Q63 -48 61 -43 Q52 -39 34 -41 Z" fill="#ff7a1a" stroke="${O}" stroke-width="1.6"/>
      <path d="M38 -44 Q47 -46 58 -45" stroke="#1b1410" stroke-width="2.4" fill="none" opacity=".8"/><path d="M38 -44 Q47 -46 58 -45" stroke="#f4ecdc" stroke-width="1.2" fill="none"/>`;
    const brillo = `<path d="M43 -51 Q49 -54 55 -52" stroke="#ffd2a0" stroke-width="2.2" fill="none" stroke-linecap="round"/><rect x="48" y="-56.5" width="4" height="2" rx="1" fill="#b8bec6" stroke="${O}" stroke-width=".8"/>`;
    // Asiento acolchado, de la cola del depósito hasta el colín, con su costura.
    const asiento = `<path d="M35 -42 Q30 -46 22 -45.5 L10 -45 Q6 -45 6 -42 L8 -39 L34 -39 Z" fill="#2f2924" stroke="${O}" stroke-width="1.5"/>
      <path d="M11 -43 L31 -43.4" stroke="#4a423b" stroke-width="1" stroke-dasharray="2 1.5"/>`;
    // Colín levantado, con el piloto rojo atrás y el soporte de la matrícula.
    const colin = `<path d="M8 -39 L3 -44.5 Q2 -46.5 4 -46.5 L10 -45 L14 -39 Z" fill="#ff7a1a" stroke="${O}" stroke-width="1.4"/>`;
    const piloto = `<rect x="1.5" y="-46.8" width="3.5" height="2.6" rx=".8" fill="#e8402a" stroke="${O}" stroke-width=".8"/>`;
    const chasis = `<path d="M38 -36 L62 -48" stroke="${O}" stroke-width="5"/><path d="M38 -36 L62 -48" stroke="#ff7a1a" stroke-width="3"/>
      <path d="M16 -16 L40 -24" stroke="${O}" stroke-width="6"/><path d="M16 -16 L40 -24" stroke="#6b737c" stroke-width="3.5"/>`;
    const barra = `<path d="M70 -16 L60 -54" stroke="${O}" stroke-width="5"/><path d="M70 -16 L60 -54" stroke="#c9ced6" stroke-width="3"/>`;
    const guardabarros = `<path d="M57 -30 Q70 -38 82 -28" fill="none" stroke="${O}" stroke-width="5"/><path d="M57 -30 Q70 -38 82 -28" fill="none" stroke="#ff7a1a" stroke-width="3"/>`;
    // Escape: el tubo sale del motor por abajo y sube hasta el silenciador, que va por encima de la rueda de atrás.
    const tubo = "M40 -21 Q30 -18 24 -24 L18 -29";
    const escape = `<path d="${tubo}" stroke="${O}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="${tubo}" stroke="#c9ced6" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <g transform="rotate(-14 12 -31)"><rect x="3" y="-34" width="17" height="6" rx="3" fill="#d6dbe1" stroke="${O}" stroke-width="1.3"/><rect x="5" y="-33" width="12" height="1.6" rx=".8" fill="#ffffff" opacity=".8"/><rect x="2" y="-33.2" width="3" height="4.4" rx="1.2" fill="#5b636c" stroke="${O}" stroke-width=".8"/></g>`;
    const faro = `<circle cx="65" cy="-47" r="5" fill="#fff3b0" stroke="${O}" stroke-width="1.5"/><circle cx="66" cy="-48" r="1.6" fill="#fff"/>`;
    const tija = `<rect x="54" y="-58" width="12" height="4" rx="1.5" fill="#2a2420" stroke="${O}" stroke-width="1.2"/>`;
    // El manillar: una barra ancha, curvada hacia el asiento, con los puños negros en las puntas y un espejo pequeño
    // en el lado que vemos.
    const enPantalla = (x: number, y: number, w: number): [number, number] => [tx + ESCALA * x + 30 * w, ty + ESCALA * (-0.5 * x + y) + 15 * w];
    const linea = (puntos: [number, number][], color: string, grosor: number) =>
      `<polyline points="${puntos.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const barraManillar: [number, number][] = [enPantalla(53, -60, -0.32), enPantalla(57, -59, -0.16), enPantalla(58, -58.5, 0), enPantalla(57, -59, 0.16), enPantalla(53, -60, 0.32)];
    const punoLejos: [number, number][] = [enPantalla(53, -60, -0.32), enPantalla(55, -59.5, -0.24)];
    const punoCerca: [number, number][] = [enPantalla(55, -59.5, 0.24), enPantalla(53, -60, 0.32)];
    const [ex, ey] = enPantalla(56, -59, 0.2);
    const manillar = `${linea(barraManillar, O, 4)}${linea(barraManillar, "#c9ced6", 2)}
      ${linea(punoLejos, O, 4.6)}${linea(punoLejos, "#2a2420", 3)}${linea(punoCerca, O, 4.6)}${linea(punoCerca, "#2a2420", 3)}
      <line x1="${ex.toFixed(1)}" y1="${ey.toFixed(1)}" x2="${(ex - 2).toFixed(1)}" y2="${(ey - 6).toFixed(1)}" stroke="${O}" stroke-width="1.2"/>
      <ellipse cx="${(ex - 2.5).toFixed(1)}" cy="${(ey - 7).toFixed(1)}" rx="2.4" ry="1.6" fill="#b8bec6" stroke="${O}" stroke-width=".8"/>`;
    const ANCHO = 0.15; // medio ancho del depósito y el motor
    // Sombra estrecha, justo debajo de las ruedas (más ancha se subía por la pared y parecía una mancha).
    return `<polygon points="${pts(iso(0.66, 9.35), iso(0.98, 9.35), iso(0.98, 6.95), iso(0.66, 6.95))}" fill="#000" opacity=".22"/>
      ${en(-0.1, barra)}
      ${costado(motor, -ANCHO, 0, 0.7)}${costado(asiento, -0.17, 0, 1.25, "#3b342e")}${costado(colin, -0.08, 0, 1.12, "#e0661f")}${costado(deposito, -0.12, 0, 1.12, "#e0661f")}
      ${costado(goma(16) + goma(70), -0.06, 0.04, 0.8)}${en(0.05, rueda(16))}${en(0.05, rueda(70))}
      ${costado(motor, 0, ANCHO, 0.7)}${costado(asiento, 0, ANCHO, 1.25, "#3b342e")}${costado(colin, 0, ANCHO, 1.12, "#e0661f")}${costado(deposito, 0, ANCHO, 1.12, "#e0661f")}${costado(faro, 0, ANCHO, 0.8)}${costado(guardabarros, -0.07, 0.07)}
      ${en(ANCHO, motor + chasis + asiento + colin + piloto + deposito + brillo + faro)}${en(0.07, guardabarros)}${en(ANCHO + 0.02, escape)}
      ${en(0.1, barra)}${en(0.02, tija)}${manillar}`;
  })();

  // Banderines de colores a lo largo de lo alto de las dos paredes.
  const COLORES_BANDERIN = ["#ff7a1a", "#ffd23f", "#5aa9ff", "#ff5c7a", "#6fd49a"];
  const banderines = (() => {
    let t = "";
    const tramo = (desde: [number, number], hasta: [number, number], n: number, pared: "izq" | "der") => {
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n;
        const [ax, ay] = iso(desde[0] + (hasta[0] - desde[0]) * (k / n), desde[1] + (hasta[1] - desde[1]) * (k / n), PARED - 14);
        const [bx, by] = iso(desde[0] + (hasta[0] - desde[0]) * ((k + 1) / n), desde[1] + (hasta[1] - desde[1]) * ((k + 1) / n), PARED - 14);
        const caida = Math.sin(f * Math.PI) * 0; // la cuerda va recta, pegada a la pared
        const [mx, my] = [(ax + bx) / 2, (ay + by) / 2 + 16 + caida];
        t += `<polygon points="${ax.toFixed(1)},${ay.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}" fill="${COLORES_BANDERIN[(k + (pared === "der" ? 2 : 0)) % 5]}" stroke="#1b1410" stroke-width="1.2"/>`;
      }
      const [a1, b1] = iso(desde[0], desde[1], PARED - 14);
      const [a2, b2] = iso(hasta[0], hasta[1], PARED - 14);
      t += `<line x1="${a1}" y1="${b1}" x2="${a2}" y2="${b2}" stroke="#1b1410" stroke-width="1.5"/>`;
    };
    tramo([0, FONDO_Y - 0.4], [0, 0.2], 15, "izq");
    tramo([0.2, 0], [12.8, 0], 18, "der");
    return t;
  })();

  // Cuadros en la pared de la izquierda: una moto y una carretera de montaña.
  const cuadro = (y0: number, y1: number, z0: number, z1: number, dentro: string) => `
    <polygon points="${pts(iso(0, y1, z0), iso(0, y0, z0), iso(0, y0, z1), iso(0, y1, z1))}" fill="#8a5a34" stroke="#1b1410" stroke-width="2"/>
    <polygon points="${pts(iso(0, y1 - 0.12, z0 + 5), iso(0, y0 + 0.12, z0 + 5), iso(0, y0 + 0.12, z1 - 5), iso(0, y1 - 0.12, z1 - 5))}" fill="${dentro}"/>`;
  const [c1x, c1y] = iso(0, 2.9, 40);
  const [c2x, c2y] = iso(0, 1.4, 40);
  const cuadros = `${cuadro(2.4, 3.4, 22, 58, "#7fc2ff")}
    <polygon points="${c1x - 12},${c1y + 2} ${c1x - 2},${c1y - 10} ${c1x + 6},${c1y - 2} ${c1x + 10},${c1y - 8} ${c1x + 14},${c1y - 6} ${c1x + 14},${c1y + 2}" fill="#3f8f4a"/>
    <path d="M${c1x - 10} ${c1y + 6} q10 -6 22 -10" stroke="#3a3129" stroke-width="3" fill="none"/>
    ${cuadro(0.9, 1.9, 22, 58, "#f4ecdc")}
    <circle cx="${c2x - 6}" cy="${c2y + 2}" r="5" fill="none" stroke="#1b1410" stroke-width="2"/><circle cx="${c2x + 8}" cy="${c2y - 5}" r="5" fill="none" stroke="#1b1410" stroke-width="2"/>
    <path d="M${c2x - 6} ${c2y + 2} L${c2x} ${c2y - 6} L${c2x + 8} ${c2y - 5}" stroke="#ff7a1a" stroke-width="3" fill="none"/>`;

  // Lámparas que cuelgan sobre cada fila de mesas, con su círculo de luz en el suelo.
  // Solo sobre la fila del fondo: las de delante quedaban flotando en mitad de la sala.
  const lamparas = MESAS.slice(0, Math.min(4, agentes.length))
    .map(([x, y]) => {
      const [lx, ly] = iso(x + 1, y + 0.5, 120);
      const [, ty] = iso(x + 1, y + 0.5, 165);
      return `<line x1="${lx}" y1="${ty}" x2="${lx}" y2="${ly}" stroke="#1b1410" stroke-width="1.5"/>
        <path d="M${lx - 11} ${ly + 10} L${lx - 5} ${ly} H${lx + 5} L${lx + 11} ${ly + 10} Z" fill="#2f6b5a" stroke="#1b1410" stroke-width="1.5"/>
        <ellipse cx="${lx}" cy="${ly + 11}" rx="5" ry="2.5" fill="#fff3b0"/>`;
    })
    .join("");
  const charcosDeLuz = MESAS.slice(0, Math.min(4, agentes.length))
    .map(([x, y]) => {
      const [cx, cy] = iso(x + 1, y + 0.5);
      return `<ellipse cx="${cx}" cy="${cy}" rx="62" ry="31" fill="#fff3b0" opacity=".1"/>`;
    })
    .join("");

  // Un sofá rojo al fondo a la derecha, para el café.
  // El sofá, a la derecha, junto a la mesa de la cuadrilla, de cara a nosotros. Respaldo y brazo izquierdo se pintan antes
  // que quien se sienta; el brazo derecho, que queda por delante, después.
  const SX = SOFA.x, SY = SOFA.y, SW = SOFA.ancho;
  const sofaAtras = `${caja(SX, SY, 0, SW, 0.72, 12, "#c23422", "#8e2a20", "#a8291b")}
    ${caja(SX, SY, 12, SW, 0.2, 20, "#d0362a", "#8e2a20", "#a8291b")}
    ${caja(SX - 0.16, SY, 0, 0.16, 0.76, 22, "#d0362a", "#8e2a20", "#a8291b")}
    ${caja(SX + 0.15, SY + 0.22, 12, 0.45, 0.4, 5, "#ffd23f", "#c9952e", "#e0b020")}`;
  const sofaDelante = caja(SX + SW, SY, 0, 0.16, 0.76, 22, "#d0362a", "#8e2a20", "#a8291b");

  // Más cosas de taller: el carro de herramientas rojo bajo la pizarra y, a su lado, una pila de neumáticos en el rincón del fondo a la izquierda, donde no tapa a nadie.
  const carro = `${caja(7.2, 0.15, 0, 1.3, 0.55, 38, "#e8402a", "#a8291b", "#c23422")}
    ${[10, 20, 30].map((z) => `<line x1="${iso(7.25, 0.7, z)[0]}" y1="${iso(7.25, 0.7, z)[1]}" x2="${iso(8.45, 0.7, z)[0]}" y2="${iso(8.45, 0.7, z)[1]}" stroke="#1b1410" stroke-width="1.4"/>`).join("")}
    ${[14, 24, 34].map((z) => `<rect x="${iso(7.85, 0.7, z)[0] - 4}" y="${iso(7.85, 0.7, z)[1] - 1}" width="8" height="2.5" fill="#d6dbe1" stroke="#1b1410" stroke-width=".8"/>`).join("")}`;
  const neumaticos = [0, 1, 2]
    .map((k) => {
      const [nx, ny] = iso(0.75, 1.3, 6 + k * 11);
      return `<ellipse cx="${nx}" cy="${ny + 6}" rx="22" ry="11" fill="#15120e" stroke="#1b1410" stroke-width="1.5"/><ellipse cx="${nx}" cy="${ny}" rx="22" ry="11" fill="#2a2420" stroke="#1b1410" stroke-width="1.5"/><ellipse cx="${nx}" cy="${ny}" rx="10" ry="5" fill="#0d0b09"/>`;
    })
    .join("");

  // Planta y máquina de café, de adorno.
  // La máquina de café sobre su mueble, mirando a la sala: cuerpo de acero, grupo con su brazo, bandeja, dos tazas,
  // pantallita y el vapor saliendo; al lado, el bote del azúcar.
  // La cafetera, en el rincón de delante a la izquierda, pasada la moto (dibujada en su sitio de antes y corrida a lo
  // largo de la pared).
  const CAFE_DY = 4.95;
  const cafetera = (() => {
    const O = "#1b1410";
    const cara = (y0: number, y1: number, z0: number, z1: number, color: string, x = 1.0) =>
      `<polygon points="${pts(iso(x, y0, z0), iso(x, y1, z0), iso(x, y1, z1), iso(x, y0, z1))}" fill="${color}" stroke="${O}" stroke-width="1"/>`;
    const [gx, gy] = iso(1.0, 5.45, 44);
    const [t1x, t1y] = iso(1.05, 5.3, 31);
    const [t2x, t2y] = iso(1.05, 5.6, 31);
    const [vx, vy] = iso(1.0, 5.45, 58);
    const vapor = Math.floor((opciones.fotograma ?? 0) / 3) % 2;
    return `${caja(0.25, 4.95, 0, 0.9, 1.0, 30, "#a0744a", "#6b4a2c", "#8a5f3a")}
      ${cara(5.05, 5.85, 4, 26, "#7d5634", 1.15)}
      <line x1="${iso(1.15, 5.45, 4)[0]}" y1="${iso(1.15, 5.45, 4)[1]}" x2="${iso(1.15, 5.45, 26)[0]}" y2="${iso(1.15, 5.45, 26)[1]}" stroke="${O}" stroke-width="1"/>
      ${caja(0.35, 5.1, 30, 0.6, 0.7, 30, "#d6dbe1", "#8f969f", "#b0b7c0")}
      ${caja(0.35, 5.1, 60, 0.6, 0.7, 4, "#e8402a", "#a8291b", "#c23422")}
      ${cara(5.18, 5.72, 32, 38, "#3a3f45", 0.96)}
      ${cara(5.3, 5.6, 48, 56, "#1b1b22", 0.96)}
      <rect x="${iso(0.96, 5.36, 54)[0] - 1}" y="${iso(0.96, 5.36, 54)[1] - 1}" width="7" height="2.5" fill="#6fd49a"/>
      <rect x="${gx - 5}" y="${gy - 3}" width="10" height="5" fill="#5b636c" stroke="${O}" stroke-width="1"/>
      <line x1="${gx + 5}" y1="${gy}" x2="${gx + 16}" y2="${gy + 5}" stroke="${O}" stroke-width="3"/>
      <rect x="${t1x - 3.5}" y="${t1y - 7}" width="7" height="7" rx="1" fill="#fff" stroke="${O}" stroke-width="1"/><rect x="${t2x - 3.5}" y="${t2y - 7}" width="7" height="7" rx="1" fill="#fff" stroke="${O}" stroke-width="1"/>
      <path d="M${vx} ${vy - (vapor ? 4 : 0)} q-3 -5 1 -10 M${vx + 4} ${vy - (vapor ? 0 : 4)} q-3 -5 1 -10" stroke="#fff" stroke-width="1.5" fill="none" opacity=".75"/>
      <rect x="${iso(0.6, 5.95, 30)[0] - 4}" y="${iso(0.6, 5.95, 30)[1] - 9}" width="8" height="9" rx="1.5" fill="#f4ecdc" stroke="${O}" stroke-width="1"/>`;
  })();

  // Luz de los flexos del techo sobre cada fila de mesas.
  const luces = MESAS.slice(0, agentes.length)
    .map(([x, y]) => `<polygon points="${pts(iso(x - 0.3, y - 0.6), iso(x + 2.3, y - 0.6), iso(x + 2.3, y + 1.4), iso(x - 0.3, y + 1.4))}" fill="#ffd27a" opacity=".05"/>`)
    .join("");

  // Las mesas, de atrás hacia delante.
  const cabezas: Record<string, [number, number]> = {};
  const etiquetas: Record<string, [number, number]> = {};
  const fot = opciones.fotogramaFondo ?? opciones.fotograma ?? 0;
  const fotFig = opciones.fotograma ?? 0;
  // Lo que va en el suelo se ordena por profundidad (de atrás hacia delante): mesas, gente sentada, gente que anda,
  // el sofá y los neumáticos. Así quien pasa por detrás de una mesa queda tapado por ella.
  type Huella = [number, number, number, number]; // x0, y0, x1, y1 en el suelo
  const piezas: { d: number; h: Huella; svg: string; fig?: boolean }[] = [];
  agentes.slice(0, MESAS.length).forEach((a, i) => {
    const [x, y] = MESAS[i]!;
    const on = a.estado === "trabajando";
    const [px, py] = iso(x + 1, y - 0.45, 0);
    cabezas[a.id] = [(px / ANCHO) * 100, ((py - 78) / ALTO) * 100];
    etiquetas[a.id] = [(px / ANCHO) * 100, ((py - 92) / ALTO) * 100];
    const fuera = Array.isArray(opciones.ausente) ? opciones.ausente.includes(a.id) : opciones.ausente === a.id;
    const sillaVacia = silla(px, py);
    // Trabajando: halo de su color, una ruedecita girando encima de la cabeza y la pantalla encendida con líneas que corren.
    const rueda = (() => {
      if (!on || fuera) return "";
      const [gx, gy] = [px + 20, py - 72];
      const giro = (fot * 22) % 360;
      const dientes = Array.from({ length: 8 }, (_, k) => `<rect x="-1.8" y="-8" width="3.6" height="4" fill="#ffd23f" stroke="#1b1410" stroke-width=".8" transform="rotate(${k * 45})"/>`).join("");
      return `<g transform="translate(${gx} ${gy}) rotate(${giro})">${dientes}<circle r="5" fill="#ffd23f" stroke="#1b1410" stroke-width="1.2"/><circle r="1.8" fill="#1b1410"/></g>`;
    })();
    piezas.push({
      d: x + 1 + y - 0.45,
      h: [x + 0.7, y - 0.75, x + 1.3, y - 0.15],
      svg: `<g class="${opciones.sacudido === a.id ? "t-sacude" : ""}">
        ${on && !fuera ? `<ellipse cx="${px}" cy="${py - 50}" rx="34" ry="28" fill="${a.c}" opacity="${Math.floor(fot / 3) % 2 ? 0.22 : 0.34}"/>` : ""}
        <ellipse cx="${px}" cy="${py - 4}" rx="16" ry="6" fill="#000" opacity=".25"/>
        ${fuera ? sillaVacia : monigote(px, py, a.c, a.estado, habla === a.id, fot, a.id)}${rueda}
        ${on && !fuera ? `<rect x="${px - 10}" y="${py - 76}" width="20" height="21" rx="4" fill="${a.c}" opacity="${Math.floor(fot / 3) % 2 ? 0.38 : 0.52}" style="mix-blend-mode:screen"/>
          <rect x="${px - 12}" y="${py - 52}" width="24" height="10" fill="${a.c}" opacity=".22" style="mix-blend-mode:screen"/>` : ""}
      </g>`,
    });
    // El monitor mira a quien está sentado: vemos su parte de atrás. Si trabaja, la pantalla brilla por detrás
    // (un filo de luz alrededor) y le ilumina la cara con su color.
    const [lgx, lgy] = iso(x + 1, y + 0.31, 40);
    const pantalla = on
      ? `<polygon points="${pts(iso(x + 0.58, y + 0.3, 25), iso(x + 1.42, y + 0.3, 25), iso(x + 1.42, y + 0.3, 53), iso(x + 0.58, y + 0.3, 53))}" fill="${a.c}" opacity="${Math.floor(fot / 3) % 2 ? 0.35 : 0.55}"/>
         <polygon points="${pts(iso(x + 0.62, y + 0.32, 26), iso(x + 1.38, y + 0.32, 26), iso(x + 1.38, y + 0.32, 50), iso(x + 0.62, y + 0.32, 50))}" fill="#2a2a32" stroke="#1b1410" stroke-width="1.4"/>
         <circle cx="${lgx}" cy="${lgy}" r="3.5" fill="${a.c}"/>`
      : `<polygon points="${pts(iso(x + 0.62, y + 0.32, 26), iso(x + 1.38, y + 0.32, 26), iso(x + 1.38, y + 0.32, 50), iso(x + 0.62, y + 0.32, 50))}" fill="#2a2a32" stroke="#1b1410" stroke-width="1.4"/>
         <circle cx="${lgx}" cy="${lgy}" r="3" fill="#4a4a55"/>`;
    piezas.push({
      d: x + 1 + y + 0.5,
      h: [x, y, x + 2, y + 1],
      svg: `<g>
        ${caja(x, y, 0, 2, 1, 26, "#b07a4c", "#7a4f2e", "#8f5e37")}
        <polygon points="${pts(iso(x + 0.62, y + 0.0, 26), iso(x + 1.38, y + 0.0, 26), iso(x + 1.38, y + 0.32, 26), iso(x + 0.62, y + 0.32, 26))}" fill="#9aa3ad" stroke="#1b1410" stroke-width="1"/>
        <polygon points="${pts(iso(x + 0.68, y + 0.05, 26.5), iso(x + 1.32, y + 0.05, 26.5), iso(x + 1.32, y + 0.2, 26.5), iso(x + 0.68, y + 0.2, 26.5))}" fill="#5b636c"/>
        ${pantalla}
        ${cosasDeLaMesa(a.id, x, y, fot)}
        ${platoEnLaMesa(opciones.platos?.find((pl) => pl.mesa === i), x, y)}
      </g>`,
    });
  });
  for (const f of opciones.capa === "fondo" ? [] : (opciones.figuras ?? [])) {
    const r = f.modo === "reche" ? 0.2 : 0.15;
    piezas.push({ d: f.x + f.y + (f.modo === "sentado" ? 0.2 : 0), h: [f.x - r, f.y - r, f.x + r, f.y + r], svg: figuraSvg(f, fotFig), fig: true });
  }
  piezas.push(
    { d: 0.75 + 1.3, h: [0.3, 0.85, 1.2, 1.75], svg: neumaticos },
    // Del sofá cuenta el respaldo: quien se sienta queda delante de él y del asiento.
    { d: SX + SY + 0.1, h: [SX - 0.16, SY, SX + SW, SY + 0.22], svg: sofaAtras },
    { d: SX + SW + SY + 0.8, h: [SX + SW, SY, SX + SW + 0.16, SY + 0.76], svg: sofaDelante },
    { d: 7.85 + 0.45, h: [7.2, 0.15, 8.5, 0.7], svg: carro },
    { d: 0.7 + 5.45 + CAFE_DY, h: [0.25, 4.95 + CAFE_DY, 1.15, 5.95 + CAFE_DY], svg: `<g transform="translate(${(-30 * CAFE_DY).toFixed(2)} ${(15 * CAFE_DY).toFixed(2)})">${cafetera}</g>` },
    { d: 0.75 + 8, h: [0.3, 6.5, 1.2, 9.5], svg: moto },
  );
  // La hoja abierta de la puerta: una tabla fina pegada a la bisagra de la izquierda, que tapa o queda tapada como un mueble más.
  if (hojaAbierta) {
    const g = (apertura * Math.PI) / 2;
    const [ex, ey] = [11.95 + 0.9 * Math.cos(g), 0.9 * Math.sin(g)];
    piezas.push({ d: (11.95 + ex) / 2 + ey / 2, h: [11.9, 0, Math.max(12.0, ex + 0.03), Math.max(0.05, ey + 0.03)], svg: hojaAbierta });
  }
  const ordenadas = ordenarPorProfundidad(piezas);
  const mesas = ordenadas.map((p) => p.svg).join("");
  const conVelo = !!opciones.capa;
  const velo: Velo = {
    color: noche ? "#0a1240" : "#3a1f50",
    opacidad: oscuridad,
    luces: oscuridad > 0.15 ? MESAS.slice(0, Math.min(4, agentes.length)).map(([x, y]) => iso(x + 1, y + 0.5)) : [],
    luzOpacidad: oscuridad * 0.35,
  };
  if (opciones.capa === "frente") {
    // La gente que se mueve y, encima, lo que la tapa: lo que va detrás de alguien y cae en su misma franja de la
    // pantalla. Volver a pintar un mueble que ya está en el fondo no cambia nada, así que mejor de más que de menos.
    const franja = (h: Huella): [number, number] => [OX + (h[0] - h[3]) * 30, OX + (h[2] - h[1]) * 30];
    const delante: string[] = [];
    const figs: [number, number][] = [];
    for (const p of ordenadas) {
      if (p.fig) {
        const [cx] = iso((p.h[0] + p.h[2]) / 2, (p.h[1] + p.h[3]) / 2);
        figs.push([cx - 26, cx + 26]);
        delante.push(p.svg);
      } else if (figs.length) {
        const [a, b] = franja(p.h);
        if (figs.some(([fa, fb]) => a < fb && b > fa)) delante.push(p.svg);
      }
    }
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}" font-family="Verdana, Arial, sans-serif" shape-rendering="crispEdges" text-rendering="optimizeSpeed">${delante.join("")}</svg>`,
      cabezas,
      etiquetas,
      rotulos,
      velo,
    };
  }

  const estrellas = noche
    ? Array.from({ length: 6 }, (_, k) => {
        const [sx, sy] = iso(8.6 + k * 0.5, 0, 74 + ((k * 23) % 60));
        return `<rect x="${sx}" y="${sy}" width="2" height="2" fill="#fff"/>`;
      }).join("")
    : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}" font-family="Verdana, Arial, sans-serif" shape-rendering="crispEdges" text-rendering="optimizeSpeed">
    <defs><radialGradient id="t-fondo" cx=".5" cy=".55" r=".7"><stop offset="0" stop-color="#2a221b"/><stop offset="1" stop-color="#0c0a08"/></radialGradient><linearGradient id="t-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cielo[0]}"/><stop offset="1" stop-color="${cielo[1]}"/></linearGradient></defs>
    <rect width="${ANCHO}" height="${ALTO}" fill="url(#t-fondo)"/>
    ${paredes}${cuadros}${ventana}${puerta}${pizarraSvg}${cartel}${reloj}${herramientas}${banderines}${estante}${suelo}${luces}${charcosDeLuz}${mesas}
    ${oscuridad > 0 && !conVelo ? `<rect width="${ANCHO}" height="${ALTO}" fill="${noche ? "#0a1240" : "#3a1f50"}" opacity="${oscuridad.toFixed(2)}" style="mix-blend-mode:multiply"/>` : ""}
    ${oscuridad > 0.15 && !conVelo ? MESAS.slice(0, Math.min(4, agentes.length)).map(([x, y]) => { const [cx, cy] = iso(x + 1, y + 0.5); return `<ellipse cx="${cx}" cy="${cy}" rx="70" ry="35" fill="#ffd27a" opacity="${(oscuridad * 0.35).toFixed(2)}" style="mix-blend-mode:screen"/>`; }).join("") : ""}
  </svg>`;
  return { svg, cabezas, etiquetas, rotulos, velo: conVelo ? velo : undefined };
}

/** Orden de pintado en isométrico: una pieza va antes que otra si su huella en el suelo queda entera detrás
 * (menos x o menos y) y no al revés. Si las huellas se pisan, decide la profundidad del centro. */
function ordenarPorProfundidad<T extends { d: number; h: [number, number, number, number] }>(piezas: T[]): T[] {
  const n = piezas.length;
  const E = 0.001;
  const detras = (a: T, b: T) => a.h[2] <= b.h[0] + E || a.h[3] <= b.h[1] + E;
  const antes: number[][] = piezas.map(() => []);
  const faltan = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const a = piezas[i]!;
      const b = piezas[j]!;
      const ab = detras(a, b);
      const ba = detras(b, a);
      if (ab && ba) {
        // Una a cada lado (izquierda y derecha en pantalla): no se tapan; da igual el orden.
        continue;
      }
      const [p, q] = ab ? [i, j] : ba ? [j, i] : a.d <= b.d ? [i, j] : [j, i];
      antes[p]!.push(q);
      faltan[q]!++;
    }
  const hecho = new Array<boolean>(n).fill(false);
  const fuera: T[] = [];
  for (let k = 0; k < n; k++) {
    let mejor = -1;
    for (let i = 0; i < n; i++) if (!hecho[i] && faltan[i] === 0 && (mejor < 0 || piezas[i]!.d < piezas[mejor]!.d)) mejor = i;
    // Un círculo (raro): sale la de menos profundidad.
    if (mejor < 0) for (let i = 0; i < n; i++) if (!hecho[i] && (mejor < 0 || piezas[i]!.d < piezas[mejor]!.d)) mejor = i;
    hecho[mejor] = true;
    fuera.push(piezas[mejor]!);
    for (const q of antes[mejor]!) faltan[q]!--;
  }
  return fuera;
}

/** El sol en Almería (36,84º N, 2,46º O) el día de hoy a la hora peninsular `hm` (en horas, con decimales):
 * horas de salida y puesta, altura sobre el horizonte y acimut (desde el norte, en grados). Fórmulas de la NOAA. */
export function solEnAlmeria(hm: number, fecha = new Date()) {
  const LAT = 36.84, LON = -2.46;
  const rad = Math.PI / 180;
  // Diferencia de la hora peninsular con la UTC hoy (1 en invierno, 2 en verano).
  const local = new Date(fecha.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
  const utc = new Date(fecha.toLocaleString("en-US", { timeZone: "UTC" }));
  const zona = Math.round((local.getTime() - utc.getTime()) / 3600000);
  const inicio = Date.UTC(local.getFullYear(), 0, 1);
  const dia = Math.floor((Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()) - inicio) / 86400000) + 1;
  const g = ((2 * Math.PI) / 365) * (dia - 1 + (hm - zona - 12) / 24);
  const ecuacion = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lat = LAT * rad;
  const solar = hm * 60 + ecuacion + 4 * LON - 60 * zona;
  const ha = (solar / 4 - 180) * rad;
  const cosZ = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const altura = 90 - Math.acos(Math.max(-1, Math.min(1, cosZ))) / rad;
  const acimut = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) / rad + 540) % 360;
  const ha0 = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl)) / rad;
  const mediodia = 720 - 4 * LON - ecuacion + 60 * zona;
  return { sale: (mediodia - 4 * ha0) / 60, pone: (mediodia + 4 * ha0) / 60, altura, acimut };
}

/** La luna vista desde Almería a la hora peninsular `hm` de hoy: altura, acimut (desde el norte) y edad (0 = nueva,
 * 0,5 = llena), con las fórmulas cortas de posición lunar (bastan para una ventana dibujada). */
export function lunaEnAlmeria(hm: number, fecha = new Date()) {
  const LAT = 36.84, LON = -2.46;
  const rad = Math.PI / 180;
  const local = new Date(fecha.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
  const utc = new Date(fecha.toLocaleString("en-US", { timeZone: "UTC" }));
  const zona = Math.round((local.getTime() - utc.getTime()) / 3600000);
  const instante = Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()) + (hm - zona) * 3600000;
  const d = instante / 86400000 + 2440587.5 - 2451545; // días desde el 1 de enero de 2000 a mediodía
  const e = 23.4397 * rad;
  const L = (218.316 + 13.176396 * d) * rad;
  const M = (134.963 + 13.064993 * d) * rad;
  const F = (93.272 + 13.22935 * d) * rad;
  const l = L + 6.289 * rad * Math.sin(M);
  const b = 5.128 * rad * Math.sin(F);
  const ar = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  const H = (280.16 + 360.9856235 * d) * rad + LON * rad - ar;
  const lat = LAT * rad;
  const altura = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H)) / rad;
  const acimut = (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)) / rad + 540) % 360;
  const edad = ((((d + 2451545 - 2451550.1) / 29.530588853) % 1) + 1) % 1;
  return { altura, acimut, edad };
}

/** La luna dibujada con su fase: la parte iluminada a la derecha cuando crece y a la izquierda cuando mengua. */
function lunaConFase(cx: number, cy: number, r: number, edad: number, palida: boolean) {
  const k = (1 - Math.cos(2 * Math.PI * edad)) / 2; // parte iluminada, de 0 a 1
  const rx = Math.abs(1 - 2 * k) * r;
  const derecha = edad < 0.5;
  const gibosa = k > 0.5;
  const s1 = derecha ? 1 : 0;
  const s2 = derecha ? (gibosa ? 1 : 0) : gibosa ? 0 : 1;
  const luz = palida ? "#eef2ff" : "#f4ecdc";
  const iluminada = k < 0.03 ? "" : k > 0.97
    ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${luz}"/>`
    : `<path d="M${cx} ${cy - r} A${r} ${r} 0 0 ${s1} ${cx} ${cy + r} A${rx.toFixed(2)} ${r} 0 0 ${s2} ${cx} ${cy - r} Z" fill="${luz}"/>`;
  return `<g opacity="${palida ? 0.55 : 1}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${palida ? "#a9c6ee" : "#3a4870"}"/>${iluminada}</g>`;
}

export const CSS_DEL_TALLER = `
.taller-arrastre{cursor:grab;-webkit-user-select:none;user-select:none}
.taller-arrastre[data-arrastrando]{cursor:grabbing}
@keyframes t-teclea{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
@keyframes t-zz{0%{opacity:0;transform:translate(0,0)}30%{opacity:1}100%{opacity:0;transform:translate(10px,-22px)}}
@keyframes t-humo{0%{opacity:0;transform:translateY(0)}40%{opacity:.8}100%{opacity:0;transform:translateY(-10px)}}
@keyframes t-parpadeo{0%,100%{opacity:.95}50%{opacity:.45}}
@keyframes t-habla{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.3)}}
@keyframes t-sacudida{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px) rotate(-4deg)}40%{transform:translateX(6px) rotate(3deg)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
@keyframes t-salta{0%,100%{transform:translateY(0)}50%{transform:translateY(-6%)}}
@keyframes t-aparece{from{opacity:0;transform:translate(-50%,-30%) scale(.4)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
.t-sacude{transform-box:fill-box;transform-origin:bottom center;animation:t-sacudida .5s 2}
.t-paseo{position:absolute;width:6.5%;aspect-ratio:60/100;transform:translate(-50%,-100%);transition:left 1.6s cubic-bezier(.45,.05,.55,.95),top 1.6s cubic-bezier(.45,.05,.55,.95);pointer-events:none;z-index:2;will-change:left,top}
.t-paseo.andando svg{animation:t-salta .32s ease-in-out infinite}
.t-visita{position:absolute;width:6.5%;aspect-ratio:60/100;transform:translate(-50%,-100%);transition:left 1.2s cubic-bezier(.45,.05,.55,.95),top 1.2s cubic-bezier(.45,.05,.55,.95);will-change:left,top;pointer-events:none;z-index:3}
.t-visita.andando svg{animation:t-salta .32s ease-in-out infinite}
.t-efecto{position:absolute;transform:translate(-50%,-50%);pointer-events:none;z-index:4;animation:t-aparece .25s ease-out;width:16%;aspect-ratio:4/3}
.t-efecto svg{width:100%;height:100%}
@keyframes t-grr{0%{opacity:0;transform:translate(0,0) scale(.6)}20%{opacity:1;transform:translate(4px,-6px) scale(1.1)}60%{opacity:1;transform:translate(-3px,-14px) rotate(-6deg)}100%{opacity:0;transform:translate(6px,-26px) rotate(4deg)}}
.t-reche{position:absolute;width:7.5%;aspect-ratio:70/100;transform:translate(-50%,-100%);transition:left 1.8s cubic-bezier(.45,.05,.55,.95),top 1.8s cubic-bezier(.45,.05,.55,.95);pointer-events:none;z-index:3;will-change:left,top}
.t-reche.andando svg{animation:t-salta .32s ease-in-out infinite}
.t-reche-dice{position:absolute;transform:translate(-50%,-100%);width:max-content;max-width:46%;background:#fff;color:#1b1410;border:2px solid #1b1410;border-radius:8px;padding:5px 10px;font:600 13px/1.3 Barlow,system-ui,sans-serif;box-shadow:0 3px 0 #1b1410;z-index:5;animation:t-sube .3s ease-out}
.t-grr{position:absolute;z-index:5;font:800 18px/1 "Barlow Condensed",sans-serif;color:#ffd23f;-webkit-text-stroke:1px #1b1410;letter-spacing:.04em;animation:t-grr 1.4s ease-out infinite;pointer-events:none}
.t-toc{position:absolute;z-index:5;font:800 24px/1 "Barlow Condensed",sans-serif;color:#ffd23f;-webkit-text-stroke:1px #1b1410;transform:translate(-50%,-100%);animation:t-grr 0.7s ease-out infinite;pointer-events:none}
.t-rotulo{position:absolute;transform-origin:0 0;white-space:nowrap;line-height:1;font-family:"Barlow Condensed",Barlow,sans-serif;pointer-events:none}
.t-rotulo.der{transform:matrix(1,.5,0,1,0,0) translateY(-80%)}
.t-rotulo.izq{transform:matrix(1,-.5,0,1,0,0) translateY(-80%)}
.taller-escena{container-type:inline-size}
.t-grr.dos{animation-delay:.7s;font-size:14px}
@keyframes t-sube{from{opacity:0;transform:translate(-50%,8px)}to{opacity:1;transform:translate(-50%,0)}}
.taller-trabajando .t-brazos{animation:t-teclea .3s steps(2) infinite}
.t-brillo{animation:t-parpadeo 2.2s infinite}
.taller-durmiendo .t-z{animation:t-zz 2.6s infinite}
.taller-durmiendo .t-z2{animation-delay:1.3s}
.t-vapor{animation:t-humo 2s infinite}
.t-boca{transform-box:fill-box;transform-origin:center;animation:t-habla .25s steps(2) infinite}
@media(prefers-reduced-motion:reduce){.taller-escena *{animation:none!important;transition:none!important}}`;

// Lo que pone Juanjo cuando va a la mesa de otro: un trofeo si lo hizo bien, una colleja con su «¡PLAF!» si lo hizo mal.
export function efectoDeVisita(tipo: "bien" | "mal") {
  return tipo === "bien"
    ? `<svg viewBox="0 0 160 120" style="display:block;width:100%;aspect-ratio:160/120;overflow:visible" aria-hidden="true">
        <g fill="#ffd23f" stroke="#1b1410" stroke-width="3">
          <path d="M55 20h50v22c0 18-11 30-25 30S55 60 55 42z"/><path d="M55 26H40c0 16 8 24 18 24M105 26h15c0 16-8 24-18 24" fill="none"/>
          <rect x="72" y="72" width="16" height="14"/><rect x="58" y="86" width="44" height="10"/></g>
        <g fill="#ff7a1a"><rect x="20" y="10" width="6" height="6"/><rect x="132" y="16" width="6" height="6"/><rect x="28" y="64" width="5" height="5"/><rect x="128" y="62" width="6" height="6"/></g>
        <text x="80" y="114" text-anchor="middle" font-size="18" font-weight="800" fill="#ffd23f" stroke="#1b1410" stroke-width="4" paint-order="stroke" font-family="Barlow Condensed,sans-serif">¡BIEN HECHO!</text></svg>`
    : `<svg viewBox="0 0 160 120" style="display:block;width:100%;aspect-ratio:160/120;overflow:visible" aria-hidden="true">
        <polygon points="80,4 94,36 130,22 110,52 152,62 112,74 128,110 90,88 72,116 64,86 24,104 46,70 8,56 48,48 30,14 66,34" fill="#ffd23f" stroke="#1b1410" stroke-width="3"/>
        <polygon points="80,22 90,44 112,38 100,56 126,62 102,70 110,92 88,80 76,98 70,80 46,90 60,68 36,58 60,52 50,32 70,42" fill="#e8402a"/>
        <text x="80" y="70" text-anchor="middle" font-size="26" font-weight="800" fill="#fff" stroke="#1b1410" stroke-width="4" paint-order="stroke" font-family="Barlow Condensed,sans-serif">¡PLAF!</text></svg>`;
}

/** El monigote de pie (dibujo de 60×100 con los pies en 30,96). */
function dePie(c: string, estado: string, id: string, fot = 0, hablando = false) {
  return `${monigote(30, 96, c, estado, hablando, fot, id, false)}
    <rect x="22" y="72" width="7" height="24" fill="#2b2b33" stroke="#1b1410" stroke-width="1.2" shape-rendering="crispEdges"/>
    <rect x="31" y="72" width="7" height="24" fill="#2b2b33" stroke="#1b1410" stroke-width="1.2" shape-rendering="crispEdges"/>`;
}
/** Sentado en el sofá: el mismo monigote, con las piernas hacia delante. */
function sentado(c: string, estado: string, id: string, fot = 0) {
  return `${monigote(30, 96, c, estado, false, fot, id, false)}
    <rect x="12" y="70" width="18" height="7" fill="#2b2b33" stroke="#1b1410" stroke-width="1.2"/>
    <rect x="12" y="76" width="7" height="14" fill="#2b2b33" stroke="#1b1410" stroke-width="1.2"/>
    <rect x="10" y="88" width="10" height="4" fill="#1b1410"/>`;
}
const envolver = (dentro: string) => `<svg viewBox="0 0 60 100" style="width:100%;height:100%;overflow:visible" aria-hidden="true">${dentro}</svg>`;

/** El monigote suelto, para la visita de Juanjo. */
export function monigoteSuelto(c: string, estado: string, id = "jefe") {
  return envolver(dePie(c, estado, id));
}

/** Alguien que se mueve por el taller (o está en el sofá, o es Reche): se dibuja dentro de la escena, con su
 * profundidad, para que las mesas de delante lo tapen. x, y en baldosas; z, altura sobre el suelo. */
export type Figura = { id: string; c: string; x: number; y: number; z?: number; modo: "pie" | "sentado" | "reche"; estado: string; hablando?: boolean; andando?: boolean; plato?: string; sinPlato?: boolean; lleva?: "lleno" | "vacio" | "nada" };

function figuraSvg(f: Figura, fot: number) {
  const [px, py] = iso(f.x, f.y, f.z ?? 0);
  const bote = f.andando && Math.floor(fot / 2) % 2 ? -3 : 0;
  const dentro = f.modo === "reche" ? recheDentro(f.plato ?? platoDeHoy(), Boolean(f.hablando), f.sinPlato, f.lleva ?? "lleno") : f.modo === "sentado" ? sentado(f.c, f.estado, f.id, fot) : dePie(f.c, f.estado, f.id, fot, f.hablando);
  return `<ellipse cx="${px}" cy="${py}" rx="13" ry="5" fill="#000" opacity=".28"/><g transform="translate(${(px - 30).toFixed(1)} ${(py - 96 + bote).toFixed(1)})">${dentro}</g>`;
}

// ——— Reche ———
// El lore: antes era el dronero de la empresa, se hacía llamar «el Máquina» y no paraba de presumir; ahora sirve pasta
// en una Tagliatella de Almería. Cada vez que entra trae una pasta distinta (se ve en su plato) y suelta una frase.
// Las frases van rotando sin repetirse hasta haberlas dicho todas. {plato} lleva su artículo («unos rigatoni al pesto»).

/** Las pastas de Reche: cómo se llaman, qué forma tienen en el plato y de qué color es la salsa. */
export const PASTAS_DE_RECHE: { nombre: string; forma: "larga" | "corta" | "rellena" | "lamina"; salsa: string; tropezones?: string }[] = [
  { nombre: "unos espaguetis a la carbonara", forma: "larga", salsa: "#f6e7b4", tropezones: "#b5523b" },
  { nombre: "unos macarrones con chorizo", forma: "corta", salsa: "#d0362a", tropezones: "#7a1f14" },
  { nombre: "unos rollitos de lasaña boloñesa", forma: "lamina", salsa: "#c2402a" },
  { nombre: "unos tortellini de queso", forma: "rellena", salsa: "#f6e7b4" },
  { nombre: "unos raviolis de setas", forma: "rellena", salsa: "#a0744a", tropezones: "#5f3d22" },
  { nombre: "unos rigatoni al pesto", forma: "corta", salsa: "#5aa04a", tropezones: "#f4ecdc" },
  { nombre: "unos tallarines a la marinera", forma: "larga", salsa: "#e0603a", tropezones: "#2a2420" },
  { nombre: "unos fusilli a la arrabbiata", forma: "corta", salsa: "#e8402a", tropezones: "#7a1f14" },
  { nombre: "unos penne a los cuatro quesos", forma: "corta", salsa: "#f6e7b4", tropezones: "#e8c25a" },
  { nombre: "unos linguine con almejas", forma: "larga", salsa: "#f4ecdc", tropezones: "#3a3129" },
  { nombre: "unos ñoquis a la sorrentina", forma: "rellena", salsa: "#d0362a", tropezones: "#f4ecdc" },
  { nombre: "unos canelones de la abuela", forma: "lamina", salsa: "#f6e7b4" },
  { nombre: "unos espaguetis a la boloñesa", forma: "larga", salsa: "#c2402a", tropezones: "#7a3a22" },
  { nombre: "unos fettuccine Alfredo", forma: "larga", salsa: "#f8f0d0" },
  { nombre: "unos fideos tostados con alioli", forma: "corta", salsa: "#e0702a", tropezones: "#fff3c4" },
  { nombre: "unos farfalle con salmón", forma: "corta", salsa: "#f2a7a0", tropezones: "#e8604a" },
  { nombre: "unos pappardelle con ragú", forma: "larga", salsa: "#a8392a", tropezones: "#5f2a1a" },
  { nombre: "unos orecchiette con brócoli", forma: "corta", salsa: "#f4ecdc", tropezones: "#3f8f4a" },
  { nombre: "unos bucatini a la amatriciana", forma: "larga", salsa: "#d0362a", tropezones: "#f2a7a0" },
  { nombre: "unos espaguetis con tinta de calamar", forma: "larga", salsa: "#2a2a32", tropezones: "#f4ecdc" },
  { nombre: "unos tagliatelle con trufa", forma: "larga", salsa: "#f6e7b4", tropezones: "#3a3129" },
  { nombre: "unos macarrones gratinados", forma: "corta", salsa: "#e8a03a", tropezones: "#b5703a" },
  { nombre: "unos raviolones de calabaza", forma: "rellena", salsa: "#f09a3a", tropezones: "#3f8f4a" },
  { nombre: "unos espaguetis aglio e olio", forma: "larga", salsa: "#f3c35a", tropezones: "#3f8f4a" },
  { nombre: "unos tortelloni de espinacas", forma: "rellena", salsa: "#f4ecdc", tropezones: "#5aa04a" },
];

const FRASES_DE_RECHE = [
  // El dronero venido a menos
  "Antes volaba drones a 120 metros. Ahora vuelo {plato} hasta la mesa 7. Mismo pulso, menos glamur.",
  "Mi madre sigue diciendo a las vecinas que soy piloto. Técnicamente piloto un carrito con {plato}.",
  "Si alguien pregunta, esto lo he traído en dron. Repetid conmigo: en dron. Son {plato}.",
  "He grabado un vídeo a vista de pájaro de {plato}. Bueno, me he subido a una silla. Pero el plano es brutal.",
  "¿Sabéis cuántos kilómetros hago al día con la bandeja? Doce. ¿Y con el dron? Ninguno, porque me lo quitaron. Tomad {plato}.",
  "Con el dron cogía señal en Cabo de Gata. Ahora no cojo ni la wifi de la cocina. Os traigo {plato}.",
  "¿Os acordáis de mi foto aérea de la Alcazaba? Ahora es el fondo de pantalla de la caja registradora. Y yo, con {plato}.",
  "Os traigo {plato} y una idea de negocio: Pasta-Drone. Lo pides en el móvil y aterriza en tu plato. Busco socios. Y un dron.",
  "El cocinero dice que la pasta tiene que estar al dente. Yo estuve al dente en 2019, con el dron, y ahora mírame. {plato}.",
  "Lo he traído recto, sin derramar, como un dron. Bueno, como un dron sin batería: andando y sudando. Son {plato}.",
  "En mi currículum pone «piloto de élite». En mi delantal pone «Reche». Os dejo {plato} y me vuelvo a lo mío.",
  "Atención, que aterriza… ¡{plato}! Grrr, grrr. Es el ruido del motor. Lo hago con la boca, que el dron ya no lo tengo.",
  "Propuse hacer las entregas en dron y me ascendieron. A fregar. Os traigo {plato} para celebrarlo.",
  "De dronero cobraba por hora de vuelo. Ahora cobro por plato. Así que comed rápido, que hoy son {plato}.",
  "Esta noche he soñado que volvía a volar el dron. Me he despertado abrazado a una bandeja. Tomad, {plato}.",
  "Mi dron se llamaba Rayo. Ahora mi bandeja se llama Rayo. Rayo y yo os traemos {plato}.",
  "Me he comprado un dron de juguete para el bolsillo del delantal. Por si acaso. Por si vuelven los buenos tiempos. Mientras: {plato}.",
  // El Máquina que no se rinde
  "En la Tagliatella me llaman Reche. Yo les digo «el Máquina». Ellos dicen «Reche, la mesa 9». Así llevamos dos años. Tomad {plato}.",
  "Me han prohibido decir «el Máquina» delante de los clientes. Así que ahora lo digo bajito. El Máquina os trae {plato}.",
  "Me han nombrado empleado del mes. Bueno, lo he escrito yo en la pizarra, pero cuenta. Os traigo {plato}.",
  "No es por presumir, pero hoy he llevado nueve platos a la vez. Bueno, ocho. El noveno era {plato}, y es este.",
  "Un niño me ha pedido un autógrafo. Era para que le firmara la cuenta, pero yo lo cuento como autógrafo. Os dejo {plato}.",
  "Una señora me ha dicho que tengo cara de piloto. Le he dado las gracias y le he cobrado el pan. {plato} para el taller.",
  "Me he leído el manual del rallador tres veces. Soy oficialmente el que más sabe de rallar queso de Almería. Tomad {plato}.",
  "Un cliente me ha dicho «tú eras el del dron, ¿no?». Le he puesto doble de queso. Así funciono yo. Para vosotros, {plato}.",
  "Vengo a ofreceros {plato} y una charla de dos horas sobre mis años de dronero. La pasta es gratis. La charla, también, por desgracia.",
  "He hecho un curso de sumiller. De agua. Con gas o sin gas, yo os la marido con {plato}.",
  // El camarero desastre
  "Os traigo {plato}. Si os sobra, no lo tiréis: me lo como yo en el coche, llorando.",
  "Cuidado, que quema. Lo sé porque lo he probado por el camino. Control de calidad. Faltan dos, pero son {plato}.",
  "Grrr… perdón, es la garganta. Llevo toda la mañana gritando «¡marchando!» y ya me sale solo. Grrr. ¡Marchando {plato}!",
  "Traigo {plato}. Sin propina no hay parmesano. Son las normas. Las he puesto yo.",
  "He aparcado en doble fila, así que rápido: {plato}, cubiertos, servilletas y ¡que aproveche!",
  "¿Quién ha pedido {plato}? Nadie, ¿verdad? Lo sé. Pero me aburría y aquí al menos me escucháis.",
  "Si os llega un olor a gloria, es por {plato}. Si os llega otro olor, es que he venido corriendo desde la Rambla.",
  "Hoy el cocinero me ha dejado rallar el queso. Un paso más y me dan las llaves de la cámara. Os traigo {plato}.",
  "Traigo {plato}. Si alguien quiere tiramisú, que me lo pida bajito, que en la Tagliatella llevan la cuenta.",
  "Me he equivocado de mesa, de calle y de barrio, pero ya que estoy aquí… ¿queréis {plato}?",
  "El jefe me ha dicho que no salga con el delantal a la calle. Pues aquí estoy, con delantal y con {plato}. Rebelde que es uno.",
  "He tropezado en la puerta, pero el plato no se ha enterado. Reflejos de dronero. Aquí tenéis {plato}.",
  "Lo bueno de traer {plato} es que nadie me pregunta por qué vengo. Lo malo es que nadie me pregunta por el dron.",
  // De Almería
  "Vengo del puerto de mirar drones ajenos. Con nostalgia. Y con {plato}.",
  "En Almería hay 3.000 horas de sol al año y yo me paso 2.900 dentro de la Tagliatella. Al menos os traigo {plato}.",
  "Me han dicho que con este levante no se puede volar. Yo no vuelo, pero el mantel sí. Os traigo {plato}, bien sujetos.",
  "Pa' qué quiero yo el carné de piloto si ya domino el rallador. ¡Venga, {plato} para todos, quillo!",
  "Esto no es un plato, es una obra de arte. Bueno, son {plato}. Pero emplatados por el Máquina, que se nota.",
];

const FRASES_A_ALGUIEN = [
  "{nombre}, te he traído {plato}. Tú que trabajas tanto, come algo, que pareces un dron sin batería.",
  "{nombre}, mírame a los ojos. ¿Tú sabes quién era yo? El Máquina. Toma, {plato}.",
  "{nombre}, ya sé que no lo has pedido. Por eso es sorpresa. Son {plato}.",
  "{nombre}, si te comes esto me cuentas como cliente fijo y me suben el sueldo. Venga, {plato}.",
  "{nombre}, te veo agobiado. Yo también lo estaba cuando volaba por encima de la autovía. Prueba {plato}.",
  "{nombre}, no se lo digas a nadie: esto iba para la mesa 3. Pero tú me caes mejor. Son {plato}.",
  "{nombre}, tienes cara de que te gustan {plato}. Lo he notado desde la puerta. Bueno, desde la Tagliatella.",
  "{nombre}, si pregunta Juanjo, yo no he estado aquí y esto no son {plato}. Disfruta.",
  "{nombre}, ¿te he contado cuando grabé desde el aire la boda de mi primo? Siéntate… ah, que ya lo estás. Toma {plato} mientras.",
  "{nombre}, te dejo {plato} y mi teléfono, por si algún día montáis una flota de drones. Pienso en ti.",
  "{nombre}, eso de tu pantalla tiene muy mala pinta. Esto, en cambio, son {plato}.",
  "{nombre}, ¿tú tecleas o haces magia? Yo hacía magia con el mando del dron. Toma {plato}.",
  "{nombre}, aquí tienes {plato}. Si están fríos es culpa del ascensor. No hay ascensor. Pues culpa mía.",
  "Para {nombre}: {plato}. Con cariño, con queso y con un poquito de envidia por tu silla con ruedas.",
  "{nombre}, ¿me pones una reseña de cinco estrellas? Pon que soy el Máquina. Toma {plato}, que es un soborno.",
  "{nombre}, te he guardado el mejor sitio del plato: el del medio. Son {plato}. De nada.",
  "{nombre}, a ti te sirvo con la mano buena, la del mando del dron. Son {plato}.",
  "{nombre}, si me das un minuto te explico cómo aterrizar un dron en una terraza con viento. Si no, solo {plato}.",
];

// Cuando alguien ha hecho algo bien, Reche entra sin plato solo a decírselo.
const FRASES_MAQUINA = [
  "¡{nombre}, eres un máquina! Lo de «{logro}», de diez.",
  "{nombre}, ¡eres un máquina! Casi tanto como yo con el dron. Casi.",
  "Me han contado lo de «{logro}». {nombre}, eres un máquina. Grrr.",
  "¡Máquina! {nombre}, eres un máquina. Ya hay dos en este taller, y uno sirve pasta.",
  "{nombre}, vengo sin plato ni nada, solo a decirte que eres un máquina. Lo de «{logro}» me ha emocionado.",
  "He dejado esperando una mesa de doce para decirte esto, {nombre}: eres un máquina.",
  "{nombre}, «{logro}»… Eso no lo hacía yo ni con el dron nuevo. Eres un máquina. Me voy, que me riñen.",
  "En la Tagliatella ya se habla de ti, {nombre}. Bueno, hablo yo. Pero se habla. Eres un máquina.",
  "{nombre}, te paso oficialmente el título de Máquina. Solo por hoy. Mañana lo quiero de vuelta.",
  "¡Atención todo el mundo! {nombre} ha hecho «{logro}». Un aplauso. Más fuerte. Eso. Eres un máquina.",
  "{nombre}, me he enterado de lo de «{logro}» y se me ha caído una bandeja de la emoción. Eres un máquina. La bandeja la pagas tú.",
  "{nombre}, si yo hubiera hecho «{logro}», lo llevaría tatuado. Eres un máquina. Casi tanto como yo.",
];

/** Un paso que recorre toda la lista sin repetir antes de volver a empezar (un número sin divisores comunes con su largo). */
const pasoPara = (n: number) => [17, 13, 11, 7, 5, 3, 1].find((p) => n % p !== 0) ?? 1;
const turnoDe = <T,>(lista: T[], vez: number, desfase = 0) => lista[(((vez + desfase) * pasoPara(lista.length)) % lista.length + lista.length) % lista.length]!;

/** Lo que tarda la puerta en abrirse o cerrarse, y cuándo deja (o recoge) Reche el plato después de llegar a la mesa. */
export const ABRIR_PUERTA = 450;
export const SOLTAR_PLATO = 700;
/** Lo que tarda cada uno en comerse el plato, poco a poco (milisegundos). */
export const COMER_PLATO = 4 * 60_000;

/** A qué viene Reche esta vez: si hay un plato en alguna mesa, a recogerlo (el más antiguo); si no, a traer uno a
 * alguien que esté y no tenga plato. Devuelve la mesa y el plato. */
export function planDeReche(platos: { mesa: number; plato: string; desde: number }[], presentes: number[], vez: number) {
  const viejo = [...platos].sort((a, b) => a.desde - b.desde)[0];
  if (viejo) return { destino: viejo.mesa, recoge: true, plato: viejo.plato };
  const libres = presentes.filter((i) => !platos.some((p) => p.mesa === i));
  const lista = libres.length ? libres : presentes;
  return { destino: lista.length ? lista[Math.floor(Math.random() * lista.length)] : undefined, recoge: false, plato: platoDe(vez) };
}

// Cuando vuelve a por el plato vacío.
const FRASES_RECOGER = [
  "{nombre}, ¿qué tal {plato}? No contestes, se te ve en la cara. Me llevo el plato.",
  "{nombre}, ¿lo has rebañado con pan? Eso en la Tagliatella es de cinco estrellas. Me lo llevo.",
  "Plato vacío, cliente feliz, Máquina satisfecho. {nombre}, vuelvo pronto con más.",
  "{nombre}, me llevo el plato antes de que el cocinero lo eche de menos. Lo tengo prestado.",
  "Ni una miga, {nombre}. Así me gusta. En mis tiempos de dronero a esto lo llamábamos aterrizaje perfecto.",
  "{nombre}, si alguien pregunta, el plato se ha ido volando. En dron. Me lo llevo.",
  "{nombre}, ¿te has comido también el tenedor? No, aquí está. Vale. Me lo llevo todo.",
  "Recogida de platos, {nombre}. Servicio completo: traer, esperar y llevar. Como un dron, pero con barriga.",
  "{nombre}, mañana le toca a otro, que tengo que repartir cariño. Me llevo el plato.",
  "{nombre}, te pongo un diez comiendo. Y yo me pongo un once sirviendo. Me llevo el plato.",
  "{nombre}, plato limpio: o estaba buenísimo o tenías un hambre… Yo prefiero pensar lo primero.",
  "{nombre}, ¿sabes cuántos platos vacíos he recogido hoy? Todos. Soy el Máquina. Me llevo este.",
];

/** La pasta de cada visita (va cambiando: nunca la misma dos veces seguidas). */
export const platoDe = (vez: number) => turnoDe(PASTAS_DE_RECHE, vez, 3).nombre;
/** La de hoy, para lo que no va ligado a una visita. */
export const platoDeHoy = (fecha = new Date()) => platoDe(fecha.getDate() + fecha.getMonth() * 31);

export function fraseDeReche(vez: number, plato = platoDe(vez), nombre?: string, maquina?: string | null, recoge = false) {
  if (recoge) return conMayuscula(turnoDe(FRASES_RECOGER, vez).replaceAll("{nombre}", nombre ?? "chaval").replaceAll("{plato}", plato));
  if (nombre && maquina !== undefined && maquina !== null)
    return turnoDe(FRASES_MAQUINA, vez).replaceAll("{nombre}", nombre).replaceAll("{logro}", corta(maquina, 40));
  // A veces le habla a quien tiene delante; otras suelta lo suyo para todo el taller.
  if (nombre && vez % 3 === 0) return conMayuscula(turnoDe(FRASES_A_ALGUIEN, Math.floor(vez / 3)).replaceAll("{nombre}", nombre).replaceAll("{plato}", plato));
  return conMayuscula(turnoDe(FRASES_DE_RECHE, vez).replaceAll("{plato}", plato));
}
// «{plato}» al principio de una frase («¡{plato}!», «{plato} para el taller») tiene que empezar en mayúscula.
const conMayuscula = (t: string) => t.replace(/(^|[.!?¡¿:]\s+|¡)(unos|una|un)\b/g, (_, a: string, b: string) => a + b[0]!.toUpperCase() + b.slice(1));

// Reche: de vez en cuando entra en el taller con su plato de pasta. Antes era dronero; ahora sirve pasta.
// Un hombre medio calvo, con barba y algo de barriga, con delantal.

export function recheSuelto(plato: string, hablando: boolean, sinPlato = false, lleva: "lleno" | "vacio" | "nada" = "lleno") {
  return `<svg viewBox="0 0 70 100" style="width:100%;height:100%;overflow:visible" aria-hidden="true">${recheDentro(plato, hablando, sinPlato, lleva)}</svg>`;
}
function recheDentro(plato: string, hablando: boolean, sinPlato = false, lleva: "lleno" | "vacio" | "nada" = "lleno") {
  // Cada pasta, con su forma y su salsa: larga (hebras), corta (tubitos), rellena (cuadraditos) o lámina (capas).
  const p = PASTAS_DE_RECHE.find((x) => x.nombre === plato) ?? PASTAS_DE_RECHE[0]!;
  const O = "#c9952e";
  const pasta =
    p.forma === "corta"
      ? [0, 1, 2, 3, 4, 5].map((k) => `<rect x="${43 + (k % 3) * 5}" y="${45.5 + Math.floor(k / 3) * 3}" width="4" height="2.5" rx="1" fill="#f3c35a" stroke="${O}" stroke-width=".6"/>`).join("")
      : p.forma === "rellena"
        ? [0, 1, 2, 3].map((k) => `<rect x="${43.5 + (k % 2) * 7}" y="${45 + Math.floor(k / 2) * 3.5}" width="5.5" height="3.5" rx="1" fill="#f6d27a" stroke="${O}" stroke-width=".7"/>`).join("")
        : p.forma === "lamina"
          ? `<rect x="43" y="43" width="14" height="7" fill="#f6d27a" stroke="${O}" stroke-width=".7"/><rect x="43" y="45.2" width="14" height="1.4" fill="${p.salsa}"/><rect x="43" y="47.6" width="14" height="1.2" fill="#f4ecdc"/>`
          : [0, 1, 2].map((k) => `<path d="M${43 + k * 2} ${50 - k} q4 -4 8 0 t6 0" stroke="#f3c35a" stroke-width="1.6" fill="none"/>`).join("");
  const salsa = `<ellipse cx="50" cy="48.5" rx="${p.forma === "lamina" ? 4 : 6}" ry="2.4" fill="${p.salsa}" opacity="${p.forma === "lamina" ? 0.9 : 0.85}"/>`;
  const tropezones = p.tropezones ? `<circle cx="47" cy="47.5" r="1.3" fill="${p.tropezones}"/><circle cx="53" cy="48.6" r="1.1" fill="${p.tropezones}"/><circle cx="50.5" cy="46.4" r=".9" fill="${p.tropezones}"/>` : "";
  return `
    ${monigote(30, 96, "#f4ecdc", "trabajando", hablando, 0, "reche", false, !sinPlato && lleva === "nada")}
    <path d="M21 57 Q18.5 65 22.5 73 H37.5 Q42 65 39 57 Z" fill="#f4ecdc" stroke="#1b1410" stroke-width="1.3"/>
    <path d="M35 58 Q39.5 65 36.5 72.5 H37.5 Q42 65 39 57 Z" fill="#000" opacity=".1"/>
    <path d="M25 59 L27 53.5 M35 59 L33 53.5" stroke="#c9541a" stroke-width="1.6"/>
    <path d="M24 59 H36 L37.8 74.5 Q30 77 22.2 74.5 Z" fill="#ff7a1a" stroke="#1b1410" stroke-width="1.1"/>
    <rect x="27" y="66" width="6" height="4" fill="#e0601a" stroke="#1b1410" stroke-width=".8"/>
    <path d="M22.6 63.5 H37.4" stroke="#c9541a" stroke-width="1.4"/>
    <rect x="22" y="72" width="7" height="24" fill="#2b2b33" stroke="#1b1410" stroke-width="1.2" shape-rendering="crispEdges"/>
    <rect x="31" y="72" width="7" height="24" fill="#2b2b33" stroke="#1b1410" stroke-width="1.2" shape-rendering="crispEdges"/>
    ${(() => {
      // Su brazo derecho, uno solo: con el pulgar arriba, o doblado sujetando el plato (el plato va encima de la mano).
      // Con las manos vacías lleva el brazo normal del monigote y aquí no se pinta nada.
      const O = "#1b1410";
      const piel = "#f0c39b";
      const hombro = `<rect x="40" y="47" width="7" height="10" rx="2" fill="#f4ecdc" stroke="${O}" stroke-width="1.3"/><rect x="40" y="47" width="7" height="10" rx="2" fill="#000" opacity=".15"/>`;
      const antebrazo = (d: string) => `<path d="${d}" stroke="${O}" stroke-width="6.4" stroke-linecap="round" fill="none"/><path d="${d}" stroke="${piel}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
      if (sinPlato)
        return `${hombro}${antebrazo("M44 55 L47 43")}<rect x="44.5" y="37" width="6" height="7" rx="2" fill="${piel}" stroke="${O}" stroke-width="1"/><rect x="46.5" y="32.5" width="2.5" height="5" rx="1" fill="${piel}" stroke="${O}" stroke-width=".8"/>`;
      if (lleva === "nada") return "";
      const plato = `<ellipse cx="51" cy="51" rx="14" ry="4.6" fill="#ffffff" stroke="${O}" stroke-width="1.5"/><ellipse cx="51" cy="50.4" rx="9" ry="2.8" fill="none" stroke="#d6dbe1" stroke-width="1"/>`;
      const dentro = lleva === "vacio"
        ? `<circle cx="48" cy="50.5" r=".9" fill="${p.salsa}"/><circle cx="54" cy="50" r=".8" fill="${p.salsa}"/><line x1="52" y1="50" x2="59" y2="46.5" stroke="#9aa3ad" stroke-width="1.5" stroke-linecap="round"/>`
        : `<g transform="translate(1 1)"><ellipse cx="50" cy="48" rx="8.5" ry="3.6" fill="#f3c35a"/>${pasta}${salsa}${tropezones}</g>
           <path class="t-vapor" d="M47 42 q-2 -4 1 -8 M53 42 q-2 -4 1 -8" stroke="#ffffff" stroke-width="1.3" fill="none"/>`;
      // El antebrazo va por debajo del plato: se ve el codo y la mano asomando bajo el borde.
      return `${hombro}${antebrazo("M44 56 L50 54")}${plato}${dentro}`;
    })()}
  `;
}

/** Pinta el SVG del taller en un lienzo a poca resolución y lo amplía un número exacto de veces (cada punto del dibujo
 * ocupa 2, 3 o 4 píxeles de la pantalla, sin medios píxeles), con bordes duros: así se ve en píxel nítido, no
 * difuminado. Solo en el navegador. */
export function pintarEnLienzo(lienzo: HTMLCanvasElement, svg: string) {
  // Un solo dibujo a la vez: en el móvil, pasar el SVG a imagen puede tardar más que lo que hay entre fotograma y
  // fotograma, y si se lanzaban todos se amontonaban hasta colgar la app. Si llega otro mientras se dibuja, se guarda
  // solo el último y se pinta al acabar; si es igual que el que ya está pintado, no se hace nada.
  const estado = (lienzo as HTMLCanvasElement & { _taller?: { enCurso: boolean; pendiente: string | null; ultimo: string } })._taller ??= {
    enCurso: false,
    pendiente: null,
    ultimo: "",
  };
  if (svg === estado.ultimo && !estado.enCurso) return;
  if (estado.enCurso) {
    estado.pendiente = svg;
    return;
  }
  estado.enCurso = true;
  estado.ultimo = svg;
  const caja = lienzo.parentElement?.clientWidth || 900;
  const dpr = window.devicePixelRatio || 1;
  const fisico = caja * dpr;
  const veces = Math.max(1, Math.round(fisico / 800));
  const ancho = Math.floor(fisico / veces);
  const alto = Math.round((ancho * ALTO) / ANCHO);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const img = new Image();
  const siguiente = () => {
    URL.revokeObjectURL(url);
    estado.enCurso = false;
    const otro = estado.pendiente;
    estado.pendiente = null;
    if (otro && otro !== estado.ultimo) pintarEnLienzo(lienzo, otro);
  };
  img.onload = () => {
    if (lienzo.width !== ancho) lienzo.width = ancho;
    if (lienzo.height !== alto) lienzo.height = alto;
    lienzo.style.width = `${(ancho * veces) / dpr}px`;
    lienzo.style.height = `${(alto * veces) / dpr}px`;
    // El retoque de color lo hace la pantalla (más ligero que hacerlo al dibujar cada fotograma).
    if (!lienzo.style.filter) lienzo.style.filter = "saturate(1.3) contrast(1.1) brightness(1.05)";
    const ctx = lienzo.getContext("2d");
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, ancho, alto);
      ctx.drawImage(img, 0, 0, ancho, alto);
    }
    siguiente();
  };
  img.onerror = siguiente;
  img.src = url;
}

/**
 * Pinta el taller por capas: la sala (`fondo`, que cambia poco) se pasa a imagen solo cuando cambia; la gente que se
 * mueve (`frente`, pocas cosas) en cada fotograma; y la luz de la noche (`velo`) la pone el propio lienzo. Así el
 * móvil no vuelve a dibujar 1.500 cosas cada vez que alguien da un paso. Una sola conversión a la vez por capa.
 */
export function pintarPorCapas(lienzo: HTMLCanvasElement, capas: { fondo: string; frente: string; velo?: Velo }) {
  type Capa = { svg: string; img: HTMLImageElement | null; enCurso: boolean; pendiente: string | null };
  const e = ((lienzo as unknown as { _capas?: { fondo: Capa; frente: Capa; velo?: Velo; base?: HTMLCanvasElement; baseDe?: HTMLImageElement } })._capas ??= {
    fondo: { svg: "", img: null, enCurso: false, pendiente: null },
    frente: { svg: "", img: null, enCurso: false, pendiente: null },
  });
  e.velo = capas.velo;
  const componer = () => {
    if (!e.fondo.img) return;
    const caja = lienzo.parentElement?.clientWidth || 900;
    const dpr = window.devicePixelRatio || 1;
    const fisico = caja * dpr;
    const veces = Math.max(1, Math.round(fisico / 800));
    const ancho = Math.floor(fisico / veces);
    const alto = Math.round((ancho * ALTO) / ANCHO);
    if (lienzo.width !== ancho) lienzo.width = ancho;
    if (lienzo.height !== alto) lienzo.height = alto;
    lienzo.style.width = `${(ancho * veces) / dpr}px`;
    lienzo.style.height = `${(alto * veces) / dpr}px`;
    const ctx = lienzo.getContext("2d");
    if (!ctx) return;
    // El retoque de color se hace al dibujar (la sala, una vez cada vez que cambia; la gente, que es poco, cada vez):
    // como filtro de la pantalla sobre un lienzo tan grande, el móvil lo recalculaba entero a cada paso.
    const RETOQUE = "saturate(1.3) contrast(1.1) brightness(1.05)";
    if (!e.base || e.baseDe !== e.fondo.img || e.base.width !== ancho) {
      const base = e.base ?? document.createElement("canvas");
      base.width = ancho;
      base.height = alto;
      const b = base.getContext("2d");
      if (b) {
        b.imageSmoothingEnabled = false;
        b.filter = RETOQUE;
        b.clearRect(0, 0, ancho, alto);
        b.drawImage(e.fondo.img, 0, 0, ancho, alto);
      }
      e.base = base;
      e.baseDe = e.fondo.img;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.filter = "none";
    ctx.clearRect(0, 0, ancho, alto);
    ctx.drawImage(e.base, 0, 0);
    if (e.frente.img && e.frente.svg) {
      ctx.filter = RETOQUE;
      ctx.drawImage(e.frente.img, 0, 0, ancho, alto);
      ctx.filter = "none";
    }
    const v = e.velo;
    if (v && v.opacidad > 0) {
      const k = ancho / ANCHO;
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = v.opacidad;
      ctx.fillStyle = v.color;
      ctx.fillRect(0, 0, ancho, alto);
      if (v.luces.length) {
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = v.luzOpacidad;
        ctx.fillStyle = "#ffd27a";
        for (const [cx, cy] of v.luces) {
          ctx.beginPath();
          ctx.ellipse(cx * k, cy * k, 70 * k, 35 * k, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
  };
  const cargar = (c: Capa, svg: string) => {
    if (svg === c.svg && !c.enCurso) return;
    if (c.enCurso) {
      c.pendiente = svg;
      return;
    }
    c.enCurso = true;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const img = new Image();
    const fin = (bien: boolean) => {
      URL.revokeObjectURL(url);
      c.enCurso = false;
      if (bien) {
        c.img = img;
        c.svg = svg;
        componer();
      }
      const otro = c.pendiente;
      c.pendiente = null;
      if (otro && otro !== c.svg) cargar(c, otro);
    };
    img.onload = () => fin(true);
    img.onerror = () => fin(false);
    img.src = url;
  };
  cargar(e.fondo, capas.fondo);
  if (capas.frente !== e.frente.svg) cargar(e.frente, capas.frente);
  else componer();
}

/** Lo que hace cada fotograma: la sala solo se vuelve a montar si ha cambiado algo de ella (no la gente). */
export function pintarTaller(
  lienzo: HTMLCanvasElement,
  agentes: AgenteEnEscena[],
  pizarra: { version?: string | null; texto?: string | null } | null,
  hora: number,
  habla: string | null,
  opciones: Opciones,
  t: number,
) {
  const base: Opciones = { ...opciones, fotograma: Math.floor(t / 110), fotogramaFondo: fotogramaDelFondo(t) };
  const { figuras: _f, fotograma: _g, ...resto } = base;
  const clave = JSON.stringify([agentes, pizarra, hora, habla, resto]);
  const c = lienzo as unknown as { _fondo?: { clave: string; svg: string } };
  if (!c._fondo || c._fondo.clave !== clave) c._fondo = { clave, svg: escenaDelTaller(agentes, pizarra, hora, habla, { ...base, capa: "fondo" }).svg };
  const frente = escenaDelTaller(agentes, pizarra, hora, habla, { ...base, capa: "frente" });
  pintarPorCapas(lienzo, { fondo: c._fondo.svg, frente: frente.svg, velo: frente.velo });
}

/** Cada cuánto cambian las pantallas, ruedecitas y vapor (lo que no anda): en el móvil, despacio, porque cada cambio
 * obliga a volver a pasar la sala entera a imagen. */
export function fotogramaDelFondo(t: number) {
  const movil = typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || (window.innerWidth || 1000) < 820);
  return movil ? Math.floor(t / 1320) * 12 : Math.floor(t / 110);
}

/** Cada cuánto se repinta el taller (milisegundos): en el móvil, menos a menudo, para que no se caliente ni se cuelgue. */
export function cadaCuantoPintar(moviendose: boolean) {
  const movil = typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || (window.innerWidth || 1000) < 820);
  return movil ? (moviendose ? 90 : 400) : moviendose ? 33 : 110;
}

export function monigoteSentado(c: string, estado: string, id: string, fotograma = 0) {
  return envolver(sentado(c, estado, id, fotograma));
}

// ——— Movimientos: quién anda por el taller y por dónde, calculado al momento (para pintarlo suave) ———

export type Movimientos = {
  /** Juanjo va a la mesa de otro (índice en la lista de agentes): trofeo o colleja. */
  visita?: { destino: number; tipo: "bien" | "mal"; fase: "sale" | "ida" | "efecto" | "vuelta"; t: number } | null;
  /** Alguien (índice) se va al sofá o a la cafetera. */
  paseo?: { quien: number; destino: "sofa" | "cafe"; fase: "sale" | "ida" | "alli" | "vuelta"; t: number } | null;
  reche?: { fase: "llama" | "entra" | "camina" | "habla" | "vuelve" | "cierra"; t: number; vez?: number; destino?: number; maquina?: boolean; logro?: string; recoge?: boolean; plato?: string } | null;
  /** Los platos que ha dejado Reche en las mesas (se comen poco a poco y él vuelve a por ellos). */
  platos?: { mesa: number; plato: string; desde: number }[];
  /** Alguien que llega a la oficina (entra por la puerta hasta su silla) o se va a dormir (de su silla a la puerta). */
  idas?: { quien: number; hacia: "dentro" | "fuera"; t: number }[];
  /** Juanjo hace la ronda entre las mesas: va de un punto a otro (o se queda mirando, si parado). */
  ronda?: { desde: [number, number]; hasta: [number, number]; t: number; parado: boolean; mira?: number } | null;
};
export const DURACION_PASO = { visita: 1200, paseo: 1600, reche: 1850 };

// ——— Andar por los pasillos: la sala en una cuadrícula de medias baldosas, los muebles ocupan su sitio y cada uno
// busca el camino más corto rodeándolos (A*, sin cortar esquinas). Nadie atraviesa una mesa ni se sube al sofá. ———
const CELDA = 0.5;
const COLS = FONDO_X / CELDA;
const FILAS = FONDO_Y / CELDA;
const MUEBLES: [number, number, number, number][] = [
  ...MESAS_T.map(([x, y]) => [x, y, 2, 1] as [number, number, number, number]),
  [SOFA.x - 0.2, SOFA.y - 0.05, SOFA.ancho + 0.45, 0.95], // sofá
  [0.3, 9.95, 0.8, 0.9], // cafetera, en el rincón de delante
  [0.3, 6.5, 0.9, 3.0], // moto
  [0.3, 0.85, 0.9, 0.9], // neumáticos, en el rincón del fondo a la izquierda
  // Las sillas (con o sin nadie): se rodean, no se atraviesan.
  ...MESAS_T.map(([x, y]) => [x + 0.7, y - 0.75, 0.6, 0.5] as [number, number, number, number]),
  [7.2, 0.1, 1.3, 0.65], // carro de herramientas
];
const MARGEN = 0.2;
let libre: boolean[] | null = null;
function celdasLibres() {
  if (libre) return libre;
  const m: boolean[] = [];
  for (let f = 0; f < FILAS; f++)
    for (let c = 0; c < COLS; c++) {
      const x = (c + 0.5) * CELDA;
      const y = (f + 0.5) * CELDA;
      m.push(
        x > 0.25 && y > 0.25 && x < FONDO_X - 0.25 && y < FONDO_Y - 0.25 &&
          !MUEBLES.some(([mx, my, w, d]) => x > mx - MARGEN && x < mx + w + MARGEN && y > my - MARGEN && y < my + d + MARGEN),
      );
    }
  libre = m;
  return m;
}
const celdaDe = ([x, y]: [number, number]): [number, number] => [
  Math.min(COLS - 1, Math.max(0, Math.floor(x / CELDA))),
  Math.min(FILAS - 1, Math.max(0, Math.floor(y / CELDA))),
];
const centroDe = (c: number, f: number): [number, number] => [(c + 0.5) * CELDA, (f + 0.5) * CELDA];
function cercanaLibre([c, f]: [number, number]): [number, number] {
  const L = celdasLibres();
  if (L[f * COLS + c]) return [c, f];
  for (let r = 1; r < 6; r++)
    for (let dc = -r; dc <= r; dc++)
      for (let df = -r; df <= r; df++) {
        const cc = c + dc;
        const ff = f + df;
        if (cc >= 0 && ff >= 0 && cc < COLS && ff < FILAS && L[ff * COLS + cc]) return [cc, ff];
      }
  return [c, f];
}
const rutas = new Map<string, [number, number][]>();
export function ruta(desde: [number, number], hasta: [number, number]): [number, number][] {
  const clave = `${desde.join(",")}>${hasta.join(",")}`;
  const hecha = rutas.get(clave);
  if (hecha) return hecha;
  const L = celdasLibres();
  const [c0, f0] = cercanaLibre(celdaDe(desde));
  const [c1, f1] = cercanaLibre(celdaDe(hasta));
  const n = COLS * FILAS;
  const g = new Float64Array(n).fill(Infinity);
  const de = new Int32Array(n).fill(-1);
  const inicio = f0 * COLS + c0;
  const fin = f1 * COLS + c1;
  const abierto = new Set<number>([inicio]);
  g[inicio] = 0;
  const h = (i: number) => Math.hypot((i % COLS) - c1, Math.floor(i / COLS) - f1);
  while (abierto.size) {
    let mejor = -1;
    let valor = Infinity;
    for (const i of abierto) {
      const v = g[i]! + h(i);
      if (v < valor) {
        valor = v;
        mejor = i;
      }
    }
    if (mejor === fin) break;
    abierto.delete(mejor);
    const c = mejor % COLS;
    const f = Math.floor(mejor / COLS);
    for (let dc = -1; dc <= 1; dc++)
      for (let df = -1; df <= 1; df++) {
        if (!dc && !df) continue;
        const cc = c + dc;
        const ff = f + df;
        if (cc < 0 || ff < 0 || cc >= COLS || ff >= FILAS) continue;
        const j = ff * COLS + cc;
        if (!L[j]) continue;
        if (dc && df && (!L[f * COLS + cc] || !L[ff * COLS + c])) continue; // sin cortar esquinas
        const ng = g[mejor]! + (dc && df ? Math.SQRT2 : 1);
        if (ng < g[j]!) {
          g[j] = ng;
          de[j] = mejor;
          abierto.add(j);
        }
      }
  }
  const celdas: [number, number][] = [];
  if (g[fin] !== Infinity) for (let i = fin; i !== -1; i = de[i]!) celdas.unshift(centroDe(i % COLS, Math.floor(i / COLS)));
  // Sin los puntos que van en línea recta, y con el principio y el final exactos.
  const limpio: [number, number][] = [desde];
  for (let k = 0; k < celdas.length; k++) {
    const a = celdas[k - 1];
    const b = celdas[k]!;
    const c = celdas[k + 1];
    if (!a || !c || (b[0] - a[0]) * (c[1] - b[1]) !== (b[1] - a[1]) * (c[0] - b[0])) limpio.push(b);
  }
  limpio.push(hasta);
  rutas.set(clave, limpio);
  return limpio;
}
const largo = (r: [number, number][]) => r.slice(1).reduce((t, p, k) => t + Math.hypot(p[0] - r[k]![0], p[1] - r[k]![1]), 0);
/** Paso tranquilo, en baldosas por segundo. */
export const PASO = 2.4;
/** Lo que tarda en ir andando de un sitio a otro (milisegundos). */
export const tiempoDeRuta = (desde: [number, number], hasta: [number, number]) => Math.round((largo(ruta(desde, hasta)) / PASO) * 1000);
function alo(desde: [number, number], hasta: [number, number], t0: number, ahora: number): [number, number, boolean] {
  const r = ruta(desde, hasta);
  const total = largo(r);
  let d = Math.max(0, ((ahora - t0) / 1000) * PASO);
  if (d >= total) return [hasta[0], hasta[1], false];
  for (let k = 1; k < r.length; k++) {
    const a = r[k - 1]!;
    const b = r[k]!;
    const tramo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= tramo) {
      const e = tramo ? d / tramo : 0;
      return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, true];
    }
    d -= tramo;
  }
  return [hasta[0], hasta[1], false];
}

/** Adónde va Reche: delante de la mesa de alguien (índice), o al centro si no se dice. Un poco a la derecha para no
 * taparse con Juanjo si estuviera allí. */
export const destinoDeReche = (i?: number): [number, number] => (i === undefined || !MESAS_T[i] ? SITIO.centro : [MESAS_T[i]![0] + 1.4, MESAS_T[i]![1] + 1.5]);

export function figurasDe(mov: Movimientos, agentes: AgenteEnEscena[], ahora: number) {
  const figuras: Figura[] = [];
  const ausente: string[] = [];
  let efecto: { tipo: "bien" | "mal"; x: number; y: number } | null = null;
  const v = mov.visita;
  if (v && agentes[0] && agentes[v.destino]) {
    const jefe = agentes[0];
    ausente.push(jefe.id);
    const silla = sillaDe(0);
    const lado = alLadoDe(v.destino);
    const [x, y, andando] =
      v.fase === "ida" ? alo(silla, lado, v.t, ahora) : v.fase === "vuelta" ? alo(lado, silla, v.t, ahora) : v.fase === "efecto" ? [...lado, false] as [number, number, boolean] : [...silla, false] as [number, number, boolean];
    figuras.push({ id: jefe.id, c: jefe.c, x, y, modo: "pie", estado: "trabajando", andando });
    if (v.fase === "efecto") {
      const [ex, ey] = enPorcentaje(sillaDe(v.destino)[0], sillaDe(v.destino)[1], 95);
      efecto = { tipo: v.tipo, x: ex, y: ey };
    }
  }
  // Quien duerme no está en la oficina: su silla, vacía. Quien llega o se va, andando entre su silla y la puerta.
  agentes.forEach((a) => {
    if (a.estado === "durmiendo") ausente.push(a.id);
  });
  let puertaPorIdas = false;
  for (const ida of mov.idas ?? []) {
    const a = agentes[ida.quien];
    if (!a) continue;
    const silla = sillaDe(ida.quien);
    const [desde, hasta] = ida.hacia === "dentro" ? [SITIO.puerta, silla] : [silla, SITIO.puerta];
    const [x, y, andando] = alo(desde, hasta, ida.t, ahora);
    if (!andando) continue;
    if (!ausente.includes(a.id)) ausente.push(a.id);
    figuras.push({ id: a.id, c: a.c, x, y, modo: "pie", estado: "trabajando", andando });
    const lejos = Math.hypot(x - SITIO.puerta[0], y - SITIO.puerta[1]);
    if (lejos < 1.4) puertaPorIdas = true;
  }
  const rd = mov.ronda;
  if (rd && !v && agentes[0]) {
    const jefe = agentes[0];
    ausente.push(jefe.id);
    const [x, y, andando] = rd.parado ? ([...rd.hasta, false] as [number, number, boolean]) : alo(rd.desde, rd.hasta, rd.t, ahora);
    figuras.push({ id: jefe.id, c: jefe.c, x, y, modo: "pie", estado: "trabajando", andando });
  }
  const p = mov.paseo;
  if (p && agentes[p.quien]) {
    const a = agentes[p.quien]!;
    ausente.push(a.id);
    const silla = sillaDe(p.quien);
    const sitio = p.destino === "sofa" ? SITIO.frenteSofa : SITIO.cafe;
    // Sentarse y levantarse del sofá con un paso corto (sin saltar de golpe del pasillo al asiento).
    const SENTAR = 450;
    const BORDE_SOFA: [number, number] = [SITIO.sofa[0], SOFA.y + 0.95]; // de pie justo delante del asiento, sin pisarlo
    const paso = (de: [number, number], a: [number, number], e: number): [number, number] => [de[0] + (a[0] - de[0]) * e, de[1] + (a[1] - de[1]) * e];
    if (p.destino === "sofa" && p.fase === "alli" && ahora - p.t >= SENTAR) figuras.push({ id: a.id, c: a.c, x: SITIO.sofa[0], y: SITIO.sofa[1], z: -14, modo: "sentado", estado: a.estado });
    else if (p.destino === "sofa" && p.fase === "alli") {
      const [x, y] = paso(SITIO.frenteSofa, BORDE_SOFA, Math.max(0, ahora - p.t) / SENTAR);
      figuras.push({ id: a.id, c: a.c, x, y, modo: "pie", estado: "esperando", andando: true });
    } else if (p.destino === "sofa" && p.fase === "vuelta" && ahora - p.t < SENTAR) {
      const [x, y] = paso(BORDE_SOFA, SITIO.frenteSofa, Math.max(0, ahora - p.t) / SENTAR);
      figuras.push({ id: a.id, c: a.c, x, y, modo: "pie", estado: "trabajando", andando: true });
    } else {
      const t0 = p.destino === "sofa" && p.fase === "vuelta" ? p.t + SENTAR : p.t;
      const [x, y, andando] = p.fase === "ida" ? alo(silla, sitio, t0, ahora) : p.fase === "vuelta" ? alo(sitio, silla, t0, ahora) : p.fase === "alli" ? [...sitio, false] as [number, number, boolean] : [...silla, false] as [number, number, boolean];
      figuras.push({ id: a.id, c: a.c, x, y, modo: "pie", estado: p.fase === "alli" ? "esperando" : "trabajando", andando });
    }
  }
  const r = mov.reche;
  let toc: [number, number] | null = null;
  let recheDice: [number, number] | null = null;
  // La puerta: cerrada mientras llama; al entrar se abre poco a poco (él espera en el umbral) y se cierra cuando se ha
  // alejado; al irse se abre según se acerca y se cierra detrás de él.
  let apertura = puertaPorIdas ? 1 : 0;
  if (r) {
    const e = ahora - r.t;
    if (r.fase === "llama") toc = enPorcentaje(SITIO.puerta[0], SITIO.puerta[1], 120);
    else if (r.fase === "cierra") apertura = Math.max(apertura, 1 - e / ABRIR_PUERTA);
    else {
      const meta = destinoDeReche(r.destino);
      const [x, y, andando] =
        r.fase === "entra" || r.fase === "camina" ? alo(SITIO.puerta, meta, r.t + (r.fase === "entra" ? ABRIR_PUERTA : 0), ahora) : r.fase === "vuelve" ? alo(meta, SITIO.puerta, r.t, ahora) : [...meta, false] as [number, number, boolean];
      const cerca = Math.max(0, Math.min(1, (1.8 - Math.hypot(x - SITIO.puerta[0], y - SITIO.puerta[1])) / 0.6));
      apertura = Math.max(apertura, r.fase === "entra" && e < ABRIR_PUERTA ? e / ABRIR_PUERTA : r.fase === "habla" ? 0 : cerca);
      // Qué lleva en la mano: el plato lleno (lo deja en la mesa al hablar), el vacío (lo recoge) o nada.
      const lleva: Figura["lleva"] = r.recoge
        ? r.fase === "vuelve" || (r.fase === "habla" && e > SOLTAR_PLATO) ? "vacio" : "nada"
        : r.fase === "entra" || r.fase === "camina" || (r.fase === "habla" && e < SOLTAR_PLATO) ? "lleno" : "nada";
      figuras.push({ id: "reche", c: "#f4ecdc", x, y, modo: "reche", estado: "trabajando", hablando: r.fase === "habla", andando, sinPlato: Boolean(r.maquina), plato: r.plato ?? platoDe(r.vez ?? 0), lleva });
      if (r.fase === "habla") recheDice = enPorcentaje(meta[0], meta[1], 130);
    }
  }
  const puertaAbierta = apertura;
  const platos: PlatoEnMesa[] = (mov.platos ?? []).map((p) => ({ mesa: p.mesa, plato: p.plato, comido: Math.min(1, (ahora - p.desde) / COMER_PLATO) }));
  const moviendose = figuras.some((f) => f.andando);
  return { figuras, ausente, efecto, toc, recheDice, puertaAbierta, moviendose, platos };
}

// ——— La charla del taller: sale de lo que está pasando de verdad (lo que apunta cada agente, lo que salió bien o mal,
// la versión en pruebas, la hora, Reche, quién se ha ido al sofá). Nada inventado sobre el trabajo. ———
export type QuienHabla = { id: string; corto: string; estado: string; ahora?: string | null; ultimo?: string | null };
export type Contexto = {
  gente: QuienHabla[];
  registro: { agente: string; texto: string; resultado?: "bien" | "mal" | null; cuando: string }[];
  version?: string | null;
  hora: number;
  reche?: boolean;
  /** A quién ha ido a ver Reche, y si es para decirle «eres un máquina». */
  recheA?: string | null;
  recheMaquina?: boolean;
  paseo?: { id: string; destino: "sofa" | "cafe" } | null;
  /** A quién está mirando Juanjo en su ronda. */
  ronda?: string | null;
};
export type Frase = { de: string; texto: string };

const corta = (t: string, n = 70) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
const una = <T,>(lista: T[], semilla: number) => lista[Math.abs(semilla) % lista.length]!;

export function charlaDelTaller(cx: Contexto): Frase[] {
  const f: Frase[] = [];
  const por = Object.fromEntries(cx.gente.map((g) => [g.id, g]));
  const nombre = (id: string) => por[id]?.corto ?? id;
  const trabajando = cx.gente.filter((g) => g.estado === "trabajando");
  const durmiendo = cx.gente.filter((g) => g.estado === "durmiendo");
  const despiertos = cx.gente.filter((g) => g.estado !== "durmiendo");
  const jefe = "jefe";
  const sup = "supervisor";

  // Lo que acaba de pasar primero: alguien ha entrado o se ha levantado.
  if (cx.reche && cx.recheA && por[cx.recheA]) {
    const a = cx.recheA;
    f.push({ de: a, texto: cx.recheMaquina ? una(["¡Gracias, Reche! Viniendo de ti…", "Tú sí que eres un máquina, Reche.", "Me lo apunto en el currículum."], a.length + cx.hora) : una(["¡Gracias, Reche! Huele de lujo.", "¿Y no traes postre, Máquina?", "Déjalo ahí, que acabo esto y me lo como."], a.length + cx.hora) });
  }
  if (cx.reche) {
    const quien = despiertos.find((g) => g.id !== jefe && g.id !== cx.recheA)?.id ?? jefe;
    f.push({ de: quien, texto: una(["¡Anda, el Máquina! ¿No venías de los drones?", "Reche, ponme uno, que hoy no he comido.", "Ya está aquí el de la Tagliatella…", "¿Otra vez presumiendo, Reche?"], cx.hora + quien.length) });
    f.push({ de: jefe, texto: una(["Reche, deja el plato y no distraigas, que hay faena.", "Gracias, Reche. Pero los drones se te daban mejor.", "Si nos traes postre, te hacemos socio de honor."], cx.hora) });
  }
  if (cx.paseo) {
    const p = cx.paseo;
    f.push({ de: p.id, texto: p.destino === "sofa" ? una(["Me echo cinco minutos, que lo tengo todo apuntado.", "Un rato de sofá y vuelvo con la cabeza fresca."], p.id.length) : una(["Voy a por un café, ¿alguien quiere?", "Café y vuelvo, que esto va para largo."], p.id.length) });
    if (p.id !== sup && p.destino === "sofa") f.push({ de: sup, texto: `${nombre(p.id)}, que te veo en el sofá…` });
  }

  if (cx.ronda && por[cx.ronda]) {
    const g = por[cx.ronda]!;
    f.push({ de: "jefe", texto: una([`A ver, ${g.corto}, enséñame eso.`, `${g.corto}, ¿cómo vas? Me paso un momento.`, `Buen ritmo, ${g.corto}. Sigue así.`], g.id.length + cx.hora) });
    f.push({ de: g.id, texto: g.estado === "durmiendo" ? "Zzz… ¿eh? ¡Estaba pensando!" : una(["Aquí lo tienes, jefe.", "Va bien, en un rato lo termino.", "Todo controlado."], g.id.length) });
  }

  // Saludo según la hora.
  const saludo = cx.hora < 7 ? "Buenas noches. Turno de los noctámbulos." : cx.hora < 13 ? "Buenos días, taller." : cx.hora < 20 ? "Buenas tardes. A ver qué sale hoy." : "Se va haciendo de noche. Nico, te toca dentro de nada.";
  f.push({ de: jefe, texto: saludo });

  // Versión en pruebas.
  if (cx.version) f.push({ de: jefe, texto: una([`Ya está en pruebas la v${cx.version}. Miradla en el móvil.`, `La v${cx.version} ya está publicada. Si algo falla, avisadme.`], cx.hora) });

  // Lo último que salió bien o mal: los demás reaccionan.
  const ultimos = cx.registro.filter((r) => r.resultado && r.agente !== jefe).slice(0, 2);
  for (const r of ultimos) {
    const otro = despiertos.find((g) => g.id !== r.agente)?.id ?? jefe;
    if (r.resultado === "bien") {
      f.push({ de: otro, texto: una([`Bien hecho, ${nombre(r.agente)}: «${corta(r.texto, 45)}».`, `Eso de «${corta(r.texto, 40)}» ha quedado fino, ${nombre(r.agente)}.`], r.texto.length) });
      f.push({ de: r.agente, texto: una(["Gracias. A por la siguiente.", "Ha costado, pero ahí está.", "Lo he probado dos veces, por si acaso."], r.texto.length) });
    } else {
      f.push({ de: jefe, texto: `${nombre(r.agente)}, ¿qué ha pasado con «${corta(r.texto, 40)}»?` });
      f.push({ de: r.agente, texto: una(["Se me atascó en las comprobaciones. Lo miro en el siguiente turno.", "Lo he dejado apuntado para no romper nada.", "No he querido forzarlo: lo retomo y te aviso."], r.texto.length) });
    }
  }

  // Consuelo, la de contrataciones: se presenta, y los demás reaccionan (con algo de miedo, que para eso es la de los
  // despidos).
  const consuelo = cx.gente.find((g) => g.id === "personal" && g.estado !== "durmiendo");
  if (consuelo) {
    const otros = despiertos.filter((d) => d.id !== "personal" && d.id !== jefe);
    f.push({ de: "personal", texto: una([
      "Hola a todos, soy Consuelo, la de contrataciones. Tranquilos: aquí solo se va quien no da palo al agua.",
      "Os iré mirando los partes. Quien trabaja, ni se entera de que existo.",
      "Si hace falta gente, la busco yo. Si sobra alguien… también.",
      "No vengo a asustar a nadie. Bueno, un poquito.",
    ], cx.hora + (cx.registro.length % 4)) });
    const asustado = otros[cx.hora % Math.max(1, otros.length)];
    if (asustado) f.push({ de: asustado.id, texto: una([
      "Bienvenida, Consuelo. Yo ya he apuntado lo de hoy, ¿eh?",
      "¿Consuelo? Pues ahora mismo me pongo a teclear más fuerte.",
      "Encantado. Por cierto, mi parte está al día.",
    ], asustado.id.length + cx.hora) });
    f.push({ de: jefe, texto: "Consuelo es de fiar: el que trabaja no tiene nada que temer." });
  }

  // Cada uno cuenta en qué anda; la supervisora pregunta y a veces alguien comenta lo del de al lado.
  const preguntas = ["¿cómo lo llevas?", "¿qué tal va eso?", "¿necesitas algo?", "¿lo tienes para hoy?", "cuéntame, ¿en qué andas?"];
  trabajando.forEach((g, k) => {
    if (g.id !== sup) f.push({ de: sup, texto: `${g.corto}, ${una(preguntas, k + g.id.length)}` });
    if (g.ahora) f.push({ de: g.id, texto: corta(g.ahora) });
    const vecino = trabajando[k + 1];
    if (vecino) f.push({ de: g.id, texto: una([`${vecino.corto}, ¿no nos estaremos pisando?`, `${vecino.corto}, cuando acabes lo tuyo, échale un ojo a lo mío.`], k) });
    if (vecino) f.push({ de: vecino.id, texto: una(["Tranquilo, voy por otro lado.", "Cuando termine, lo miro.", "Lo mío es otra cosa; no nos cruzamos."], k) });
  });
  for (const g of cx.gente.filter((g) => g.estado === "esperando")) if (g.ahora) f.push({ de: g.id, texto: corta(g.ahora) });
  for (const g of durmiendo.slice(0, 2)) {
    const otro = despiertos.find((d) => d.id !== g.id)?.id ?? jefe;
    f.push({ de: otro, texto: una([`${g.corto} se ha ido a casa.`, `La mesa de ${g.corto}, vacía: está descansando.`, `${g.corto} no está; vuelve cuando le toque.`], g.id.length + cx.hora) + (g.ahora ? ` ${corta(g.ahora, 50)}` : "") });
  }
  // Y lo último de cada uno, por si nadie trabaja.
  if (!trabajando.length)
    for (const g of cx.gente.filter((g) => g.ultimo).slice(0, 3)) f.push({ de: g.id, texto: `Lo último que hice: ${corta(g.ultimo!, 55)}` });

  return f.length ? f : [{ de: jefe, texto: "Aquí estamos, esperando faena." }];
}

// ——— Lo de alrededor de la escena: nombres y tareas encima de cada uno, bocadillos, fichas, resumen y parte ———
// Lo mismo en la administración (`components/taller.tsx`) y en la página de Claude (que copia este fichero): una sola cara.

/** Cuándo entra cada uno a trabajar (hora peninsular; `dias`: 0 = domingo). Juanjo y la cuadrilla, cuando se les llama. */
export const TURNOS: Record<string, { dias?: number[]; horas: string[] }> = {
  rompedor: { horas: ["1:47"] },
  nocturno: { dias: [1, 2, 3, 4, 5, 6], horas: ["3:17"] },
  domingo: { dias: [0], horas: ["3:17"] },
  metricas: { horas: ["7:35"] },
  mejora: { dias: [3, 6], horas: ["11:23"] },
  supervisor: { horas: ["8:43"] },
  personal: { dias: [1], horas: ["9:37"] },
  publicador: { horas: ["9:07", "11:07", "13:07", "15:07", "17:07", "19:07", "21:07", "23:07"] },
  dia: { horas: ["10:13", "13:13", "16:13", "19:13", "22:13"] },
};
const A_DEMANDA: Record<string, string> = { jefe: "Cuando le escribas", ayudantes: "Cuando Juanjo los llame" };
const DIAS_ES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIA_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** El próximo turno de alguien: «hoy a las 9:07» (largo), «9:07» (corto) y cuántos minutos faltan. */
export function proximoTurno(id: string, ahora = new Date()): { largo: string; corto: string; faltan: number } | null {
  const t = TURNOS[id];
  if (!t) return null;
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(ahora)
      .map((x) => [x.type, x.value]),
  );
  const dia = DIA_EN.indexOf(p.weekday ?? "Mon");
  const min = Number(p.hour) * 60 + Number(p.minute);
  for (let k = 0; k <= 7; k++) {
    const d = (dia + k) % 7;
    if (t.dias && !t.dias.includes(d)) continue;
    for (const h of t.horas) {
      const [hh, mm] = h.split(":").map(Number);
      const m = hh! * 60 + mm!;
      if (k === 0 && m <= min) continue;
      const cuando = k === 0 ? "hoy" : k === 1 ? "mañana" : `el ${DIAS_ES[d]}`;
      return { largo: `${cuando} a las ${h}`, corto: k === 0 ? h : k === 1 ? `mañana ${h}` : `${DIAS_ES[d]!.slice(0, 3)} ${h}`, faltan: k * 1440 + m - min };
    }
  }
  return null;
}

/** La cara de alguien (de cintura para arriba), para las fichas y el resumen. */
export function retratoDe(c: string, estado: string, id: string) {
  return `<svg viewBox="7 6 46 46" style="display:block;width:100%;height:100%" aria-hidden="true">${monigote(30, 96, c, estado === "durmiendo" ? "durmiendo" : "esperando", false, 0, id, false)}</svg>`;
}

const corto = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const sinTarea = (s?: string | null) => !s || /^(nada en marcha|sin noticias)/i.test(s.trim());

export type AgenteDelTaller = { id: string; apodo: string; corto: string; nombre: string; que: string; c: string };
export type DatoDelAgente = { estado?: string | null; ahora?: string | null; ultimo?: string | null; enlace?: string | null; actualizado?: string | null };
const ESTADO_TXT: Record<string, string> = { trabajando: "Trabajando", esperando: "Esperando", durmiendo: "Descansando" };

/** Encima de la escena: el nombre de cada uno (con lo que hace, si trabaja) y, en las mesas vacías, quién se sienta ahí
 * y cuándo vuelve. Todo en % de la escena. */
export function htmlDeNombres(
  agentes: AgenteDelTaller[],
  estados: Record<string, string>,
  datos: Record<string, DatoDelAgente | undefined>,
  etiquetas: Record<string, [number, number]>,
  ausentes: string[],
  habla: string | null,
  ahora = new Date(),
) {
  return agentes
    .map((a) => {
      const pos = etiquetas[a.id];
      if (!pos) return "";
      const est = estados[a.id] ?? "durmiendo";
      if (ausentes.includes(a.id)) {
        if (est !== "durmiendo") return ""; // anda por el taller: su nombre no se queda en la silla
        const t = proximoTurno(a.id, ahora);
        return `<span class="t-placa" style="left:${pos[0]}%;top:${pos[1] + 9}%;--c:${a.c}">${esc(a.corto)}${t ? ` · ${esc(t.corto)}` : ""}</span>`;
      }
      const tarea = est === "trabajando" && !sinTarea(datos[a.id]?.ahora) ? `<small>${esc(corto(datos[a.id]!.ahora!.trim(), 30))}</small>` : "";
      return `<span class="t-nombre${habla === a.id ? " habla" : ""}${tarea ? " con-tarea" : ""}" data-de="${esc(a.id)}" style="left:${pos[0]}%;top:${pos[1] + 1.6}%;--c:${a.c}">${esc(a.corto)}${tarea}</span>`;
    })
    .join("");
}

/** Dónde va el bocadillo de alguien (en % de la escena) y hacia dónde apunta su pico. */
export function sitioDeBurbuja(de: string, estados: Record<string, string>, datos: Record<string, DatoDelAgente | undefined>, anclas: Record<string, [number, number]>, ausentes: string[]) {
  const pos = anclas[de];
  if (!pos) return null;
  const fuera = ausentes.includes(de) && estados[de] === "durmiendo";
  const alto = fuera ? -1.5 : estados[de] === "trabajando" && !ausentes.includes(de) && !sinTarea(datos[de]?.ahora) ? 6.6 : 3.6;
  const x = Math.min(84, Math.max(16, pos[0]));
  return { left: `${x}%`, top: `${Math.max(4, pos[1] + 1.6 - alto)}%`, cola: `${(50 + ((pos[0] - x) / 30) * 100).toFixed(0)}%` };
}

/** Los bocadillos de la charla, encima de quien habla: el último (el anterior se escribe, pero no se ve: estorbaba). */
export function htmlDeBurbujas(
  frases: { de: string; texto: string }[],
  agentes: AgenteDelTaller[],
  estados: Record<string, string>,
  datos: Record<string, DatoDelAgente | undefined>,
  anclas: Record<string, [number, number]>,
  ausentes: string[],
) {
  const usadas: string[] = [];
  return frases
    .map((f, k) => {
      const a = agentes.find((x) => x.id === f.de);
      const sitio = sitioDeBurbuja(f.de, estados, datos, anclas, ausentes);
      if (!a || !sitio || usadas.includes(f.de)) return "";
      usadas.push(f.de);
      return `<p class="t-burbuja${k === 0 ? " nueva" : " vieja"}" data-de="${esc(f.de)}" style="left:${sitio.left};top:${sitio.top};--c:${a.c};--cola:${sitio.cola}"><b>${esc(a.corto)}</b> ${esc(f.texto)}</p>`;
    })
    .join("");
}

/** Dónde poner el bocadillo de cada uno: encima de su silla o, si anda por el taller, encima de él. */
export function anclasDe(etiquetas: Record<string, [number, number]>, figuras: Figura[]) {
  const r: Record<string, [number, number]> = { ...etiquetas };
  for (const f of figuras) {
    if (f.modo === "reche" || !r[f.id]) continue;
    const [x, y] = enPorcentaje(f.x, f.y, f.z ?? 0);
    r[f.id] = [x, y - ((f.modo === "sentado" ? 80 : 92) / ALTO) * 100];
  }
  return r;
}

/** Que ningún texto de la escena pise a otro. Manda lo que se dice ahora (bocadillo nuevo, Reche), luego el nombre de quien
 * habla, el bocadillo anterior, los demás nombres y, al final, las placas de las mesas vacías. Si un nombre choca, primero
 * pierde su tarea; si aun así choca, se esconde un momento (vuelve en cuanto deja de estorbar). Se llama a menudo (cada
 * ~300 ms): los bocadillos y la gente se mueven. */
export function despejarRotulos(raiz: ParentNode | null) {
  if (!raiz) return;
  const els = Array.from(raiz.querySelectorAll<HTMLElement>(".t-burbuja,.t-nombre,.t-placa,.t-reche-dice:not([hidden])"));
  const peso = (e: HTMLElement) =>
    e.classList.contains("nueva") || e.classList.contains("t-reche-dice") ? 5 : e.classList.contains("habla") ? 4 : e.classList.contains("vieja") ? 3 : e.classList.contains("t-nombre") ? 2 : 1;
  els.sort((a, b) => peso(b) - peso(a));
  // Se mide con la tarea a la vista; «t-tapado» solo cambia la opacidad, así que no se quita antes (no parpadea).
  for (const e of els) e.classList.remove("t-sin-tarea");
  // El bocadillo de quien está en su silla, apoyado justo encima de su nombre (con o sin tarea).
  for (const b of raiz.querySelectorAll<HTMLElement>(".t-burbuja[data-de]")) {
    const n = raiz.querySelector<HTMLElement>(`.t-nombre[data-de="${b.dataset.de}"]`);
    const caja = b.offsetParent?.getBoundingClientRect();
    if (n && n.getClientRects().length && caja?.height) {
      const top = (((n.getBoundingClientRect().top - caja.top - 6) / caja.height) * 100).toFixed(2) + "%";
      if (b.style.top !== top && b.dataset.puesta) b.style.top = top;
      else if (b.style.top !== top) {
        // Recién salido: a su sitio de golpe (sin deslizarse desde donde lo dejó el cálculo de partida).
        b.style.transition = "none";
        b.style.top = top;
        void b.offsetHeight;
        b.style.transition = "";
      }
    }
    b.dataset.puesta = "1";
  }
  const puestos: DOMRect[] = [];
  const holgura = 5;
  const choca = (r: DOMRect) => puestos.some((p) => r.left < p.right + holgura && r.right > p.left - holgura && r.top < p.bottom + holgura && r.bottom > p.top - holgura);
  for (const e of els) {
    if (!e.getClientRects().length) continue; // escondido por CSS (móvil)
    let r = e.getBoundingClientRect();
    if (choca(r) && e.classList.contains("con-tarea")) {
      e.classList.add("t-sin-tarea");
      r = e.getBoundingClientRect();
    }
    const tapado = choca(r);
    if (e.classList.contains("t-tapado") !== tapado) e.classList.toggle("t-tapado", tapado);
    if (!tapado) puestos.push(r);
  }
}

/** Con el taller entero en el móvil, los bocadillos no caben dentro: la última frase va debajo de la escena. */
export function htmlDelPieDeCharla(f: { de: string; texto: string } | undefined, agentes: AgenteDelTaller[]) {
  const a = f && agentes.find((x) => x.id === f.de);
  return a ? `<i style="--c:${a.c}"></i><span style="--c:${a.c}"><b>${esc(a.corto)}:</b> ${esc(f!.texto)}</span>` : "";
}

/** La franja de arriba: cuántos trabajan (con sus caras), cuántos esperan o descansan y quién entra el próximo. */
export function htmlDelResumen(agentes: AgenteDelTaller[], estados: Record<string, string>, ahora = new Date()) {
  const de = (e: string) => agentes.filter((a) => (estados[a.id] ?? "durmiendo") === e);
  const caras = (l: AgenteDelTaller[]) =>
    l.map((a) => `<span class="tr-cara" style="--c:${a.c}" title="${esc(a.apodo)}">${retratoDe(a.c, estados[a.id] ?? "", a.id)}</span>`).join("");
  const trab = de("trabajando"), esp = de("esperando"), dur = de("durmiendo");
  const siguiente = dur
    .map((a) => ({ a, t: proximoTurno(a.id, ahora) }))
    .filter((x) => x.t)
    .sort((x, y) => x.t!.faltan - y.t!.faltan)[0];
  const grupo = (cls: string, n: number, txt: string, l: AgenteDelTaller[]) =>
    n ? `<span class="tr-g ${cls}"><i></i><b>${n}</b> ${txt}<span class="tr-caras">${caras(l)}</span></span>` : "";
  return `<div class="tr">${grupo("trabajando", trab.length, trab.length === 1 ? "trabajando" : "trabajando", trab)}${grupo("esperando", esp.length, "esperando", esp)}${grupo("durmiendo", dur.length, dur.length === 1 ? "descansa" : "descansan", [])}${
    siguiente ? `<span class="tr-prox">Entra el próximo: <b style="color:${siguiente.a.c}">${esc(siguiente.a.corto)}</b>, ${esc(siguiente.t!.largo)}</span>` : ""
  }</div>`;
}

function haceTanto(iso: string, ahora: number) {
  const t = Date.parse(iso);
  if (!t) return "";
  const m = Math.round((ahora - t) / 60000);
  if (m < 1) return "ahora mismo";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

const ORDEN_ESTADO: Record<string, number> = { trabajando: 0, esperando: 1, durmiendo: 2 };
/** Primero quien trabaja, luego quien espera y al final quien descansa (cada grupo, en el orden de la plantilla). */
export function ordenDeFichas(agentes: AgenteDelTaller[], estados: Record<string, string>) {
  return agentes.map((a, i) => ({ a, i })).sort((x, y) => (ORDEN_ESTADO[estados[x.a.id] ?? "durmiendo"] ?? 2) - (ORDEN_ESTADO[estados[y.a.id] ?? "durmiendo"] ?? 2) || x.i - y.i).map((x) => x.a);
}

/** La ficha de cada uno: cara, qué hace ahora (con barra viva si trabaja), lo último, el próximo turno y su papel. */
export function htmlDeFicha(a: AgenteDelTaller, d: DatoDelAgente | undefined, estado: string, ahora = Date.now()) {
  const turno = A_DEMANDA[a.id] ?? proximoTurno(a.id, new Date(ahora))?.largo;
  const enlace = typeof d?.enlace === "string" && d.enlace.startsWith("https://") ? ` · <a href="${esc(d.enlace)}" target="_blank" rel="noreferrer">ver informe</a>` : "";
  const ahoraTxt =
    estado === "trabajando"
      ? `<p class="tf-ahora"><span class="tf-rueda" aria-hidden="true"></span>${esc(sinTarea(d?.ahora) ? "Con las manos en la masa…" : d!.ahora)}</p><div class="tf-barra" aria-hidden="true"></div>`
      : estado === "esperando"
        ? `<p class="tf-ahora">${esc(sinTarea(d?.ahora) ? "En su mesa, listo para lo que haga falta." : d!.ahora)}</p>`
        : sinTarea(d?.ahora) ? "" : `<p class="tf-ahora tf-mudo">${esc(d!.ahora)}</p>`;
  const filas = [
    !sinTarea(d?.ultimo) ? `<div><dt>Lo último</dt><dd>${esc(d!.ultimo)}${enlace}</dd></div>` : "",
    turno && estado !== "trabajando" ? `<div><dt>Próximo turno</dt><dd>${esc(turno)}</dd></div>` : "",
  ].join("");
  return `<article class="tf tf-${estado}" id="ficha-${esc(a.id)}" style="--c:${a.c}">
  <header class="tf-cab"><span class="tf-cara">${retratoDe(a.c, estado, a.id)}</span>
    <span class="tf-quien"><b>${esc(a.apodo)}</b><span>${esc(a.nombre)}</span></span>
    <span class="tf-estado"><i></i>${ESTADO_TXT[estado] ?? "Descansando"}</span></header>
  ${ahoraTxt}
  ${filas ? `<dl class="tf-datos">${filas}</dl>` : ""}
  <details class="tf-que"><summary>Qué hace${d?.actualizado ? `<span> · apuntado ${esc(haceTanto(d.actualizado, ahora))}</span>` : ""}</summary><p>${esc(a.que)}</p></details>
</article>`;
}

/** El parte, por días («Hoy», «Ayer», «lunes 1 de diciembre»), con cómo salió cada cosa. */
export function htmlDelParte(registro: { agente: string; texto: string; cuando: string; resultado?: string | null }[], agentes: AgenteDelTaller[], ahora = new Date()) {
  if (!registro.length) return `<p class="tp-vacio">Todavía nadie ha apuntado nada.</p>`;
  const dia = (d: Date) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const hoy = dia(ahora), ayer = dia(new Date(ahora.getTime() - 864e5));
  const grupos: { titulo: string; filas: string[] }[] = [];
  for (const r of registro) {
    const f = new Date(r.cuando);
    if (Number.isNaN(f.getTime())) continue;
    const k = dia(f);
    const titulo = k === hoy ? "Hoy" : k === ayer ? "Ayer" : new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long" }).format(f);
    if (grupos.at(-1)?.titulo !== titulo) grupos.push({ titulo, filas: [] });
    const a = agentes.find((x) => x.id === r.agente);
    const res = r.resultado === "bien" ? `<span class="tp-res bien">bien</span>` : r.resultado === "mal" ? `<span class="tp-res mal">falló</span>` : "";
    grupos.at(-1)!.filas.push(
      `<li style="--c:${a?.c ?? "#8a8178"}"><time>${new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }).format(f)}</time><i></i><span><b>${esc(a?.corto ?? r.agente)}</b> ${esc(r.texto)}${res}</span></li>`,
    );
  }
  return grupos.map((g) => `<h3 class="tp-dia">${esc(g.titulo)}</h3><ul class="tp">${g.filas.join("")}</ul>`).join("");
}

/** Los estilos de todo lo anterior. Los colores salen de variables (`--tf-panel`, `--tf-tinta`, `--tf-mudo`, `--tf-linea`,
 * `--t-pixel`) para que cada página ponga los suyos. */
export const CSS_DE_LAS_FICHAS = `
.t-nombre,.t-placa{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;font:700 clamp(9px,1.45cqw,13px)/1.45 var(--t-pixel,"Pixelify Sans",monospace);white-space:nowrap;pointer-events:none;z-index:1}
.t-nombre{color:var(--c);background:#15120eeb;border:2px solid #1b1410;border-bottom-color:var(--c);border-radius:3px;padding:0 .55em;box-shadow:0 2px 0 #0008}
.t-nombre small{font:500 .82em/1.35 var(--t-pixel,"Pixelify Sans",monospace);color:#f1ebe2;opacity:.9;max-width:15em;overflow:hidden;text-overflow:ellipsis}
.t-nombre small::before{content:"";display:inline-block;width:.55em;height:.55em;margin-right:.4em;border-radius:50%;background:#6fd49a;box-shadow:0 0 0 2px #6fd49a44;animation:t-pulso 1.4s ease-in-out infinite;vertical-align:.05em}
.t-nombre.habla{transform:translate(-50%,-100%) scale(1.08);border-color:var(--c)}
.t-placa{transform:translate(-50%,-50%);flex-direction:row;font-size:clamp(8px,1.2cqw,11px);color:var(--c);opacity:.6;background:#0e0b08c4;border:1px dashed color-mix(in srgb,var(--c) 55%,transparent);border-radius:3px;padding:0 .5em;font-weight:500;line-height:1.25}
@container (max-width:640px){.t-placa,.t-nombre small,.t-chat{display:none}}
.t-nombre,.t-placa{transition:opacity .25s ease}
.t-tapado{opacity:0!important}
.t-sin-tarea small{display:none}
.t-pie{display:none;align-items:flex-start;gap:8px;margin:0;padding:8px 12px;border-radius:8px;background:#fffaf0;color:#1b1410;font:500 14px/1.35 var(--t-pixel,"Pixelify Sans",monospace);min-height:3.2em}
.t-pie.ver,.entero+.t-pie{display:flex}
.t-pie i{flex:none;width:12px;height:12px;margin-top:3px;border:2px solid #1b1410;border-radius:3px;background:var(--c)}
.t-pie b{font-weight:700;color:color-mix(in srgb,var(--c) 70%,#1b1410)}
@keyframes t-pulso{0%,100%{opacity:1}50%{opacity:.35}}
.t-chat .t-burbuja{position:absolute;margin:0;transform:translate(-50%,-100%);display:block;max-width:min(34%,320px);width:max-content;background:#fffaf0;color:#1b1410;border:2px solid #1b1410;border-radius:9px;padding:.3em .7em .35em;font:500 clamp(10px,1.35cqw,13.5px)/1.3 var(--t-pixel,"Pixelify Sans",monospace);box-shadow:0 3px 0 #1b1410;transition:opacity .4s ease,left .9s linear,top .9s linear;white-space:normal;overflow-wrap:break-word}
.t-chat .t-burbuja b{color:color-mix(in srgb,var(--c) 70%,#1b1410);font-weight:700;margin-right:.25em}
.t-chat .t-burbuja::after{content:"";position:absolute;left:var(--cola,50%);bottom:-7px;width:10px;height:10px;background:#fffaf0;border-right:2px solid #1b1410;border-bottom:2px solid #1b1410;transform:translateX(-50%) rotate(45deg)}
.t-chat .t-burbuja.vieja{display:none}
.t-chat .t-burbuja.nueva{animation:t-sube2 .3s ease-out}
@keyframes t-sube2{from{opacity:0;transform:translate(-50%,calc(-100% + 8px))}to{opacity:1;transform:translate(-50%,-100%)}}
.tr{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;font-size:15px}
.tr-g{display:inline-flex;align-items:center;gap:7px;font-weight:600}
.tr-g b{font:800 22px/1 "Barlow Condensed",sans-serif}
.tr-g>i{width:10px;height:10px;border-radius:50%;background:#7d8794}
.tr-g.trabajando>i{background:#6fd49a;box-shadow:0 0 0 4px #6fd49a33;animation:t-pulso 1.4s infinite}
.tr-g.esperando>i{background:#ffd27a}
.tr-caras{display:inline-flex;margin-left:2px}
.tr-cara{width:30px;height:30px;border-radius:50%;overflow:hidden;background:color-mix(in srgb,var(--c) 30%,#1b1410);border:2px solid var(--c);margin-left:-6px;box-shadow:0 0 0 2px var(--tf-fondo,#15120e)}
.tr-cara:first-child{margin-left:0}
.tr-prox{color:var(--tf-mudo,#b3a998)}
.tf-rejilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:12px}
.tf{position:relative;display:flex;flex-direction:column;gap:8px;background:var(--tf-panel,#1f1a15);color:var(--tf-tinta,#f1ebe2);border:1px solid var(--tf-linea,#3a3129);border-radius:8px;padding:12px 14px 10px;scroll-margin-top:16px;overflow:hidden;transition:transform .2s,box-shadow .2s}
.tf::before{content:"";position:absolute;inset:0 auto 0 0;width:4px;background:var(--c)}
.tf.sel{box-shadow:0 0 0 2px var(--c)}
.tf-trabajando{border-color:color-mix(in srgb,var(--c) 45%,var(--tf-linea,#3a3129));background:linear-gradient(180deg,color-mix(in srgb,var(--c) 10%,var(--tf-panel,#1f1a15)),var(--tf-panel,#1f1a15) 60%)}
.tf-durmiendo{opacity:.82}
.tf-cab{display:grid;grid-template-columns:44px 1fr auto;align-items:center;gap:10px}
.tf-cara{width:44px;height:44px;border-radius:50%;overflow:hidden;background:color-mix(in srgb,var(--c) 28%,#1b1410);border:2px solid var(--c)}
.tf-durmiendo .tf-cara{filter:grayscale(.55) brightness(.85)}
.tf-quien{display:flex;flex-direction:column;line-height:1.2;min-width:0}
.tf-quien b{font:800 20px/1.1 "Barlow Condensed",sans-serif;color:var(--c);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tf-quien span{font-size:13px;color:var(--tf-mudo,#b3a998)}
.tf-estado{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--tf-mudo,#b3a998);white-space:nowrap}
.tf-estado i{width:8px;height:8px;border-radius:50%;background:#7d8794}
.tf-trabajando .tf-estado{color:#6fd49a}.tf-trabajando .tf-estado i{background:#6fd49a;animation:t-pulso 1.4s infinite}
.tf-esperando .tf-estado{color:#ffd27a}.tf-esperando .tf-estado i{background:#ffd27a}
.tf-ahora{margin:0;font-size:16px;line-height:1.35}
.tf-mudo{color:var(--tf-mudo,#b3a998)}
.tf-rueda{display:inline-block;width:.85em;height:.85em;margin-right:.45em;vertical-align:-.08em;border-radius:50%;border:3px dotted var(--c);animation:t-gira 2.4s linear infinite}
@keyframes t-gira{to{transform:rotate(360deg)}}
.tf-barra{height:3px;border-radius:3px;background:linear-gradient(90deg,transparent,var(--c),transparent) 0 0/40% 100% no-repeat,color-mix(in srgb,var(--c) 18%,transparent);animation:t-barra 1.8s ease-in-out infinite}
@keyframes t-barra{from{background-position:-40% 0,0 0}to{background-position:140% 0,0 0}}
.tf-datos{margin:0;display:grid;gap:4px;font-size:14px}
.tf-datos div{display:grid;grid-template-columns:7.2em 1fr;gap:8px}
.tf-datos dt{color:var(--tf-mudo,#b3a998)}
.tf-datos dd{margin:0}
.tf a{color:var(--tf-enlace,#ffd27a)}
.tf-que{font-size:13px;color:var(--tf-mudo,#b3a998)}
.tf-que summary{cursor:pointer;list-style:none;padding:2px 0}
.tf-que summary::-webkit-details-marker{display:none}
.tf-que summary::before{content:"+ ";font-weight:700}
.tf-que[open] summary::before{content:"− "}
.tf-que p{margin:4px 0 0;line-height:1.45}
.tp-dia{font:800 15px/1 "Barlow Condensed",sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--tf-mudo,#b3a998);margin:18px 0 6px}
.tp-dia:first-child{margin-top:0}
.tp{list-style:none;margin:0;padding:0;border-left:2px solid var(--tf-linea,#3a3129);margin-left:52px}
.tp li{position:relative;padding:7px 0 7px 16px;line-height:1.4}
.tp time{position:absolute;right:calc(100% + 12px);white-space:nowrap;top:7px;color:var(--tf-mudo,#b3a998);font-variant-numeric:tabular-nums;font-size:14px}
.tp i{position:absolute;left:-6px;top:13px;width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 3px var(--tf-fondo,#15120e)}
.tp b{color:var(--c)}
.tp-res{display:inline-block;margin-left:8px;font-size:12px;font-weight:700;padding:0 6px;border-radius:3px;vertical-align:.1em}
.tp-res.bien{background:#6fd49a26;color:#6fd49a}.tp-res.mal{background:#ff5c7a26;color:#ff8aa0}
.tp-vacio{color:var(--tf-mudo,#b3a998)}
:root[data-claro] .tf-trabajando .tf-estado,:root[data-claro] .tp-res.bien{color:#17703d}
:root[data-claro] .tf-esperando .tf-estado{color:#8a5a00}
:root[data-claro] .tp-res.mal{color:#b3203f}
:root[data-claro] .tf-quien b,:root[data-claro] .tp b{filter:brightness(.62)}
@media(prefers-reduced-motion:reduce){.tr *,.tf *,.t-nombre *{animation:none!important}}`;
