// Inscripciones a eventos (migración 46): lo que comparten pantallas, acciones y el Excel.

export const TALLAS = ["XS", "S", "M", "L", "XL", "XXL", "3XL"] as const;

export type ConfigInscripcion = {
  inscripcion: boolean;
  inscripcion_precio: number | null;
  inscripcion_pago: string | null;
  inscripcion_plazas: number | null;
  inscripcion_hasta: string | null;
  inscripcion_talla: boolean;
  inscripcion_comida: boolean;
};

export const COLUMNAS_CONFIG_INSCRIPCION =
  "inscripcion, inscripcion_precio, inscripcion_pago, inscripcion_plazas, inscripcion_hasta, inscripcion_talla, inscripcion_comida";

export type EstadoInscripcion = { abierta: boolean; ocupadas: number; plazas: number | null; mia: string | null };

export type Inscripcion = {
  id: string;
  usuario_id: string | null;
  nombre: string;
  telefono: string | null;
  email: string | null;
  moto: string | null;
  club_de_origen: string | null;
  talla: string | null;
  comida: boolean;
  acompanantes: number;
  nota: string | null;
  pagada: boolean;
  pagada_en: string | null;
  creada_en: string;
};

export const COLUMNAS_INSCRIPCION =
  "id, usuario_id, nombre, telefono, email, moto, club_de_origen, talla, comida, acompanantes, nota, pagada, pagada_en, creada_en";

export const eurosInscripcion = (n: number) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);

/** «Quedan 12 plazas» / «Sin límite» / «Completa». */
export function textoPlazasInscripcion(estado: EstadoInscripcion) {
  if (estado.plazas === null) return `${estado.ocupadas} ${estado.ocupadas === 1 ? "inscrito" : "inscritos"}`;
  const quedan = Math.max(0, estado.plazas - estado.ocupadas);
  return quedan === 0 ? "Inscripción completa" : `Quedan ${quedan} de ${estado.plazas} plazas`;
}
