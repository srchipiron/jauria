import type { Punto } from "@/lib/gpx";
import { codigoCorto, esKurviger, leerEnlaceDeKurviger } from "@/lib/enlace-de-kurviger";
import { cortoDeGoogle, esGoogle, leerEnlaceDeGoogle } from "@/lib/enlace-de-google";

// Los enlaces que Jauría sabe poner en el mapa: los que llevan dentro los sitios por los que pasa la ruta (Kurviger y
// Google Maps). Calimoto no: sus condiciones solo dejan sacar una ruta con su «Exportar GPX», así que se explica cómo.

/** `faltan`: paradas que el enlace nombra sin decir dónde están; `sinPrincipio`, si es la primera («Mi ubicación»). */
export type RutaDeEnlace = { marcas: Punto[]; nombre: string | null; sinAutovias: boolean; sinRepetir: boolean; faltan?: string[]; sinPrincipio?: boolean };
export type SitioDeEnlace = { sitio: Punto; nombre: string | null };
/** Google solo dice el nombre y la zona: hay que tocar el sitio exacto. */
export type SitioCerca = { cerca: Punto; nombre: string | null };
export type App = "Kurviger" | "Google Maps";

function direcciones(texto: string): URL[] {
  return (texto.match(/https?:\/\/[^\s<>"]+/gi) ?? []).flatMap((t) => {
    const limpia = t.replace(/[).,;]+$/, "").replace(/^http:/i, "https:");
    return URL.canParse(limpia) ? [new URL(limpia)] : [];
  });
}

const appDe = (url: URL): App | null =>
  codigoCorto(url) || esKurviger(url.hostname) ? "Kurviger" : cortoDeGoogle(url) || esGoogle(url) ? "Google Maps" : null;

/** El enlace que se puede poner en el mapa y haya en un texto (al compartir viene con palabras delante), o `null`. */
export function enlaceQueSeTrae(texto: string): string | null {
  return direcciones(texto).find(appDe)?.href ?? null;
}

export function appDelEnlace(enlace: string): App | null {
  const url = direcciones(enlace)[0];
  return url ? appDe(url) : null;
}

export const esDeCalimoto = (texto: string) => direcciones(texto).some((u) => /(^|\.)calimoto\.(com|eu)$/.test(u.hostname));

/** La dirección corta a la que preguntar (la escribimos nosotros, con su código repasado), o `null` si ya es la larga. */
export function dondePreguntar(enlace: string): string | null {
  const url = new URL(enlace);
  const codigo = codigoCorto(url);
  return codigo ? `https://kurv.gr/${codigo}` : cortoDeGoogle(url);
}

export const leerEnlace = (largo: string) => leerEnlaceDeKurviger(largo) ?? leerEnlaceDeGoogle(largo);

/** El enlace para dejarlo en la salida, donde caben 500 letras: sin lo que su app no necesita para abrir la ruta. */
export function enlaceParaGuardar(enlace: string): string {
  if (enlace.length <= 500) return enlace;
  const url = new URL(enlace);
  const sobran = esGoogle(url) ? ["entry", "g_ep", "skid", "hl", "authuser", "coh"] : ["details", "route_id", "route_collection_id"];
  for (const sobra of sobran) url.searchParams.delete(sobra);
  const corto = url.href.replace(/%2C/gi, ",");
  return corto.length <= 500 ? corto : "";
}
