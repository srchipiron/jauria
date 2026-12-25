// «Mi taller» (migración 68): el cuaderno de mantenimiento y las fechas que vencen de cada moto.
// Es privado de cada persona. Sirve en servidor y en pantalla.
import type { SupabaseClient } from "@supabase/supabase-js";
import { ZONA } from "@/lib/formato";

export const CLASES_DE_APUNTE = [
  { clase: "aceite", nombre: "Aceite y filtros" },
  { clase: "ruedas", nombre: "Ruedas" },
  { clase: "frenos", nombre: "Frenos" },
  { clase: "transmision", nombre: "Cadena o correa" },
  { clase: "revision", nombre: "Revisión" },
  { clase: "itv", nombre: "ITV" },
  { clase: "bateria", nombre: "Batería" },
  { clase: "otro", nombre: "Otra cosa" },
] as const;
// «km» es el apunte rápido de «Kilómetros de hoy»: no sale entre las clases del formulario del cuaderno.
export type ClaseDeApunte = (typeof CLASES_DE_APUNTE)[number]["clase"] | "km";
export const NOMBRE_DE_CLASE = { ...Object.fromEntries(CLASES_DE_APUNTE.map((c) => [c.clase, c.nombre])), km: "Kilómetros" } as Record<ClaseDeApunte, string>;

export const TIPOS_DE_FECHA = [
  { tipo: "itv", nombre: "ITV" },
  { tipo: "seguro", nombre: "Seguro" },
  { tipo: "revision", nombre: "Revisión" },
  { tipo: "impuesto", nombre: "Impuesto" },
  { tipo: "otro", nombre: "Otra" },
] as const;
// El carné (migración 113) no sale entre las de una moto: es de la persona y va aparte, arriba de Mi taller.
export type TipoDeFecha = (typeof TIPOS_DE_FECHA)[number]["tipo"] | "carne";
export const NOMBRE_DE_FECHA = { ...Object.fromEntries(TIPOS_DE_FECHA.map((c) => [c.tipo, c.nombre])), carne: "Carné de conducir" } as Record<TipoDeFecha, string>;

export type Apunte = { id: string; moto_id: string; fecha: string; clase: ClaseDeApunte; que: string; km: number | null; taller: string | null; coste: number | null; nota: string | null };
export type FechaDelTaller = {
  /** Sin moto solo el carné. */
  id: string; moto_id: string | null; tipo: TipoDeFecha; titulo: string | null; vence: string; nota: string | null;
  /** Solo en el seguro: el teléfono de asistencia en carretera. */
  telefono: string | null;
  /** Vence también a estos km (lo que llegue antes) y, si se pone, se repite cada `cada_km`. */
  vence_km: number | null; cada_km: number | null;
};
export const COLUMNAS_APUNTE = "id, moto_id, fecha, clase, que, km, taller, coste, nota";
export const COLUMNAS_FECHA = "id, moto_id, tipo, titulo, vence, nota, vence_km, cada_km, telefono";

/** Las tres preguntas con las que se empieza (`/taller/empezar`), en este orden. */
export const PASOS_DEL_TALLER = ["itv", "seguro", "carne"] as const;
export type PasoDelTaller = (typeof PASOS_DEL_TALLER)[number];

/** Con cuántos km de antelación se empieza a avisar. */
export const KM_DE_AVISO = 1000;

/** Los km que lleva una moto: los más altos apuntados en su cuaderno (null si no hay ninguno). */
export function kmDeLaMoto(apuntes: { km: number | null }[]): number | null {
  const km = apuntes.map((a) => a.km).filter((k): k is number => k !== null);
  return km.length ? Math.max(...km) : null;
}

/** Cuántos km faltan para una fecha que vence por km (negativo si ya se pasó), o null si no se sabe. */
export const kmHasta = (venceKm: number | null, km: number | null) => (venceKm !== null && km !== null ? venceKm - km : null);

/** «a los 38.000 km (faltan 1.200)», «a los 38.000 km (te has pasado 300)». */
export function cuandoVenceKm(venceKm: number, km: number | null): string {
  const a = `a los ${venceKm.toLocaleString("es-ES")} km`;
  const falta = kmHasta(venceKm, km);
  if (falta === null) return a;
  return falta >= 0 ? `${a} (faltan ${falta.toLocaleString("es-ES")})` : `${a} (te has pasado ${(-falta).toLocaleString("es-ES")})`;
}

/** Si una fecha del taller está cerca: por días o por km, lo que llegue antes. */
export function estaCerca(f: Pick<FechaDelTaller, "vence" | "vence_km">, km: number | null, hoy = hoyPeninsular()) {
  const falta = kmHasta(f.vence_km, km);
  return diasHasta(f.vence, hoy) <= DIAS_DE_AVISO || (falta !== null && falta <= KM_DE_AVISO);
}

/** Con cuántos días de antelación se empieza a avisar. */
export const DIAS_DE_AVISO = 30;

/** Hoy en la península, como AAAA-MM-DD. */
export const hoyPeninsular = () => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());

/** Días que faltan para una fecha (negativo si ya pasó). */
export function diasHasta(vence: string, hoy = hoyPeninsular()): number {
  return Math.round((Date.parse(`${vence}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86400000);
}

/** «vence hoy», «vence en 12 días», «venció hace 3 días». */
export function cuandoVence(vence: string, hoy = hoyPeninsular()): string {
  const d = diasHasta(vence, hoy);
  if (d === 0) return "vence hoy";
  if (d === 1) return "vence mañana";
  if (d > 1) return d > 60 ? `vence en ${Math.round(d / 30)} meses` : `vence en ${d} días`;
  return d === -1 ? "venció ayer" : `venció hace ${-d} días`;
}

export const nombreDeFecha = (f: Pick<FechaDelTaller, "tipo" | "titulo">) => (f.tipo === "otro" && f.titulo ? f.titulo : f.titulo ? `${NOMBRE_DE_FECHA[f.tipo]} · ${f.titulo}` : NOMBRE_DE_FECHA[f.tipo]);

const F_DIA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** Un día suelto (sin hora): «15 mar 2027». */
export const diaCorto = (dia: string) => F_DIA.format(new Date(`${dia}T00:00:00Z`)).replace(".", "");

export const euros = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 });

/** Un día (AAAA-MM-DD) n años después. El 29 de febrero pasa al 28 si el año de destino no es bisiesto. */
export function sumarAnios(dia: string, n: number) {
  const [a, m, d] = dia.split("-").map(Number) as [number, number, number];
  const destino = a + n;
  const ultimo = new Date(Date.UTC(destino, m, 0)).getUTCDate();
  return `${destino}-${String(m).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

/** El teléfono de asistencia en carretera: cifras, espacios y un «+» delante (lo mismo que mira la base de datos). */
export const ES_TELEFONO_DE_ASISTENCIA = /^\+?[0-9 ]{3,20}$/;

/** Los teléfonos de asistencia en carretera de mis seguros, para «Tengo un problema en ruta». */
export type Asistencia = { moto: string | null; compania: string | null; telefono: string };
export async function misAsistencias(supabase: SupabaseClient, usuarioId: string): Promise<Asistencia[]> {
  const { data } = await supabase.from("taller_fechas").select("titulo, telefono, motos(nombre)").eq("usuario_id", usuarioId).eq("tipo", "seguro").not("telefono", "is", null).limit(6);
  return ((data ?? []) as unknown as { titulo: string | null; telefono: string; motos: { nombre: string | null } | null }[]).map((f) => ({ moto: f.motos?.nombre ?? null, compania: f.titulo, telefono: f.telefono }));
}

/** Los papeles de una moto que se pueden guardar en «Mi taller» (migración 163). */
export const CLASES_DE_PAPEL = [
  { clase: "seguro", nombre: "Póliza del seguro" },
  { clase: "permiso", nombre: "Permiso de circulación" },
  { clase: "ficha", nombre: "Ficha técnica" },
  { clase: "itv", nombre: "Tarjeta de la ITV" },
  { clase: "otro", nombre: "Otro papel" },
] as const;

export type ClaseDePapel = (typeof CLASES_DE_PAPEL)[number]["clase"];

export type Papel = { id: string; moto_id: string; clase: ClaseDePapel; titulo: string | null; nombre_fichero: string; tipo: string; bytes: number; subido_en: string };

/** Sin la ruta del fichero: esa solo la lee el servidor. */
export const COLUMNAS_PAPEL = "id, moto_id, clase, titulo, nombre_fichero, tipo, bytes, subido_en";

/** Lo que cabe en una subida (el alojamiento no deja pasar más de 4,5 MB). */
export const TOPE_PAPEL = 4 * 1024 * 1024;

export const nombreDePapel = (p: Pick<Papel, "clase" | "titulo">) =>
  p.clase === "otro" && p.titulo ? p.titulo : (CLASES_DE_PAPEL.find((c) => c.clase === p.clase)?.nombre ?? "Papel");

export type PapelAMano = { nombre: string; href: string };

/**
 * La póliza y el permiso de circulación que guardé en «Mi taller», para tenerlos a mano en «Tengo un problema en ruta»
 * (un percance o un control). Solo los míos (la base de datos no deja ver otros).
 */
export async function misPapelesAMano(supabase: SupabaseClient, slug: string, usuarioId: string): Promise<PapelAMano[]> {
  const { data } = await supabase
    .from("taller_papeles")
    .select("id, moto_id, clase, titulo, motos(nombre)")
    .eq("usuario_id", usuarioId)
    .in("clase", ["seguro", "permiso"])
    .order("subido_en", { ascending: false })
    .limit(6);
  const filas = (data ?? []) as unknown as { id: string; moto_id: string; clase: ClaseDePapel; titulo: string | null; motos: { nombre: string | null } | null }[];
  const varias = new Set(filas.map((f) => f.moto_id)).size > 1;
  return filas.map((f) => ({
    nombre: (f.clase === "seguro" ? "Mi póliza del seguro" : "Mi permiso de circulación") + (varias && f.motos?.nombre ? ` (${f.motos.nombre})` : ""),
    href: `/c/${slug}/taller/${f.moto_id}/papel/${f.id}`,
  }));
}
