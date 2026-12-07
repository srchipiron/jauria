// Avisos de peligro en la carretera (migración 122): lo común a la pantalla, al mapa y al directo.

import type { Punto } from "@/lib/gpx";

export const TIPOS_DE_PELIGRO = ["gravilla", "obras", "aceite", "animales", "bache", "otro"] as const;
export type TipoDePeligro = (typeof TIPOS_DE_PELIGRO)[number];

export const NOMBRE_DE_PELIGRO: Record<TipoDePeligro, string> = {
  gravilla: "Gravilla",
  obras: "Obras",
  aceite: "Aceite o gasoil",
  animales: "Animales",
  bache: "Bache",
  otro: "Otro peligro",
};

export const HORAS_DE_PELIGRO = [24, 48, 72] as const;

/** Lo que piden las pantallas de un aviso (sin la foto grande ni los votos). */
export const COLUMNAS_PELIGRO = "id, tipo, nota, lat, lon, foto, horas, creado_en, caduca_en, sigue_en, no_esta, usuario_id, autor:perfiles!peligros_usuario_id_fkey(nombre, mote)";

export type Peligro = {
  id: string;
  tipo: TipoDePeligro;
  nota: string | null;
  lat: number;
  lon: number;
  foto: string | null;
  horas: number;
  creado_en: string;
  caduca_en: string;
  sigue_en: string | null;
  no_esta: number;
  usuario_id: string | null;
  autor: { nombre: string; mote: string | null } | null;
};

/** Lo justo para pintarlo en un mapa. */
export type AvisoEnMapa = {
  id: string;
  tipo: TipoDePeligro;
  nota: string | null;
  lat: number;
  lon: number;
  /** De dónde sale: de un socio (amarillo), de la DGT (naranja) o un tramo de riesgo para motos (rojo). */
  origen?: "socio" | "dgt" | "motos";
  /** Lo que sale al tocarlo, si no es «tipo · nota». */
  rotulo?: string;
};

/** Distancia en km entre dos puntos. */
export function kmEntre(a: Punto, b: Punto) {
  const rad = (g: number) => (g * Math.PI) / 180;
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Cuánto se aparta un aviso de la ruta para contar como «en tu ruta». */
export const CERCA_DE_LA_RUTA_KM = 1;

/**
 * Los avisos que caen a menos de 1 km de la ruta o del punto de encuentro. Con rutas largas (hasta 5000 puntos) se
 * descarta antes por la caja que rodea la ruta, para no medir cada aviso contra cada punto.
 */
export function cercaDeLaRuta<T extends { lat: number; lon: number }>(avisos: T[], ruta: Punto[] | null, punto: Punto | null): T[] {
  const puntos = [...(ruta ?? []), ...(punto ? [punto] : [])];
  if (!puntos.length || !avisos.length) return [];
  const margen = 0.02; // unos 2 km
  const lats = puntos.map((p) => p[0]);
  const lons = puntos.map((p) => p[1]);
  const caja = [Math.min(...lats) - margen, Math.max(...lats) + margen, Math.min(...lons) - margen, Math.max(...lons) + margen];
  return avisos.filter((a) => {
    if (a.lat < caja[0]! || a.lat > caja[1]! || a.lon < caja[2]! || a.lon > caja[3]!) return false;
    return puntos.some((p) => Math.abs(p[0] - a.lat) < margen && kmEntre(p, [a.lat, a.lon]) <= CERCA_DE_LA_RUTA_KM);
  });
}

/** «Caduca en 5 h», «Caduca en 2 días»… */
export function quedaPara(caduca: string, ahora = Date.now()) {
  const horas = Math.max(0, Math.round((new Date(caduca).getTime() - ahora) / 3_600_000));
  if (horas < 1) return "Caduca en menos de una hora";
  if (horas < 36) return `Caduca en ${horas} h`;
  return `Caduca en ${Math.round(horas / 24)} días`;
}

/** «Hace 20 min», «Hace 3 h», «Hace 2 días». */
export function haceCuanto(fecha: string, ahora = Date.now()) {
  const min = Math.max(0, Math.round((ahora - new Date(fecha).getTime()) / 60_000));
  if (min < 60) return min < 2 ? "Ahora mismo" : `Hace ${min} min`;
  const horas = Math.round(min / 60);
  if (horas < 36) return `Hace ${horas} h`;
  return `Hace ${Math.round(horas / 24)} días`;
}

/**
 * Los avisos vivos del club que caen cerca de la ruta o del punto de encuentro de una salida (para su mapa y el
 * directo). Recibe el cliente de quien mira: la base de datos ya decide si los puede ver.
 */
export async function peligrosCercaDe(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  clubId: string,
  ruta: Punto[] | null,
  punto: Punto | null,
): Promise<AvisoEnMapa[]> {
  if (!ruta?.length && !punto) return [];
  const { data } = await supabase
    .from("peligros")
    .select("id, tipo, nota, lat, lon")
    .eq("club_id", clubId)
    .gt("caduca_en", new Date().toISOString())
    .limit(300);
  return cercaDeLaRuta((data ?? []) as AvisoEnMapa[], ruta, punto);
}
