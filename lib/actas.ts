// Libro de actas del club (migración 119): asambleas y reuniones de la junta. Borrador hasta que se aprueba.

import type { Rol } from "@/lib/tipos";

export type Organo = "asamblea_ordinaria" | "asamblea_extraordinaria" | "junta_directiva";

export type Acta = {
  id: string;
  numero: number;
  organo: Organo;
  fecha: string;
  lugar: string | null;
  asistentes: string | null;
  orden_del_dia: string | null;
  acuerdos: string;
  aprobada: boolean;
  aprobada_en: string | null;
};

export const COLUMNAS_ACTA = "id, numero, organo, fecha, lugar, asistentes, orden_del_dia, acuerdos, aprobada, aprobada_en";

export const ORGANOS: { valor: Organo; nombre: string }[] = [
  { valor: "asamblea_ordinaria", nombre: "Asamblea general ordinaria" },
  { valor: "asamblea_extraordinaria", nombre: "Asamblea general extraordinaria" },
  { valor: "junta_directiva", nombre: "Reunión de la junta directiva" },
];

export const nombreDeOrgano = (o: string) => ORGANOS.find((x) => x.valor === o)?.nombre ?? "Reunión";

/** Una fila del libro de socios (migración 119): la lleva la base de datos sola desde los miembros. */
export type FilaLibroSocios = {
  id: string;
  numero: number;
  usuario_id: string | null;
  nombre: string;
  rol: Rol;
  alta: string;
  baja: string | null;
};
export const COLUMNAS_LIBRO_SOCIOS = "id, numero, usuario_id, nombre, rol, alta, baja";
