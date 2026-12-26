import { MAXIMO_DE_PUNTOS, leerRuta, type Punto } from "@/lib/gpx";
import { MAXIMO_DE_MARCAS } from "@/lib/ruta-por-carretera";

// La ruta que alguien se hace en «Rutas cerca de ti» (con cuenta o sin ella): se queda en su móvil para ponerla en una
// salida de su grupo, y se pasa a otros con un enlace que lleva solo las marcas, no el trazado.

const CLAVE = "jauria:ruta-hecha";
const DIAS = 14;

export type RutaGuardada = { nombre: string; ruta: Punto[] };

export function guardarRuta(r: RutaGuardada) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ ...r, ruta: r.ruta.slice(0, MAXIMO_DE_PUNTOS), cuando: Date.now() }));
  } catch {
    // Sin sitio o en modo privado: se puede llevar igual con el GPX.
  }
}

export function rutaGuardada(): RutaGuardada | null {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as { nombre?: unknown; ruta?: unknown; cuando?: unknown } | null;
    const ruta = leerRuta(v?.ruta);
    if (!v || !ruta || typeof v.cuando !== "number" || Date.now() - v.cuando > DIAS * 86400000) return null;
    return { ruta, nombre: typeof v.nombre === "string" ? v.nombre.slice(0, 120) : "Ruta" };
  } catch {
    return null;
  }
}

/** Lo que va tras `#` en el enlace: al ir ahí, no llega al servidor ni a sus registros. */
export function marcasEnTexto(marcas: Punto[], sinAutovias: boolean, sinRepetir = false) {
  return `por=${marcas.map((p) => p.map((n) => n.toFixed(4)).join(",")).join(";")}${sinAutovias ? "&sin=autovias" : ""}${sinRepetir ? "&vuelta=otra" : ""}`;
}

export function marcasDeTexto(texto: string): { marcas: Punto[]; sinAutovias: boolean; sinRepetir: boolean } | null {
  const datos = new URLSearchParams(texto.replace(/^#/, ""));
  const marcas = (datos.get("por") ?? "").split(";").map((p) => p.split(",").map(Number) as Punto);
  const valen = marcas.length > 1 && marcas.length <= MAXIMO_DE_MARCAS && marcas.every((p) => p.length === 2 && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180);
  return valen ? { marcas, sinAutovias: datos.get("sin") === "autovias", sinRepetir: datos.get("vuelta") === "otra" } : null;
}
