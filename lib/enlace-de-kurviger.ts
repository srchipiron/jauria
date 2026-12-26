import type { Punto } from "@/lib/gpx";
import { MAXIMO_DE_MARCAS } from "@/lib/ruta-por-carretera";

// Un enlace de Kurviger no trae el trazado, sino los sitios por los que pasa y cómo se quiere ir (sin autovías, sin
// repetir carretera…). Con eso el camino se vuelve a calcular en Jauría. El corto (kurv.gr) solo redirige al largo.

export type RutaDeKurviger = { marcas: Punto[]; nombre: string | null; sinAutovias: boolean; sinRepetir: boolean };

const esKurviger = (host: string) => /^(www\.)?kurviger\.(com|de)$/.test(host);

/** El enlace de Kurviger que haya en un texto (al compartir viene con palabras delante), o `null`. */
export function enlaceDeKurviger(texto: string): string | null {
  for (const trozo of texto.match(/https?:\/\/[^\s<>"]+/gi) ?? []) {
    try {
      const url = new URL(trozo.replace(/[).,;]+$/, ""));
      if (url.hostname === "kurv.gr" ? codigoCorto(url) : esKurviger(url.hostname)) return url.href.replace(/^http:/, "https:");
    } catch {
      // No era una dirección.
    }
  }
  return null;
}

/** El código de un enlace corto (`kurv.gr/mGyEP` → `mGyEP`), o `null` si no es uno. */
export function codigoCorto(url: URL): string | null {
  return url.hostname === "kurv.gr" ? (/^\/([A-Za-z0-9_-]{2,40})\/?$/.exec(url.pathname)?.[1] ?? null) : null;
}

/** Lo que dice el enlace largo; `null` si no es de Kurviger o no lleva los puntos (una ruta de su nube). */
export function leerEnlaceDeKurviger(enlace: string): RutaDeKurviger | "muchos" | null {
  let url: URL;
  try {
    url = new URL(enlace);
  } catch {
    return null;
  }
  if (!esKurviger(url.hostname)) return null;
  const datos = url.searchParams;
  const todas = datos.getAll("point").map((p) => p.split(",").map((n) => (n.trim() ? Number(n) : NaN)) as Punto);
  // Dos seguidos iguales no dicen nada.
  const marcas = todas.filter((p, i) => !i || p.join() !== todas[i - 1]!.join());
  if (marcas.length < 2 || !marcas.every((p) => p.length === 2 && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180)) return null;
  if (marcas.length > MAXIMO_DE_MARCAS) return "muchos";
  return {
    marcas: marcas.map(([lat, lon]) => [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5]),
    nombre: datos.get("document_title")?.trim().slice(0, 120) || null,
    sinAutovias: datos.get("avoid_motorways") === "true",
    sinRepetir: datos.getAll("additional_weighting").includes("avoid_edges"),
  };
}

/** El enlace para dejarlo en la salida, donde caben 500 letras: sin lo que Kurviger no necesita para abrir la ruta. */
export function enlaceParaGuardar(enlace: string): string {
  if (enlace.length <= 500) return enlace;
  const url = new URL(enlace);
  for (const sobra of ["details", "route_id", "route_collection_id"]) url.searchParams.delete(sobra);
  const corto = url.href.replace(/%2C/gi, ",");
  return corto.length <= 500 ? corto : "";
}
