// El dibujo del taller de Jauría: una habitación en perspectiva (isométrica) con suelo de baldosas, dos paredes, la
// pizarra con la versión, una ventana que cambia de día a noche, una moto sobre la alfombra y una mesa por agente con su
// monigote pixelado (casco del color de su mesa). Devuelve el SVG en texto y dónde queda la cabeza de cada uno, para
// poner los bocadillos encima. Lo usan /admin/taller (components/taller.tsx) y, copiado, la página «El taller de Jauría»
// de Claude. Sin dependencias: solo texto.

export type AgenteEnEscena = { id: string; corto: string; c: string; estado: string };
/** Un texto de la pared: se pinta aparte, nítido (en HTML), con la misma inclinación que la pared. */
export type Rotulo = { texto: string; x: number; y: number; tam: number; color: string; peso: number; pared: "der" | "izq" };
export type Escena = { svg: string; cabezas: Record<string, [number, number]>; etiquetas: Record<string, [number, number]>; rotulos: Rotulo[] };

const ANCHO = 900;
const ALTO = 580;
const OX = 420;
const OY = 200;
const FONDO_X = 13;
const FONDO_Y = 10;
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

export function monigote(px: number, py: number, c: string, estado: string, hablando: boolean, fotograma = 0) {
  const par = fotograma % 2 === 1;
  const dormido = estado === "durmiendo";
  const caida = dormido ? 7 : 0;
  const ojos = dormido
    ? `<rect x="${px - 6}" y="${py - 60 + caida}" width="4" height="1.6" fill="#1b1410"/><rect x="${px + 2}" y="${py - 60 + caida}" width="4" height="1.6" fill="#1b1410"/>`
    : `<rect x="${px - 5}" y="${py - 62}" width="2.6" height="2.6" fill="#1b1410"/><rect x="${px + 2.4}" y="${py - 62}" width="2.6" height="2.6" fill="#1b1410"/>`;
  const boca = hablando && par
    ? `<rect x="${px - 2.5}" y="${py - 57.5}" width="5" height="3.5" fill="#8a2b1d"/>`
    : `<rect x="${px - 2}" y="${py - 56.5 + caida}" width="4" height="1.4" fill="#8a2b1d"/>`;
  const taza =
    estado === "esperando"
      ? `<rect x="${px + 12}" y="${py - 42}" width="6" height="7" fill="#f4ecdc" stroke="#1b1410" stroke-width="1"/>
         <path d="M${px + 14} ${py - 45 - (par ? 3 : 0)} q-2 -4 1 -8 M${px + 17} ${py - 45 - (par ? 0 : 3)} q-2 -4 1 -8" stroke="#f4ecdc" stroke-width="1.4" fill="none"/>`
      : "";
  const zetas = dormido
    ? `<text x="${px + 10 + (par ? 2 : 0)}" y="${py - 70 - (par ? 4 : 0)}" font-size="15" font-weight="800" fill="#e8e1d4" stroke="#1b1410" stroke-width="2" paint-order="stroke">Z</text><text x="${px + 19 - (par ? 2 : 0)}" y="${py - 84 - (par ? 0 : 4)}" font-size="11" font-weight="800" fill="#e8e1d4" stroke="#1b1410" stroke-width="2" paint-order="stroke">z</text>`
    : "";
  return `<g shape-rendering="crispEdges">
    <rect x="${px - 12}" y="${py - 58}" width="24" height="34" fill="#2b2b33" stroke="#1b1410" stroke-width="1.5"/>
    <rect x="${px - 9}" y="${py - 46}" width="18" height="22" fill="${c}" stroke="#1b1410" stroke-width="1.5"/>
    <rect x="${px - 5}" y="${py - 46}" width="10" height="4" fill="#ffffff" opacity=".35"/>
    <g transform="translate(0 ${estado === "trabajando" && par ? -2 : 0})"><rect x="${px - 14}" y="${py - 44}" width="5" height="15" fill="${c}" stroke="#1b1410" stroke-width="1.2"/>
    <rect x="${px + 9}" y="${py - 44}" width="5" height="15" fill="${c}" stroke="#1b1410" stroke-width="1.2"/></g>
    <rect x="${px - 8}" y="${py - 68 + caida}" width="16" height="16" fill="#f0c39b" stroke="#1b1410" stroke-width="1.5"/>
    <rect x="${px - 10}" y="${py - 73 + caida}" width="20" height="10" fill="${c}" stroke="#1b1410" stroke-width="1.5"/>
    <rect x="${px - 10}" y="${py - 65 + caida}" width="20" height="2.5" fill="#1b1410" opacity=".75"/>
    <rect x="${px - 7}" y="${py - 72 + caida}" width="5" height="2" fill="#ffffff" opacity=".5"/>
    ${ojos}${boca}${taza}
  </g>${zetas}`;
}

const MESAS: [number, number][] = [
  [1.4, 2.3], [4.5, 2.3], [7.6, 2.3], [10.7, 2.3],
  [2.6, 7.3], [5.9, 7.3], [9.2, 7.3],
];

export type Opciones = { ausente?: string | null; sacudido?: string | null; minuto?: number; fotograma?: number; sinTextos?: boolean; puertaAbierta?: boolean };

/** Dónde está la puerta (pie, en % de la escena): por ahí entra y sale Reche. */
export const PUERTA: [number, number] = [((OX + (12.4 - 0.15) * 30) / ANCHO) * 100, ((OY + (12.4 + 0.15) * 15) / ALTO) * 100];

export function escenaDelTaller(
  agentes: AgenteEnEscena[],
  pizarra: { version?: string | null; texto?: string | null } | null,
  hora: number,
  habla: string | null,
  opciones: Opciones = {},
): Escena {
  rotulos = [];
  const noche = hora < 7 || hora >= 21;
  const tarde = !noche && (hora < 9 || hora >= 19);
  const cielo = noche ? ["#0b1430", "#24345e"] : tarde ? ["#f2a35e", "#6b6fb0"] : ["#7fc2ff", "#d7ecff"];

  // Suelo de baldosas y alfombra en medio.
  let suelo = "";
  for (let x = 0; x < FONDO_X; x++)
    for (let y = 0; y < FONDO_Y; y++) {
      const color = (x + y) % 2 ? "#4a423a" : "#544b42";
      suelo += `<polygon points="${pts(iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1))}" fill="${color}" stroke="#3a332c" stroke-width=".8"/>`;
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
  const ventana = `<polygon points="${pts(iso(8.2, 0, 62), iso(11.6, 0, 62), iso(11.6, 0, 142), iso(8.2, 0, 142))}" fill="url(#t-cielo)" stroke="#2b2119" stroke-width="6"/>
    <line x1="${iso(9.9, 0, 62)[0]}" y1="${iso(9.9, 0, 62)[1]}" x2="${iso(9.9, 0, 142)[0]}" y2="${iso(9.9, 0, 142)[1]}" stroke="#2b2119" stroke-width="5"/>
    <line x1="${iso(8.2, 0, 102)[0]}" y1="${iso(8.2, 0, 102)[1]}" x2="${iso(11.6, 0, 102)[0]}" y2="${iso(11.6, 0, 102)[1]}" stroke="#2b2119" stroke-width="5"/>
    ${noche ? `<circle cx="${iso(11, 0, 128)[0]}" cy="${iso(11, 0, 128)[1]}" r="7" fill="#f4ecdc"/>` : `<circle cx="${iso(10.8, 0, 124)[0]}" cy="${iso(10.8, 0, 124)[1]}" r="9" fill="#ffe7a3"/>`}`;

  // La puerta (pared derecha, al fondo a la derecha). Abierta cuando entra o sale alguien.
  const puerta = (() => {
    const marco = `<polygon points="${pts(iso(11.85, 0, 0), iso(12.95, 0, 0), iso(12.95, 0, 92), iso(11.85, 0, 92))}" fill="#2b2119" stroke="#1b1410" stroke-width="2"/>`;
    if (opciones.puertaAbierta)
      return `${marco}<polygon points="${pts(iso(11.95, 0, 0), iso(12.85, 0, 0), iso(12.85, 0, 86), iso(11.95, 0, 86))}" fill="#ffe7a3" opacity=".85"/>
        <polygon points="${pts(iso(11.95, 0, 0), iso(11.95, 0.9, 0), iso(11.95, 0.9, 86), iso(11.95, 0, 86))}" fill="#8a5a34" stroke="#1b1410" stroke-width="2"/>
        <polygon points="${pts(iso(11.95, 0, 0), iso(12.85, 0, 0), iso(13.4, 1.6, 0), iso(12.2, 1.6, 0))}" fill="#ffe7a3" opacity=".18"/>`;
    const [kx, ky] = iso(12.7, 0, 42);
    return `${marco}<polygon points="${pts(iso(11.95, 0, 0), iso(12.85, 0, 0), iso(12.85, 0, 86), iso(11.95, 0, 86))}" fill="#8a5a34" stroke="#1b1410" stroke-width="2"/>
      <polygon points="${pts(iso(12.05, 0, 50), iso(12.75, 0, 50), iso(12.75, 0, 78), iso(12.05, 0, 78))}" fill="#a8703f" stroke="#1b1410" stroke-width="1.2"/>
      <polygon points="${pts(iso(12.05, 0, 10), iso(12.75, 0, 10), iso(12.75, 0, 40), iso(12.05, 0, 40))}" fill="#a8703f" stroke="#1b1410" stroke-width="1.2"/>
      <rect x="${kx - 2.5}" y="${ky - 2.5}" width="5" height="5" fill="#ffd23f" stroke="#1b1410" stroke-width="1"/>`;
  })();

  // Pizarra (pared derecha) con la versión en pruebas.
  const nota = String(pizarra?.texto || "Nada en la pizarra todavía");
  const linea1 = nota.slice(0, 24);
  const linea2 = nota.length > 24 ? nota.slice(24, 46) + (nota.length > 46 ? "…" : "") : "";
  const pizarraSvg = `<polygon points="${pts(iso(1.2, 0, 50), iso(6.8, 0, 50), iso(6.8, 0, 150), iso(1.2, 0, 150))}" fill="#1e3226" stroke="#8a5a34" stroke-width="7"/>
    ${enParedDerecha(1.6, 120, `EN PRUEBAS: v${pizarra?.version || "—"}`, 17, "#f4ecdc")}
    ${enParedDerecha(1.6, 98, linea1, 14, "#cfe3d4", 600)}
    ${linea2 ? enParedDerecha(1.6, 78, linea2, 14, "#cfe3d4", 600) : ""}`;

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

  // La moto: una naked naranja en el suelo, de bloques como el resto (ruedas en perspectiva, depósito, asiento, faro).
  const moto = (() => {
    const X = 0.7;
    const Y = 9.1;
    const rueda = (cx: number, ancho: number, r: number, color: string) => {
      const vuelta = (dy: number, rr: number) =>
        Array.from({ length: 20 }, (_, k) => {
          const t = (k / 20) * Math.PI * 2;
          return iso(cx + (rr / 30) * Math.cos(t) * 1.1, Y + dy, 16 + rr * Math.sin(t));
        });
      return `<polygon points="${pts(...vuelta(ancho, r))}" fill="#0d0b09"/><polygon points="${pts(...vuelta(0, r))}" fill="${color}" stroke="#0d0b09" stroke-width="2"/>
        <polygon points="${pts(...vuelta(0, r * 0.55))}" fill="#9aa3ad" stroke="#5b636c" stroke-width="1.5"/>
        <polygon points="${pts(...vuelta(0, r * 0.18))}" fill="#3a3129"/>`;
    };
    const [sx, sy] = iso(X + 0.8, Y + 0.15);
    const [hx, hy] = iso(X + 0.12, Y + 0.1, 46);
    const [fx, fy] = iso(X - 0.02, Y + 0.1, 16);
    return `<ellipse cx="${sx}" cy="${sy}" rx="58" ry="16" fill="#000" opacity=".3"/>
      ${rueda(X + 1.55, 0.1, 16, "#1f1a15")}
      ${caja(X + 1.15, Y - 0.08, 26, 0.55, 0.36, 5, "#ff7a1a", "#b8520f", "#d9620f")}
      ${caja(X + 0.45, Y - 0.05, 10, 0.75, 0.3, 16, "#6b737c", "#3f454c", "#535a62")}
      <line x1="${iso(X + 0.6, Y + 0.3, 12)[0]}" y1="${iso(X + 0.6, Y + 0.3, 12)[1]}" x2="${iso(X + 1.9, Y + 0.32, 18)[0]}" y2="${iso(X + 1.9, Y + 0.32, 18)[1]}" stroke="#c9ced6" stroke-width="5" stroke-linecap="round"/>
      ${caja(X + 0.4, Y - 0.12, 26, 0.75, 0.42, 12, "#ff8a2a", "#c2571b", "#e06a1c")}
      <polygon points="${pts(iso(X + 0.5, Y - 0.12, 38), iso(X + 0.9, Y - 0.12, 38), iso(X + 0.9, Y + 0.3, 38), iso(X + 0.5, Y + 0.3, 38))}" fill="#ffd2a0" opacity=".6"/>
      ${caja(X + 1.1, Y - 0.06, 31, 0.6, 0.32, 5, "#1b1410", "#0d0b09", "#15120e")}
      <line x1="${fx}" y1="${fy}" x2="${hx}" y2="${hy}" stroke="#9aa3ad" stroke-width="5"/>
      ${rueda(X, 0.1, 16, "#1f1a15")}
      ${caja(X + 0.02, Y - 0.05, 40, 0.22, 0.3, 9, "#ff7a1a", "#b8520f", "#d9620f")}
      <circle cx="${iso(X - 0.02, Y + 0.25, 44)[0]}" cy="${iso(X - 0.02, Y + 0.25, 44)[1]}" r="4.5" fill="#fff6c8" stroke="#1b1410" stroke-width="1.5"/>
      <line x1="${iso(X + 0.12, Y - 0.25, 52)[0]}" y1="${iso(X + 0.12, Y - 0.25, 52)[1]}" x2="${iso(X + 0.12, Y + 0.55, 52)[0]}" y2="${iso(X + 0.12, Y + 0.55, 52)[1]}" stroke="#1b1410" stroke-width="4" stroke-linecap="round"/>`;
  })();

  // Planta y máquina de café, de adorno.
  const planta = `${caja(12.2, 3.6, 0, 0.6, 0.6, 18, "#8a5a34", "#5f3d22", "#734a2a")}
    <circle cx="${iso(12.5, 3.9, 34)[0]}" cy="${iso(12.5, 3.9, 34)[1]}" r="15" fill="#3f8f4a" stroke="#1b1410" stroke-width="1.5"/><circle cx="${iso(12.5, 3.9, 46)[0] - 6}" cy="${iso(12.5, 3.9, 46)[1]}" r="10" fill="#4fa95b" stroke="#1b1410" stroke-width="1.5"/>`;
  const cafetera = `${caja(0.3, 5.0, 0, 0.8, 0.9, 30, "#3a3a44", "#24242c", "#2e2e38")}${caja(0.4, 5.2, 30, 0.6, 0.5, 22, "#c0392b", "#8e2a20", "#a93226")}`;

  // Luz de los flexos del techo sobre cada fila de mesas.
  const luces = MESAS.slice(0, agentes.length)
    .map(([x, y]) => `<polygon points="${pts(iso(x - 0.3, y - 0.6), iso(x + 2.3, y - 0.6), iso(x + 2.3, y + 1.4), iso(x - 0.3, y + 1.4))}" fill="#ffd27a" opacity=".05"/>`)
    .join("");

  // Las mesas, de atrás hacia delante.
  const cabezas: Record<string, [number, number]> = {};
  const etiquetas: Record<string, [number, number]> = {};
  const fot = opciones.fotograma ?? 0;
  const mesas = agentes
    .slice(0, MESAS.length)
    .map((a, i) => {
      const [x, y] = MESAS[i]!;
      const on = a.estado === "trabajando";
      const [px, py] = iso(x + 1, y - 0.45, 0);
      cabezas[a.id] = [(px / ANCHO) * 100, ((py - 78) / ALTO) * 100];
      const [lx, ly] = iso(x + 1, y + 0.32, 28);
      const [nx, ny] = iso(x + 1, y + 1.55, 0);
      etiquetas[a.id] = [(nx / ANCHO) * 100, (ny / ALTO) * 100];
      const fuera = opciones.ausente === a.id;
      const silla = `<rect x="${px - 12}" y="${py - 58}" width="24" height="34" fill="#2b2b33" stroke="#1b1410" stroke-width="1.5" shape-rendering="crispEdges"/>`;
      return `<g class="taller-${a.estado}${opciones.sacudido === a.id ? " t-sacude" : ""}" data-id="${esc(a.id)}">
        ${on && !fuera ? `<ellipse cx="${px}" cy="${py - 50}" rx="30" ry="24" fill="${a.c}" opacity="${fot % 2 ? 0.16 : 0.26}"/>` : ""}
        <ellipse cx="${px}" cy="${py - 4}" rx="16" ry="6" fill="#000" opacity=".25"/>
        ${fuera ? silla : monigote(px, py, a.c, a.estado, habla === a.id, fot)}
        ${caja(x, y, 0, 2, 1, 26, "#b07a4c", "#7a4f2e", "#8f5e37")}
        <polygon points="${pts(iso(x + 0.62, y + 0.2, 26), iso(x + 1.38, y + 0.2, 26), iso(x + 1.38, y + 0.6, 26), iso(x + 0.62, y + 0.6, 26))}" fill="#9aa3ad"/>
        <polygon points="${pts(iso(x + 0.62, y + 0.32, 26), iso(x + 1.38, y + 0.32, 26), iso(x + 1.38, y + 0.32, 50), iso(x + 0.62, y + 0.32, 50))}" fill="#2a2a32" stroke="#1b1410" stroke-width="1.2"/>
        <circle cx="${lx}" cy="${ly}" r="4.5" fill="${on ? a.c : "#4a4a55"}" opacity="${on && fot % 2 ? 0.6 : 1}"/>
        <polygon points="${pts(iso(x + 1.5, y + 0.45, 26), iso(x + 1.85, y + 0.45, 26), iso(x + 1.85, y + 0.75, 26), iso(x + 1.5, y + 0.75, 26))}" fill="#f4ecdc"/>
        <polygon points="${pts(iso(x + 1.55, y + 0.5, 26.5), iso(x + 1.8, y + 0.5, 26.5), iso(x + 1.8, y + 0.7, 26.5), iso(x + 1.55, y + 0.7, 26.5))}" fill="${a.c}" opacity=".35"/>
        ${opciones.sinTextos ? "" : `<rect x="${nx - 40}" y="${ny - 11}" width="80" height="19" rx="4" fill="#15120e" opacity=".85"/>
        <text x="${nx}" y="${ny + 3}" text-anchor="middle" font-size="12.5" font-weight="800" fill="${a.c}">${esc(a.corto)}</text>`}
      </g>`;
    })
    .join("");

  const estrellas = noche
    ? Array.from({ length: 6 }, (_, k) => {
        const [sx, sy] = iso(8.6 + k * 0.5, 0, 74 + ((k * 23) % 60));
        return `<rect x="${sx}" y="${sy}" width="2" height="2" fill="#fff"/>`;
      }).join("")
    : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}" font-family="Verdana, Arial, sans-serif" shape-rendering="crispEdges" text-rendering="optimizeSpeed">
    <defs><radialGradient id="t-fondo" cx=".5" cy=".55" r=".7"><stop offset="0" stop-color="#2a221b"/><stop offset="1" stop-color="#0c0a08"/></radialGradient><linearGradient id="t-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cielo[0]}"/><stop offset="1" stop-color="${cielo[1]}"/></linearGradient></defs>
    <rect width="${ANCHO}" height="${ALTO}" fill="url(#t-fondo)"/>
    ${paredes}${ventana}${estrellas}${puerta}${pizarraSvg}${cartel}${reloj}${herramientas}${estante}${suelo}${luces}${planta}${cafetera}${moto}${mesas}
  </svg>`;
  return { svg, cabezas, etiquetas, rotulos };
}

export const CSS_DEL_TALLER = `
@keyframes t-teclea{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
@keyframes t-zz{0%{opacity:0;transform:translate(0,0)}30%{opacity:1}100%{opacity:0;transform:translate(10px,-22px)}}
@keyframes t-humo{0%{opacity:0;transform:translateY(0)}40%{opacity:.8}100%{opacity:0;transform:translateY(-10px)}}
@keyframes t-parpadeo{0%,100%{opacity:.95}50%{opacity:.45}}
@keyframes t-habla{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.3)}}
@keyframes t-sacudida{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px) rotate(-4deg)}40%{transform:translateX(6px) rotate(3deg)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
@keyframes t-salta{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes t-aparece{from{opacity:0;transform:translate(-50%,-30%) scale(.4)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
.t-sacude{transform-box:fill-box;transform-origin:bottom center;animation:t-sacudida .5s 2}
.t-visita{position:absolute;width:6.5%;aspect-ratio:60/100;transform:translate(-50%,-100%);transition:left 1.2s linear,top 1.2s linear;pointer-events:none;z-index:3}
.t-visita.andando svg{animation:t-salta .3s steps(2) infinite}
.t-efecto{position:absolute;transform:translate(-50%,-50%);pointer-events:none;z-index:4;animation:t-aparece .25s ease-out;width:16%;aspect-ratio:4/3}
.t-efecto svg{width:100%;height:100%}
@keyframes t-grr{0%{opacity:0;transform:translate(0,0) scale(.6)}20%{opacity:1;transform:translate(4px,-6px) scale(1.1)}60%{opacity:1;transform:translate(-3px,-14px) rotate(-6deg)}100%{opacity:0;transform:translate(6px,-26px) rotate(4deg)}}
.t-reche{position:absolute;width:7.5%;aspect-ratio:70/100;transform:translate(-50%,-100%);transition:left 2s linear,top 2s linear;pointer-events:none;z-index:3}
.t-reche.andando svg{animation:t-salta .3s steps(2) infinite}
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
.t-chat{position:absolute;inset:0 0 auto 0;height:17%;pointer-events:none}
.t-burbuja{position:absolute;transform:translateX(-50%);display:flex;align-items:center;gap:6px;max-width:42%;width:max-content;background:#fff;color:#1b1410;border:2px solid #1b1410;border-radius:8px;padding:3px 9px 3px 4px;font:600 13px/1.25 Barlow,system-ui,sans-serif;box-shadow:0 3px 0 #1b1410;transition:bottom .35s ease,opacity .35s ease}
.t-burbuja.nueva{animation:t-sube .3s ease-out}
.t-burbuja i{flex:none;width:16px;height:16px;border:2px solid #1b1410;border-radius:3px}
.t-burbuja b{font-weight:800}
.t-burbuja span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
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

/** El monigote suelto, para la visita de Juanjo. */
export function monigoteSuelto(c: string, estado: string) {
  return `<svg viewBox="0 0 60 100" style="width:100%;height:100%;overflow:visible" aria-hidden="true">${monigote(30, 96, c, estado, false)}
    <rect x="22" y="72" width="7" height="24" fill="#2b2b33" stroke="#1b1410" stroke-width="1.2" shape-rendering="crispEdges"/>
    <rect x="31" y="72" width="7" height="24" fill="#2b2b33" stroke="#1b1410" stroke-width="1.2" shape-rendering="crispEdges"/></svg>`;
}

// Reche: de vez en cuando entra en el taller con el plato de pasta del día. Antes era dronero; ahora sirve pasta.
export const PLATOS_DE_RECHE = ["fideos", "macarrones", "espaguetis con tomate", "tallarines", "lazos", "raviolis", "fideuá"];
export const platoDeHoy = (fecha = new Date()) => PLATOS_DE_RECHE[fecha.getDay()]!;

export function recheSuelto(plato: string, hablando: boolean) {
  const conTomate = /tomate|raviolis|fideuá/.test(plato);
  const tiras =
    plato === "macarrones" || plato === "lazos"
      ? [0, 1, 2, 3, 4].map((k) => `<rect x="${44 + (k % 3) * 5}" y="${46 + Math.floor(k / 3) * 3}" width="4" height="2.5" rx="1" fill="#f3c35a" stroke="#c9952e" stroke-width=".6"/>`).join("")
      : [0, 1, 2].map((k) => `<path d="M${43 + k * 2} ${50 - k} q4 -4 8 0 t6 0" stroke="#f3c35a" stroke-width="1.6" fill="none"/>`).join("");
  return `<svg viewBox="0 0 70 100" style="width:100%;height:100%;overflow:visible" aria-hidden="true">
    ${monigote(30, 96, "#f4ecdc", "trabajando", hablando)}
    <rect x="20" y="16" width="20" height="9" fill="#ffffff" stroke="#1b1410" stroke-width="1.5" shape-rendering="crispEdges"/>
    <rect x="18" y="8" width="24" height="10" rx="5" fill="#ffffff" stroke="#1b1410" stroke-width="1.5"/>
    <rect x="22" y="58" width="16" height="14" fill="#ff7a1a" opacity=".8" shape-rendering="crispEdges"/>
    <rect x="22" y="72" width="7" height="24" fill="#2b2b33" stroke="#1b1410" stroke-width="1.2" shape-rendering="crispEdges"/>
    <rect x="31" y="72" width="7" height="24" fill="#2b2b33" stroke="#1b1410" stroke-width="1.2" shape-rendering="crispEdges"/>
    <ellipse cx="50" cy="52" rx="15" ry="5" fill="#ffffff" stroke="#1b1410" stroke-width="1.5"/>
    <ellipse cx="50" cy="49" rx="9" ry="4" fill="#f3c35a"/>${tiras}
    ${conTomate ? `<circle cx="48" cy="47" r="2.4" fill="#d0362a"/><circle cx="53" cy="49" r="1.8" fill="#d0362a"/>` : ""}
    <path d="M38 50 q8 -2 12 -4" stroke="#f0c39b" stroke-width="4" stroke-linecap="round"/>
    <path class="t-vapor" d="M46 42 q-2 -4 1 -8 M52 42 q-2 -4 1 -8" stroke="#ffffff" stroke-width="1.3" fill="none"/>
  </svg>`;
}

/** Pinta el SVG del taller en un lienzo a poca resolución y lo amplía un número exacto de veces (cada punto del dibujo
 * ocupa 2, 3 o 4 píxeles de la pantalla, sin medios píxeles), con bordes duros: así se ve en píxel nítido, no
 * difuminado. Solo en el navegador. */
let ultimoPintado = 0;
export function pintarEnLienzo(lienzo: HTMLCanvasElement, svg: string) {
  const turno = ++ultimoPintado;
  const caja = lienzo.parentElement?.clientWidth || 900;
  const dpr = window.devicePixelRatio || 1;
  const fisico = caja * dpr;
  const veces = Math.max(2, Math.round(fisico / 420));
  const ancho = Math.floor(fisico / veces);
  const alto = Math.round((ancho * ALTO) / ANCHO);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    if (turno !== ultimoPintado) return;
    if (lienzo.width !== ancho) lienzo.width = ancho;
    if (lienzo.height !== alto) lienzo.height = alto;
    lienzo.style.width = `${(ancho * veces) / dpr}px`;
    lienzo.style.height = `${(alto * veces) / dpr}px`;
    const ctx = lienzo.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, ancho, alto);
    ctx.drawImage(img, 0, 0, ancho, alto);
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}
