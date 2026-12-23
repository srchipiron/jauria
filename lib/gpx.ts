// Rutas: leer un GPX, aligerarlo y volver a generarlo. Sin dependencias, para usarlo igual en el navegador y en el servidor.

/** Un punto del mapa: [latitud, longitud]. */
export type Punto = [number, number];

/** Tope de puntos que se guardan por ruta. Un GPX de un día de moto trae varios miles; con esto el trazado no cambia a la vista. */
export const MAXIMO_DE_PUNTOS = 1500;

const esPunto = (p: unknown): p is Punto =>
  Array.isArray(p) &&
  p.length === 2 &&
  typeof p[0] === "number" &&
  typeof p[1] === "number" &&
  Number.isFinite(p[0]) &&
  Number.isFinite(p[1]) &&
  Math.abs(p[0]) <= 90 &&
  Math.abs(p[1]) <= 180;

/** Comprueba que algo llegado de fuera (un formulario, la base de datos) es una ruta. Si no, `null`. */
export function leerRuta(valor: unknown): Punto[] | null {
  if (!Array.isArray(valor) || valor.length < 2 || valor.length > 5000 || !valor.every(esPunto)) return null;
  return valor as Punto[];
}

/** Coordenadas escritas a mano o copiadas de un mapa: «36.8381, -2.4597». */
export function leerCoordenadas(texto: string): Punto | null {
  const m = /^\s*\(?\s*(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*\)?\s*$/.exec(texto);
  if (!m) return null;
  const punto = [Number(m[1]!.replace(",", ".")), Number(m[2]!.replace(",", "."))];
  return esPunto(punto) ? punto : null;
}

/** Los puntos de un trozo de GPX con esa etiqueta (con prefijo o sin él). */
function puntosCon(xml: string, etiqueta: string): Punto[] {
  const puntos: Punto[] = [];
  const patron = new RegExp(`<(?:[\\w.-]+:)?(?:${etiqueta})\\b([^>]*)>`, "gi");
  for (let trozo = patron.exec(xml); trozo; trozo = patron.exec(xml)) {
    const lat = /\blat\s*=\s*["']([^"']+)["']/i.exec(trozo[1]!);
    const lon = /\blon\s*=\s*["']([^"']+)["']/i.exec(trozo[1]!);
    // Algunas apps en español escriben los decimales con coma. El 0,0 (en el Atlántico) es un GPS que aún no sabía dónde estaba.
    const punto = [Number(lat?.[1]?.replace(",", ".")), Number(lon?.[1]?.replace(",", "."))];
    if (esPunto(punto) && (punto[0] !== 0 || punto[1] !== 0)) puntos.push(punto);
  }
  return puntos;
}

/**
 * Saca el trazado de un fichero GPX: la pista grabada (trkpt), o si no la ruta planificada (rtept, con los puntos
 * intermedios que añade Garmin), o si no los puntos sueltos (wpt). Si trae varias pistas y una sigue donde acaba la otra,
 * van juntas; si no (variantes, otros días), la más larga: unirlas pintaba una raya de una punta a otra del mapa.
 */
export function puntosDeGpx(xml: string): Punto[] {
  for (const [bloque, etiqueta] of [["trk", "trkpt"], ["rte", "rtept|rpt"]] as const) {
    const trozos = xml.match(new RegExp(`<(?:[\\w.-]+:)?${bloque}(?=[\\s>])[\\s\\S]*?</(?:[\\w.-]+:)?${bloque}\\s*>`, "gi")) ?? [xml];
    const pistas: Punto[][] = [];
    for (const t of trozos) {
      const puntos = puntosCon(t, etiqueta);
      if (!puntos.length) continue;
      const anterior = pistas[pistas.length - 1];
      if (anterior && kilometros([anterior[anterior.length - 1]!, puntos[0]!]) <= 5) for (const p of puntos) anterior.push(p);
      else pistas.push(puntos);
    }
    const larga = pistas.length > 1 ? pistas.reduce((m, p) => (kilometros(p) > kilometros(m) ? p : m)) : (pistas[0] ?? []);
    if (larga.length >= 2) return larga;
  }
  const sueltos = puntosCon(xml, "wpt");
  return sueltos.length >= 2 ? sueltos : [];
}

/** El nombre de la ruta que trae el GPX (el de la pista, el de la ruta o el del fichero), si trae alguno. */
export function nombreDeGpx(xml: string): string | null {
  for (const etiqueta of ["trk", "rte", "metadata"]) {
    const bloque = new RegExp(`<(?:[\\w.-]+:)?${etiqueta}\\b[^>]*>([\\s\\S]*?)</(?:[\\w.-]+:)?${etiqueta}>`, "i").exec(xml)?.[1];
    const nombre = bloque && /<(?:[\w.-]+:)?name\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?name>/i.exec(bloque)?.[1];
    if (nombre) {
      const limpio = nombre
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&#(x[0-9a-f]{1,6}|\d{1,7});/gi, (_t, n: string) => {
          const codigo = /^x/i.test(n) ? parseInt(n.slice(1), 16) : Number(n);
          return codigo > 31 && codigo <= 0x10ffff ? String.fromCodePoint(codigo) : "";
        })
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();
      if (limpio) return limpio.slice(0, 120);
    }
  }
  return null;
}

/** Deja la ruta en un número de puntos manejable (repartidos a lo largo del trazado) y con 5 decimales (cerca de 1 metro). */
export function aligerar(puntos: Punto[], maximo = MAXIMO_DE_PUNTOS): Punto[] {
  const redondo = (p: Punto): Punto => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5];
  if (puntos.length <= maximo) return puntos.map(redondo);
  const salida: Punto[] = [];
  const paso = (puntos.length - 1) / (maximo - 1);
  for (let i = 0; i < maximo; i++) salida.push(redondo(puntos[Math.round(i * paso)]!));
  return salida;
}

/** Kilómetros de un trazado (para enseñarlos antes de guardar; al guardar manda el cálculo de la base de datos). */
export function kilometros(puntos: Punto[]): number {
  const rad = (grados: number) => (grados * Math.PI) / 180;
  let total = 0;
  for (let i = 1; i < puntos.length; i++) {
    const [lat1, lon1] = puntos[i - 1]!;
    const [lat2, lon2] = puntos[i]!;
    const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
    total += 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  return Math.round(total * 10) / 10;
}

const escapar = (texto: string) => texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Genera un GPX con la ruta, para abrirlo en el GPS o en la app de navegación de cada uno. */
export function aGpx(nombre: string, puntos: Punto[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Jauria" xmlns="http://www.topografix.com/GPX/1/1">',
    `  <metadata><name>${escapar(nombre)}</name></metadata>`,
    "  <trk>",
    `    <name>${escapar(nombre)}</name>`,
    "    <trkseg>",
    ...puntos.map(([lat, lon]) => `      <trkpt lat="${lat}" lon="${lon}"></trkpt>`),
    "    </trkseg>",
    "  </trk>",
    "</gpx>",
    "",
  ].join("\n");
}

/** Cuántos puntos de la ruta se le pasan a Google Maps: la app admite hasta 9 paradas además del destino. */
export const PASOS_PARA_NAVEGAR = 8;

/**
 * Google Maps con la ruta entera: desde donde estés, al comienzo de la ruta, por unos puntos repartidos a la misma
 * distancia y hasta el final. No la sigue al metro (Google busca su camino entre punto y punto), pero sí por dónde va.
 */
export function navegarLaRuta(ruta: Punto[], pasos = PASOS_PARA_NAVEGAR): string | null {
  if (ruta.length < 2) return null;
  const rad = (g: number) => (g * Math.PI) / 180;
  const acumulado = [0];
  for (let i = 1; i < ruta.length; i++) {
    const [a1, o1] = ruta[i - 1]!;
    const [a2, o2] = ruta[i]!;
    const h = Math.sin(rad(a2 - a1) / 2) ** 2 + Math.cos(rad(a1)) * Math.cos(rad(a2)) * Math.sin(rad(o2 - o1) / 2) ** 2;
    acumulado.push(acumulado[i - 1]! + 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h))));
  }
  const total = acumulado[acumulado.length - 1]!;
  const texto = ([lat, lon]: Punto) => `${lat.toFixed(5)},${lon.toFixed(5)}`;
  // El comienzo y, a partes iguales, los demás (sin el final, que es el destino).
  const elegidos: Punto[] = [ruta[0]!];
  let j = 0;
  for (let k = 1; k < pasos; k++) {
    const meta = (total * k) / pasos;
    while (j < acumulado.length - 1 && acumulado[j]! < meta) j++;
    const p = ruta[j]!;
    if (texto(p) !== texto(elegidos[elegidos.length - 1]!)) elegidos.push(p);
  }
  const destino = ruta[ruta.length - 1]!;
  const parametros = new URLSearchParams({ api: "1", destination: texto(destino), travelmode: "driving", waypoints: elegidos.map(texto).join("|") });
  return `https://www.google.com/maps/dir/?${parametros.toString()}`;
}

/** Enlaces para ir a un punto con la app de navegación que use cada uno. */
export function enlacesParaLlegar([lat, lon]: Punto) {
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`,
    waze: `https://waze.com/ul?ll=${lat},${lon}&navigate=yes`,
    apple: `https://maps.apple.com/?daddr=${lat},${lon}`,
  };
}

/** La forma de una ruta para dibujarla en pequeño: pocos puntos y redondeados (no hace falta más precisión). */
export function formaPequena(ruta: unknown, puntos: number): [number, number][] | null {
  const trazado = leerRuta(ruta);
  if (!trazado || trazado.length < 2) return null;
  return aligerar(trazado, puntos).map(([lat, lon]): [number, number] => [Math.round(lat * 1e3) / 1e3, Math.round(lon * 1e3) / 1e3]);
}
