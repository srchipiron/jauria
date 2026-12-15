export type Rol = "presidente" | "junta" | "jefe_ruta" | "socio" | "aspirante" | "simpatizante";

export const NOMBRE_ROL: Record<Rol, string> = {
  presidente: "Presidente",
  junta: "Junta",
  jefe_ruta: "Jefe de ruta",
  socio: "Socio",
  aspirante: "Aspirante",
  simpatizante: "Simpatizante",
};

export type TipoMoto = "trail" | "naked" | "deportiva" | "custom" | "turismo" | "scooter" | "enduro" | "clasica" | "otra";

/** Tipos de moto, en el orden en que se ofrecen. */
export const TIPOS_DE_MOTO: { tipo: TipoMoto; nombre: string }[] = [
  { tipo: "trail", nombre: "Trail" },
  { tipo: "naked", nombre: "Naked" },
  { tipo: "deportiva", nombre: "Deportiva" },
  { tipo: "custom", nombre: "Custom" },
  { tipo: "turismo", nombre: "Turismo" },
  { tipo: "scooter", nombre: "Scooter" },
  { tipo: "enduro", nombre: "Enduro" },
  { tipo: "clasica", nombre: "Clásica" },
  { tipo: "otra", nombre: "Otra" },
];

export const NOMBRE_TIPO_MOTO = Object.fromEntries(TIPOS_DE_MOTO.map(({ tipo, nombre }) => [tipo, nombre])) as Record<TipoMoto, string>;

/** «Trail y Enduro», «Trail, Enduro y Custom». */
export function listaDeTipos(tipos: TipoMoto[]) {
  const nombres = tipos.map((t) => NOMBRE_TIPO_MOTO[t]);
  return nombres.length <= 1 ? (nombres[0] ?? "") : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

export type Permiso =
  | "club.administrar"
  | "socios.gestionar"
  | "noticias.publicar"
  | "salidas.organizar"
  | "privado.ver"
  | "salidas.apuntarse"
  /** En los grupos: proponer salidas y llevar las propias (sin los datos reservados que abre `salidas.organizar`). */
  | "salidas.proponer";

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
  logo_ruta: string | null;
  portada_ruta: string | null;
  enlace_instagram: string | null;
  enlace_facebook: string | null;
  enlace_web: string | null;
  email_contacto: string | null;
  telefono_contacto: string | null;
  /** `club`: motoclub con junta y cargos. `grupo`: gente que queda para rodar, sin junta. */
  tipo: TipoClub;
  /** Apartados de la web pública que se enseñan, en su orden (nulo: el orden de siempre). */
  web_secciones: SeccionWeb[] | null;
  /** Texto del botón grande de la portada (nulo: «Quiero unirme»). */
  web_boton: string | null;
  /** Fotos de la galería de la web (rutas del almacén). */
  web_galeria: string[];
  sede_nombre: string | null;
  sede_lat: number | null;
  sede_lon: number | null;
  /** El club no lleva cuotas: no se enseñan (lo decide quien lo administra en «Web del club»). */
  sin_cuotas: boolean;
  /** Club privado: solo lo ven sus miembros (sin web pública, sin «Quiero unirme», fuera de la Liga y del directorio). */
  privado: boolean;
  /** El club usa «Sede»: abrir y cerrar el local desde la app, con su registro (migración 144). */
  sede_activa: boolean;
  nevera_activa: boolean;
  material_activo: boolean;
  normas_activas: boolean;
  puntos_carne: number;
  buzon_activo: boolean;
  sede_aforo: number | null;
  /** Su web pública enseña «Abierto ahora» cuando la sede está abierta. */
  sede_en_la_web: boolean;
};

export type TipoClub = "club" | "grupo";

/** Columnas de un club que hacen falta para pintar su web y sus pantallas. */
export const COLUMNAS_CLUB =
  "id, slug, nombre, lema, descripcion, localidad, provincia, fundado_en, color, logo_ruta, portada_ruta, enlace_instagram, enlace_facebook, enlace_web, email_contacto, telefono_contacto, tipo, web_secciones, web_boton, web_galeria, sede_nombre, sede_lat, sede_lon, sin_cuotas, privado, sede_activa, sede_en_la_web, nevera_activa, material_activo, normas_activas, puntos_carne, buzon_activo, sede_aforo";

/** Los apartados que puede tener la web pública de un club (los mismos que admite la base de datos). */
export type SeccionWeb = "salidas" | "noticias" | "quienes" | "bloques" | "galeria" | "sede" | "contacto" | "unirme" | "comercios";

/** Nombre de cada apartado, en el orden de siempre. Los nuevos (apartados propios, galería, sede) no se ven si están vacíos. */
export const SECCIONES_WEB: { clave: SeccionWeb; nombre: string; soloClub?: boolean }[] = [
  { clave: "salidas", nombre: "Próximas salidas" },
  { clave: "noticias", nombre: "Noticias" },
  { clave: "comercios", nombre: "Descuentos", soloClub: true },
  { clave: "quienes", nombre: "Quiénes somos" },
  { clave: "bloques", nombre: "Apartados propios" },
  { clave: "galeria", nombre: "Galería de fotos" },
  { clave: "sede", nombre: "Dónde estamos" },
  { clave: "contacto", nombre: "Contacto y redes" },
  { clave: "unirme", nombre: "Quiero unirme" },
];

/** Qué apartados salen en la web, en su orden. Sin orden guardado: todos, en el de siempre. */
export function seccionesDeLaWeb(club: Pick<Club, "web_secciones" | "tipo">): SeccionWeb[] {
  const validas = SECCIONES_WEB.filter((s) => !s.soloClub || esClub(club.tipo)).map((s) => s.clave);
  return club.web_secciones ? club.web_secciones.filter((s) => validas.includes(s)) : validas;
}

/** En un grupo los roles se llaman de forma más sencilla: no hay junta ni presidente, hay quien lo lleva. */
export const NOMBRE_ROL_GRUPO: Record<Rol, string> = {
  presidente: "Lo lleva",
  // «Organizar» queda solo para las salidas (guía de ruta); quien ayuda a llevar el grupo lleva la gente y las noticias.
  junta: "Ayuda a llevarlo",
  jefe_ruta: "Guía de ruta",
  socio: "Miembro",
  aspirante: "Recién llegado",
  simpatizante: "Amigo",
};

/** Cómo prefiere cada uno que le nombren: en masculino, en femenino o sin decir (sale como hasta ahora). */
export type Genero = "m" | "f";
export const NOMBRE_ROL_F: Record<Rol, string> = {
  presidente: "Presidenta",
  junta: "Junta",
  jefe_ruta: "Jefa de ruta",
  socio: "Socia",
  aspirante: "Aspirante",
  simpatizante: "Simpatizante",
};
export const NOMBRE_ROL_GRUPO_F: Record<Rol, string> = { ...NOMBRE_ROL_GRUPO, aspirante: "Recién llegada", simpatizante: "Amiga" };

/** Los nombres de los roles según sea un club o un grupo y, si se sabe, en masculino o en femenino. */
export function nombresDeRol(tipo: TipoClub | null | undefined, genero?: Genero | null): Record<Rol, string> {
  if (genero === "f") return tipo === "grupo" ? NOMBRE_ROL_GRUPO_F : NOMBRE_ROL_F;
  return tipo === "grupo" ? NOMBRE_ROL_GRUPO : NOMBRE_ROL;
}

/**
 * Lo que pide quien ya está dentro como simpatizante y le da a «Quiero ser socio», con las palabras del club o del grupo
 * y en su género: «Ya es simpatizante y quiere ser socio», «Ya es amiga y quiere ser miembro».
 */
export function pideSerSocio(tipo: TipoClub | null | undefined, genero?: Genero | null) {
  const r = nombresDeRol(tipo, genero);
  return `Ya es ${r.simpatizante.toLowerCase()} y quiere ser ${r.socio.toLowerCase()}.`;
}

/**
 * El rótulo de alguien en su club o grupo: en un club, su cargo si lo tiene («Tesorero») o su rol; en un grupo de
 * amigos, siempre el nombre del rol del grupo («Lo lleva», «Miembro»), aunque le quede un cargo de cuando era club.
 */
export function papelEnElClub(p: { cargo?: string | null; rol: Rol; genero?: Genero | null }, tipo: TipoClub | null | undefined, genero?: Genero | null) {
  return (tipo !== "grupo" && p.cargo?.trim()) || nombresDeRol(tipo, genero ?? p.genero)[p.rol];
}

/** Cómo se llama a la gente: socios en un club, miembros en un grupo. Y el sitio: un club tiene sede; un grupo, donde queda. */
export function palabras(tipo: TipoClub | null | undefined) {
  return tipo === "grupo"
    ? { socios: "miembros", Socios: "Miembros", socio: "miembro", club: "grupo", Club: "Grupo", junta: "quien lo lleva", Junta: "Organizar", dondeEstamos: "Dónde quedamos" }
    : { socios: "socios", Socios: "Socios", socio: "socio", club: "club", Club: "Club", junta: "la junta", Junta: "Junta", dondeEstamos: "Dónde estamos" };
}

/**
 * ¿Es un club (con junta, cuotas y papeles) y no un grupo de amigos? Cuotas, documentos y descuentos son solo de
 * clubes: en un grupo no se enseñan en ningún menú y sus pantallas mandan al inicio.
 */
export function esClub(tipo: TipoClub | null | undefined) {
  return tipo !== "grupo";
}

/** Si el club lleva cuotas: los grupos nunca, y un club si no las ha apagado (`sin_cuotas`). */
export function usaCuotas(club: { tipo: TipoClub | null | undefined; sin_cuotas?: boolean | null }) {
  return esClub(club.tipo) && !club.sin_cuotas;
}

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
  /** Rutas de sus fotos en el almacén; la primera hace de portada. */
  fotos: string[];
  fijada: boolean;
};

/** Columnas de una noticia que se enseñan: sin quién la escribió (eso va por `noticia_firmas`). */
export const COLUMNAS_NOTICIA = "id, club_id, titulo, cuerpo, visibilidad, publicada_en, fotos, fijada";

/** Un identificador de la base de datos (uuid). Para no consultar nada con lo que no lo es. */
/** Una pantalla de dentro de un club (`/c/<club>/…`), para volver a ella después de entrar. Sin puntos ni dobles barras. */
export const ES_RUTA_DEL_CLUB = /^\/c\/[a-z0-9-]{2,60}(\/[a-z0-9-]{1,80}){1,6}(\?[a-z0-9=&_-]{1,120})?$/i;
export const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Colores que se proponen para un club. */
export const COLORES_DE_CLUB = [
  { valor: "#f97316", nombre: "Naranja" },
  { valor: "#ef4444", nombre: "Rojo" },
  { valor: "#eab308", nombre: "Amarillo" },
  { valor: "#22c55e", nombre: "Verde" },
  { valor: "#14b8a6", nombre: "Turquesa" },
  { valor: "#38bdf8", nombre: "Azul" },
  { valor: "#a78bfa", nombre: "Morado" },
  { valor: "#f472b6", nombre: "Rosa" },
];

export type Salida = {
  /** Oficial: la organiza el club. Libre: la propone un socio por su cuenta y no da puntos hasta que se hace oficial. */
  oficial: boolean;
  /** Con inscripción (precio, plazas, talla…): se va inscribiéndose. Opcional porque no todas las consultas la piden. */
  inscripcion?: boolean;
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
  /** Tipos de moto que pueden ir. Vacío: cualquiera. */
  tipos_moto: TipoMoto[];
  /** Ruta del cartel de la salida en el almacén, si lo tiene. */
  cartel_ruta: string | null;
  /** Datos prácticos, todos opcionales. */
  comida: string | null;
  precio: string | null;
  repostaje: string | null;
  vuelta: string | null;
  llevar: string | null;
  dificultad: Dificultad | null;
};

export const DIFICULTADES = [
  { valor: "facil", nombre: "Fácil" },
  { valor: "media", nombre: "Media" },
  { valor: "exigente", nombre: "Exigente" },
] as const;
export type Dificultad = (typeof DIFICULTADES)[number]["valor"];

/** Columnas de una salida para listas y tarjetas: todo menos el trazado de la ruta, que pesa y solo hace falta en el detalle. */
export const COLUMNAS_SALIDA =
  "id, club_id, titulo, descripcion, fecha, punto_encuentro, plazas, apuntados, abierta, estado, encuentro_lat, encuentro_lon, ruta_km, ruta_nombre, ruta_enlace, tipos_moto, cartel_ruta, comida, precio, repostaje, vuelta, llevar, dificultad, oficial, inscripcion";

/** El nombre que se enseña de un socio: su mote si lo tiene; si no, su nombre. */
export function nombreVisible(p: { nombre?: string | null; mote?: string | null } | null | undefined, porDefecto = "Socio") {
  return p?.mote?.trim() || p?.nombre || porDefecto;
}

/** Lo que devuelve una acción de formulario: un error o un aviso de que ha ido bien. */
export type EstadoAccion = { error?: string; ok?: string };

/** Fila de `ficha_socio()`: lo que le toca ver de un socio a quien lo mira. */
export type FichaSocio = {
  usuario_id: string;
  nombre: string;
  mote: string | null;
  moto: string | null;
  moto_tipo: TipoMoto | null;
  localidad: string | null;
  sobre_mi: string | null;
  foto_ruta: string | null;
  moto_foto_ruta: string | null;
  rol: Rol;
  cargo: string | null;
  alta_en: string;
  telefono: string | null;
  emergencia_nombre: string | null;
  emergencia_telefono: string | null;
  ve_reservado: boolean;
};

export const ORDEN_ROL: Rol[] = ["presidente", "junta", "jefe_ruta", "socio", "aspirante", "simpatizante"];

/** Opciones de una encuesta, como mucho (lo comprueba también la base de datos). */
export const MAXIMO_DE_OPCIONES = 12;

/** Una moto del garaje de alguien (migración 67). La principal es la que se copia al perfil. */
export type Moto = { id: string; usuario_id: string; nombre: string | null; tipo: TipoMoto | null; foto_ruta: string | null; principal: boolean };
export const COLUMNAS_MOTO = "id, usuario_id, nombre, tipo, foto_ruta, principal";
export const MAXIMO_DE_MOTOS = 6;

/** Si un cargo es el mismo papel dicho de otra forma («Presidenta» y «Presidente», «Jefa de ruta» y «Jefe de ruta»):
 *  entonces no se enseñan los dos. Compara sin tildes ni mayúsculas y sin la última vocal de cada palabra. */
export function mismoPapel(a: string, b: string) {
  const raiz = (t: string) =>
    t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim().split(/\s+/).map((p) => p.replace(/[aeo]s?$/, "")).join(" ");
  return raiz(a) === raiz(b);
}

/** Lo que se pide de cada mensaje del chat: autor, voz y, si responde a otro, el citado (`cita`). */
export const COLUMNAS_MENSAJE =
  "id, texto, creado_en, autor_id, audio_ruta, audio_ms, responde_a, perfiles(nombre, mote, foto_ruta), cita:responde_a(id, texto, autor_id, audio_ruta, perfiles(nombre, mote)), reacciones:chat_reacciones(emoji, usuario_id)";

/** Las reacciones del chat (mantener pulsado un mensaje). La misma lista que el `check` de `chat_reacciones`. */
export const REACCIONES = ["👍", "🔥", "😂", "❤️", "🏍️", "👏"] as const;
export type Reaccion = (typeof REACCIONES)[number];
