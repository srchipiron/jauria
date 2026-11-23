export type Rol = "presidente" | "junta" | "jefe_ruta" | "socio" | "aspirante" | "simpatizante";

export const NOMBRE_ROL: Record<Rol, string> = {
  presidente: "Presidente",
  junta: "Junta",
  jefe_ruta: "Jefe de ruta",
  socio: "Socio",
  aspirante: "Aspirante",
  simpatizante: "Simpatizante",
};

export type Permiso =
  | "club.administrar"
  | "socios.gestionar"
  | "noticias.publicar"
  | "salidas.organizar"
  | "privado.ver"
  | "salidas.apuntarse";

export type Club = {
  id: string;
  slug: string;
  nombre: string;
  lema: string | null;
  descripcion: string | null;
  localidad: string | null;
  provincia: string | null;
  fundado_en: number | null;
  color: string;
};

/** Fila de la función `mis_clubes()`: un club del usuario, con su rol y lo que puede hacer en él. */
export type MiClub = {
  club_id: string;
  slug: string;
  nombre: string;
  color: string;
  rol: Rol;
  cargo: string | null;
  permisos: Permiso[];
};

export type Noticia = {
  id: string;
  club_id: string;
  titulo: string;
  cuerpo: string;
  visibilidad: "publica" | "socios";
  publicada_en: string;
};

export type Salida = {
  id: string;
  club_id: string;
  titulo: string;
  descripcion: string | null;
  fecha: string;
  punto_encuentro: string;
  plazas: number | null;
  apuntados: number;
  abierta: boolean;
  estado: "programada" | "cancelada";
  encuentro_lat: number | null;
  encuentro_lon: number | null;
  ruta_km: number | null;
  ruta_nombre: string | null;
  ruta_enlace: string | null;
};

/** Columnas de una salida para listas y tarjetas: todo menos el trazado de la ruta, que pesa y solo hace falta en el detalle. */
export const COLUMNAS_SALIDA =
  "id, club_id, titulo, descripcion, fecha, punto_encuentro, plazas, apuntados, abierta, estado, encuentro_lat, encuentro_lon, ruta_km, ruta_nombre, ruta_enlace";

/** Lo que devuelve una acción de formulario: un error o un aviso de que ha ido bien. */
export type EstadoAccion = { error?: string; ok?: string };

/** Fila de `ficha_socio()`: lo que le toca ver de un socio a quien lo mira. */
export type FichaSocio = {
  usuario_id: string;
  nombre: string;
  moto: string | null;
  localidad: string | null;
  sobre_mi: string | null;
  rol: Rol;
  cargo: string | null;
  alta_en: string;
  telefono: string | null;
  emergencia_nombre: string | null;
  emergencia_telefono: string | null;
  ve_reservado: boolean;
};

export const ORDEN_ROL: Rol[] = ["presidente", "junta", "jefe_ruta", "socio", "aspirante", "simpatizante"];
