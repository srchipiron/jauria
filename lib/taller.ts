// «Mi taller» (migración 68): el cuaderno de mantenimiento y las fechas que vencen de cada moto.
// Es privado de cada persona. Sirve en servidor y en pantalla.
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
export type ClaseDeApunte = (typeof CLASES_DE_APUNTE)[number]["clase"];
export const NOMBRE_DE_CLASE = Object.fromEntries(CLASES_DE_APUNTE.map((c) => [c.clase, c.nombre])) as Record<ClaseDeApunte, string>;

export const TIPOS_DE_FECHA = [
  { tipo: "itv", nombre: "ITV" },
  { tipo: "seguro", nombre: "Seguro" },
  { tipo: "revision", nombre: "Revisión" },
  { tipo: "impuesto", nombre: "Impuesto" },
  { tipo: "otro", nombre: "Otra" },
] as const;
export type TipoDeFecha = (typeof TIPOS_DE_FECHA)[number]["tipo"];
export const NOMBRE_DE_FECHA = Object.fromEntries(TIPOS_DE_FECHA.map((c) => [c.tipo, c.nombre])) as Record<TipoDeFecha, string>;

export type Apunte = { id: string; moto_id: string; fecha: string; clase: ClaseDeApunte; que: string; km: number | null; taller: string | null; coste: number | null; nota: string | null };
export type FechaDelTaller = { id: string; moto_id: string; tipo: TipoDeFecha; titulo: string | null; vence: string; nota: string | null };
export const COLUMNAS_APUNTE = "id, moto_id, fecha, clase, que, km, taller, coste, nota";
export const COLUMNAS_FECHA = "id, moto_id, tipo, titulo, vence, nota";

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
