// Ficha antirrobo de una moto (migración 118). Solo la ve su dueño; el cartel de «moto robada», cualquiera con el
// enlace mientras está robada.

export type Antirrobo = {
  bastidor: string | null;
  color: string | null;
  senas: string | null;
  robada_en: string | null;
  robada_donde: string | null;
  contacto: string | null;
  aviso: string | null;
  cartel: string;
};

export const COLUMNAS_ANTIRROBO = "bastidor, color, senas, robada_en, robada_donde, contacto, aviso, cartel";

/** Lo que da `moto_robada(cartel)` para el cartel público. */
export type MotoRobada = {
  moto: string | null;
  tipo: string | null;
  foto: string | null;
  matricula: string | null;
  bastidor: string | null;
  color: string | null;
  senas: string | null;
  robada_en: string;
  donde: string | null;
  contacto: string | null;
  aviso: string | null;
  club: string | null;
};
