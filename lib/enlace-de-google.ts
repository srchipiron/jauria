import type { Punto } from "@/lib/gpx";
import type { RutaDeEnlace, SitioCerca, SitioDeEnlace } from "@/lib/enlace-de-ruta";
import { MAXIMO_DE_MARCAS } from "@/lib/ruta-por-carretera";

// Los enlaces de Google Maps («Compartir indicaciones» o «Compartir sitio») llevan dentro los sitios con sus coordenadas.
// El corto (maps.app.goo.gl) solo redirige al largo. Nunca se abre la página: se lee la dirección y ya está.

export const esGoogle = (url: URL) =>
  (/^(www\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(url.hostname) && /^\/maps(\/|$)/.test(url.pathname)) || /^maps\.google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(url.hostname);

/** La dirección corta, escrita de nuevo por nosotros, o `null` si no es una. */
export function cortoDeGoogle(url: URL): string | null {
  const codigo = url.hostname === "maps.app.goo.gl" ? /^\/([A-Za-z0-9_-]{5,60})\/?$/.exec(url.pathname) : url.hostname === "goo.gl" ? /^\/(maps\/[A-Za-z0-9_-]{4,60})\/?$/.exec(url.pathname) : null;
  return codigo ? `https://${url.hostname}/${codigo[1]}` : null;
}

const punto = (lat: number, lon: number): Punto | null =>
  Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5] : null;

/** «36.84,-2.46» escrito como sitio. */
function comoCoordenadas(texto: string): Punto | null {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(texto);
  return m ? punto(Number(m[1]), Number(m[2])) : null;
}

type Ficha = { campo: number; tipo: string; valor: string; dentro: Ficha[] };

/** `!4m2!1d-2.4!2d36.8`: cada «m» dice cuántas fichas de las siguientes van dentro. */
function fichas(datos: string): Ficha[] {
  const sueltas = datos.split("!").flatMap((t) => {
    const m = /^(\d+)([a-z])(.*)$/.exec(t);
    return m ? [{ campo: Number(m[1]), tipo: m[2]!, valor: m[3]!, dentro: [] as Ficha[] }] : [];
  });
  let i = 0;
  const leer = (hasta: number, hondo: number): Ficha[] => {
    const salen: Ficha[] = [];
    while (i < hasta) {
      const f = sueltas[i++]!;
      if (f.tipo === "m" && hondo < 12) f.dentro = leer(Math.min(hasta, i + (Number(f.valor) || 0)), hondo + 1);
      salen.push(f);
    }
    return salen;
  };
  return leer(sueltas.length, 0);
}

const numero = (f: Ficha[], campo: number) => Number(f.find((x) => x.campo === campo && x.tipo === "d")?.valor ?? NaN);

/** Las coordenadas de un sitio: `8m2` (3 latitud, 4 longitud) o `2m2` (1 longitud, 2 latitud), según de dónde salga el enlace. */
function donde(sitio: Ficha[]): Punto | null {
  const a = sitio.find((f) => f.campo === 8 && f.tipo === "m")?.dentro;
  if (a) return punto(numero(a, 3), numero(a, 4));
  const b = sitio.find((f) => f.campo === 2 && f.tipo === "m")?.dentro;
  return b ? punto(numero(b, 2), numero(b, 1)) : null;
}

const claro = (trozo: string) => {
  try {
    return decodeURIComponent(trozo.replace(/\+/g, " ")).trim();
  } catch {
    return "";
  }
};
/** «Puerto de Alisas, CA-261, 2, 39813 Arredondo» → «Puerto de Alisas». */
const corto = (sitio: string) =>
  comoCoordenadas(sitio) || /^-?\d+°/.test(sitio)
    ? ""
    : // Delante a veces va su código corto («8FMM+HX8 …»), que no le dice nada a nadie.
      sitio
        .split(",")[0]!
        .replace(/^[2-9CFGHJMPQRVWX]{4,8}\+[2-9CFGHJMPQRVWX]{2,3}(\s+|$)/, "")
        .replace(/\*+/g, "")
        .trim();

/** Lo que dice el enlace largo: una ruta, un sitio, «muchos» si pasa de lo que cabe, o `null` si no trae coordenadas. */
export function leerEnlaceDeGoogle(enlace: string): RutaDeEnlace | SitioDeEnlace | SitioCerca | "muchos" | null {
  if (!URL.canParse(enlace)) return null;
  const url = new URL(enlace);
  if (!esGoogle(url)) return null;
  const q = url.searchParams;
  const trozos = url.pathname.split("/").slice(2);
  const datos = fichas(claro(trozos.find((t) => t.startsWith("data=")) ?? "").slice(5));

  if (trozos[0] !== "dir") {
    // Un sitio: el de la ficha, o el que se manda por WhatsApp (?q=36.84,-2.46).
    const sitio = datos.find((f) => f.campo === 4 && f.tipo === "m")?.dentro ?? [];
    const suyo = donde(sitio) ?? donde(sitio.find((f) => f.campo === 3 && f.tipo === "m")?.dentro ?? []);
    const p = suyo ?? comoCoordenadas(q.get("q") ?? q.get("query") ?? q.get("ll") ?? "") ?? comoCoordenadas(claro(trozos[1] ?? ""));
    if (p) return { sitio: p, nombre: (trozos[0] === "place" && corto(claro(trozos[1] ?? "")).slice(0, 120)) || null };
    // Compartido desde el móvil: solo el nombre y el código del sitio.
    const cerca = cercaDelCodigo(q.get("ftid") ?? sitio.find((f) => f.campo === 3 && f.tipo === "m")?.dentro.find((f) => f.campo === 1 && f.tipo === "s")?.valor ?? "");
    if (cerca) return { cerca, nombre: corto(trozos[0] === "place" ? claro(trozos[1] ?? "") : (q.get("q") ?? "")).slice(0, 120) || null };
  }

  let nombres: string[];
  let puntos: (Punto | null)[];
  let vias: Punto[][] = [];
  let sinAutovias = false;
  const varios = (texto: string | null, corte: RegExp) => (texto ? texto.split(corte) : []);
  if (trozos[0] === "dir" && trozos.length > 2) {
    const hasta = trozos.findIndex((t, i) => i > 0 && /^(@|data=|am=t)/.test(t));
    nombres = trozos.slice(1, hasta < 0 ? undefined : hasta).map(claro);
    // La barra del final no es otra parada; la del principio (`/dir//Berja`), sí: «Mi ubicación».
    if (nombres.length > 1 && !nombres[nombres.length - 1]) nombres.pop();
    const ruta = datos.find((f) => f.campo === 4 && f.tipo === "m")?.dentro.find((f) => f.campo === 4 && f.tipo === "m")?.dentro ?? [];
    const sitios = ruta.filter((f) => f.campo === 1 && f.tipo === "m");
    puntos = nombres.map((n, i) => {
      // Las coordenadas van dentro de su ficha (enlaces del móvil) o al lado (los del ordenador).
      const suyo = sitios[i]?.dentro ?? [];
      return donde(suyo.find((f) => f.campo === 1 && f.tipo === "m")?.dentro ?? []) ?? donde(suyo) ?? comoCoordenadas(n);
    });
    // Donde se ha arrastrado la línea para que pase por otra carretera.
    vias = sitios.map((s) =>
      s.dentro
        .filter((f) => f.campo === 3 && f.tipo === "m")
        .flatMap((f) => {
          const v = f.dentro.find((x) => x.campo === 1 && x.tipo === "m")?.dentro;
          const p = v && punto(numero(v, 2), numero(v, 1));
          return p ? [p] : [];
        }),
    );
    sinAutovias = ruta.some((f) => f.campo === 2 && f.tipo === "m" && f.dentro.some((x) => x.campo === 1 && x.tipo === "b" && x.valor === "1"));
  } else {
    nombres = q.has("destination")
      ? [q.get("origin") ?? "", ...varios(q.get("waypoints"), /\|/), q.get("destination")!]
      : q.has("daddr")
        ? [q.get("saddr") ?? "", ...varios(q.get("daddr"), /\s+to:\s*/)]
        : [];
    puntos = nombres.map(comoCoordenadas);
    sinAutovias = /highways/.test(q.get("avoid") ?? "");
  }

  const marcas: Punto[] = [];
  puntos.forEach((p, i) => {
    for (const x of [p, ...(vias[i] ?? [])]) if (x && x.join() !== marcas[marcas.length - 1]?.join()) marcas.push(x);
  });
  if (marcas.length < 2) return null;
  if (marcas.length > MAXIMO_DE_MARCAS) return "muchos";
  const [de, a] = [corto(nombres[0] ?? ""), corto(nombres[nombres.length - 1] ?? "")];
  return {
    marcas,
    nombre: de && a ? (de === a ? `Vuelta desde ${de}` : `${de} – ${a}`).slice(0, 120) : null,
    sinAutovias,
    sinRepetir: false,
    faltan: nombres.filter((_, i) => i > 0 && !puntos[i]).map((n) => corto(n) || "una parada"),
    sinPrincipio: !puntos[0],
  };
}

/**
 * Más o menos dónde está un sitio que solo trae su código (`0x12a3…:0x9ac1…`): la primera mitad es una celda S2, la
 * cuadrícula de la Tierra que usa Google. Medido con 89 enlaces: un negocio cae casi siempre a menos de 200 m, pero un
 * pueblo o una calle, a varios km. Sirve para llevar el mapa allí, no para marcar el punto.
 */
export function cercaDelCodigo(codigo: string): Punto | null {
  const m = /^0x([0-9a-f]{1,16}):0x[0-9a-f]{1,16}$/i.exec(codigo);
  if (!m) return null;
  const bits = BigInt(`0x${m[1]}`).toString(2).padStart(64, "0");
  const cara = parseInt(bits.slice(0, 3), 2);
  const fin = bits.lastIndexOf("1");
  if (cara > 5 || fin < 3) return null;
  // La curva de Hilbert: cada dos bits dicen en qué cuarto de la celda se entra.
  const cuartos = [[0, 1, 3, 2], [0, 2, 3, 1], [3, 2, 0, 1], [3, 1, 0, 2]];
  const giros = [1, 0, 0, 3];
  const niveles = Math.floor((fin - 3) / 2);
  let giro = cara & 1;
  let [i, j] = [0, 0];
  for (let k = 0; k < niveles; k++) {
    const p = parseInt(bits.slice(3 + 2 * k, 5 + 2 * k), 2);
    const cuarto = cuartos[giro]![p]!;
    i = i * 2 + (cuarto >> 1);
    j = j * 2 + (cuarto & 1);
    giro ^= giros[p]!;
  }
  const plano = (n: number) => {
    const s = (n + 0.5) / 2 ** niveles;
    return s >= 0.5 ? (4 * s * s - 1) / 3 : (1 - 4 * (1 - s) ** 2) / 3;
  };
  const [u, v] = [plano(i), plano(j)];
  const [x, y, z] = ([[1, u, v], [-u, 1, v], [-u, -v, 1], [-1, -v, -u], [v, -1, -u], [v, u, -1]] as const)[cara]!;
  return punto((Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI, (Math.atan2(y, x) * 180) / Math.PI);
}
