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
};

/** Lo que devuelve una acción de formulario: un error o un aviso de que ha ido bien. */
export type EstadoAccion = { error?: string; ok?: string };
