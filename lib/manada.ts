// «Ranking»: rangos e insignias a partir de los números que calcula la base de datos (`public.manada`).
// Sirve igual en el servidor que en la pantalla.

export type Progreso = {
  usuario_id: string;
  nombre: string;
  mote: string | null;
  foto_ruta: string | null;
  moto_tipo: string | null;
  puntos: number;
  rutas: number;
  km: number;
  organizadas: number;
  fotos: number;
  motos_del_dia: number;
  madrugadas: number;
  meses: string[];
  /** Desglose: puntos de los km (con tope de 200 por salida), de organizar y retos del mes cumplidos. */
  km_puntos: number;
  organizar_puntos: number;
  retos: number;
  /** Llegadas puntuales al punto de encuentro y personas que trajo (ya han ido a una salida). */
  puntuales: number;
  traidos: number;
  /** El rango más alto que llegó a tener en el club (solo en `manada_con_rango`, la clasificación de siempre). */
  rango_max?: number;
};

/** Una fila de la Liga de clubes (`liga_clubes`): solo datos del club. */
export type ClubDeLiga = { slug: string; nombre: string; color: string; logo_ruta: string | null; tipo: string; miembros: number; km: number; km_por_miembro: number; provincia?: string | null };

/** Un reto del mes y cómo vas (`n` de `meta`). Lo da `mis_retos`. */
export type Reto = { orden: number; codigo: string; titulo: string; meta: number; n: number };

/** Una línea de «tus últimos puntos». Lo da `mis_puntos`. */
export type Movimiento = { fecha: string; concepto: "salida" | "organizar" | "fotos" | "moto" | "reto" | "puntual" | "traido" | "ajuste" | "tope"; detalle: string; puntos: number };

/** Lo que da cada reto cumplido. */
export const PUNTOS_POR_RETO = 75;
/** Tope de puntos por km en una salida. */
export const TOPE_KM = 200;

export type Rango = { nivel: number; nombre: string; desde: number; lema: string; color: string };

/** Los rangos de la manada, de cachorro a leyenda. `color`: el del brillo de su insignia. */
export const RANGOS: Rango[] = [
  { nivel: 1, nombre: "Cachorro", desde: 0, lema: "Acabas de llegar a la manada", color: "#a8a29e" },
  { nivel: 2, nombre: "Rodador", desde: 300, lema: "Ya se te ve en las salidas", color: "#cd7f32" },
  { nivel: 3, nombre: "Lobo", desde: 800, lema: "Uno más de la manada", color: "#c0c0c0" },
  { nivel: 4, nombre: "Lobo de ruta", desde: 1600, lema: "Las curvas te conocen", color: "#e8b923" },
  { nivel: 5, nombre: "Lobo veterano", desde: 3000, lema: "Tienes más kilómetros que el asfalto", color: "#38bdf8" },
  { nivel: 6, nombre: "Alfa", desde: 5000, lema: "La manada te sigue", color: "#a78bfa" },
  { nivel: 7, nombre: "Leyenda", desde: 8000, lema: "Se habla de ti en las concentraciones", color: "#f43f5e" },
];

/** Pasado Leyenda, una estrella cada tantos puntos: siempre queda algo por delante. */
export const PUNTOS_POR_ESTRELLA = 4000;

/** Lo que vale cada cosa en el ranking. Lo cambia la administración de Jauría (`ajustes_manada`). */
export type PuntosManada = {
  salida: number;
  km_tope: number;
  organizar: number;
  por_asistente: number;
  tope_asistentes: number;
  foto: number;
  fotos_por_salida: number;
  moto_del_dia: number;
  reto: number;
  puntual: number;
  traer: number;
  estrella: number;
  /** Lo más que se gana en un día con salidas sin quien organiza (las que se confirman solas con «Estoy aquí»). */
  tope_dia_libre: number;
};

/** Rangos y puntos. Los de verdad salen de la base de datos (`ajustesManada()`); estos son los de partida. */
export type AjustesManada = { rangos: Rango[]; puntos: PuntosManada };

export const AJUSTES_POR_DEFECTO: AjustesManada = {
  rangos: RANGOS,
  puntos: {
    salida: 100,
    km_tope: TOPE_KM,
    organizar: 150,
    por_asistente: 10,
    tope_asistentes: 100,
    foto: 10,
    fotos_por_salida: 5,
    moto_del_dia: 50,
    reto: PUNTOS_POR_RETO,
    puntual: 25,
    traer: 200,
    estrella: PUNTOS_POR_ESTRELLA,
    tope_dia_libre: 200,
  },
};

/**
 * El rango con sus puntos. `rangoMax` es el más alto que llegó a tener (miembros.rango_max): nadie baja de rango si la
 * administración cambia los puntos, así que se enseña el mayor de los dos.
 */
export function rangoDe(puntos: number, ajustes: AjustesManada = AJUSTES_POR_DEFECTO, rangoMax = 1) {
  const rangos = ajustes.rangos;
  const porEstrella = ajustes.puntos.estrella;
  const porPuntos = [...rangos].reverse().find((r) => puntos >= r.desde) ?? rangos[0]!;
  const conservado = rangos[Math.min(Math.max(rangoMax, 1), rangos.length) - 1]!;
  const actual = conservado.nivel > porPuntos.nivel ? conservado : porPuntos;
  // El siguiente es el que va después del que se enseña (aunque sea uno conservado con menos puntos de los que pide).
  const siguiente = rangos.find((r) => r.nivel > actual.nivel && r.desde > puntos) ?? null;
  const ultimo = rangos[rangos.length - 1]!;
  const estrellas = siguiente ? 0 : Math.max(0, Math.floor((puntos - ultimo.desde) / porEstrella));
  // En Leyenda, la barra va hacia la próxima estrella.
  const desde = siguiente ? actual.desde : ultimo.desde + estrellas * porEstrella;
  const hasta = siguiente ? siguiente.desde : desde + porEstrella;
  const tramo = (puntos - desde) / (hasta - desde);
  return { actual, siguiente, estrellas, faltan: Math.max(0, hasta - puntos), avance: Math.max(0, Math.min(1, tramo)) };
}

/** El nombre del rango con sus estrellas: «Leyenda ★★». */
export function nombreConEstrellas(nombre: string, estrellas: number) {
  return estrellas ? `${nombre} ${"★".repeat(Math.min(estrellas, 5))}${estrellas > 5 ? ` ×${estrellas}` : ""}` : nombre;
}

/** Meses seguidos rodando, contando hasta este mes o el anterior (que el mes en curso aún puede llegar). */
export function racha(meses: string[], hoy = new Date()) {
  const hay = new Set(meses);
  const mes = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit" }).format(d);
  const cursor = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), 15));
  if (!hay.has(mes(cursor))) cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  let n = 0;
  while (hay.has(mes(cursor))) {
    n += 1;
    cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  }
  return n;
}

export type Insignia = {
  clave: string;
  emoji: string;
  nombre: string;
  como: string;
  tiene: boolean;
  /** Cuánto lleva y cuánto hace falta (para la barra de las que faltan). */
  n?: number;
  meta?: number;
};

/** Las insignias: las conseguidas, a color; las que faltan, apagadas y con lo que hay que hacer. */
export function insignias(p: Progreso, hoy = new Date()): Insignia[] {
  const seguidos = racha(p.meses, hoy);
  return [
    { clave: "primera", emoji: "🛣️", nombre: "Primera ruta", como: "Ve a tu primera salida", tiene: p.rutas >= 1, n: p.rutas, meta: 1 },
    { clave: "diez", emoji: "🔟", nombre: "Diez salidas", como: "Ve a 10 salidas", tiene: p.rutas >= 10, n: p.rutas, meta: 10 },
    { clave: "madrugador", emoji: "🌅", nombre: "Madrugador", como: "3 salidas que empiezan antes de las 9", tiene: p.madrugadas >= 3, n: p.madrugadas, meta: 3 },
    { clave: "mil", emoji: "🏁", nombre: "Mil kilómetros", como: "Suma 1.000 km de rutas", tiene: p.km >= 1000, n: p.km, meta: 1000 },
    { clave: "cincomil", emoji: "🌍", nombre: "Cinco mil", como: "Suma 5.000 km de rutas", tiene: p.km >= 5000, n: p.km, meta: 5000 },
    { clave: "fiel", emoji: "🔥", nombre: "Fiel", como: "Sal 3 meses seguidos", tiene: seguidos >= 3, n: seguidos, meta: 3 },
    { clave: "incansable", emoji: "⚡", nombre: "Incansable", como: "Sal 6 meses seguidos", tiene: seguidos >= 6, n: seguidos, meta: 6 },
    { clave: "guia", emoji: "🧭", nombre: "Guía", como: "Organiza 3 salidas que se celebren", tiene: p.organizadas >= 3, n: p.organizadas, meta: 3 },
    { clave: "fotografo", emoji: "📸", nombre: "Fotógrafo", como: "Sube 20 fotos a las galerías (cuentan 5 por salida)", tiene: p.fotos >= 20, n: p.fotos, meta: 20 },
    { clave: "moto", emoji: "🏆", nombre: "Moto del día", como: "Que voten tu moto como la del día", tiene: p.motos_del_dia >= 1, n: p.motos_del_dia, meta: 1 },
  ];
}

/** Si una salida oficial dará puntos a quien vaya (la misma regla que `private.salida_cuenta` en la base de datos):
 *  en un club, toda oficial; en un grupo, la que creó quien organiza o la que tenía su fecha puesta con un día de
 *  antelación. Las libres solo dan puntos si al final se confirman, así que aquí no se prometen. Una que se canceló sola y se
 *  guardó después no los da nunca. */
export function salidaDaPuntos(
  s: { oficial: boolean; fecha: string; con_organizador?: boolean | null; fecha_puesta_en?: string | null; recuperada_en?: string | null },
  tipoClub: string | null | undefined,
) {
  if (!s.oficial || s.recuperada_en) return false;
  if (tipoClub !== "grupo" || s.con_organizador !== false) return true;
  if (!s.fecha_puesta_en) return false;
  return new Date(s.fecha_puesta_en).getTime() <= new Date(s.fecha).getTime() - 24 * 60 * 60 * 1000;
}

/** Lo que da una salida a quien va: 100 por ir y 1 por km, con 200 como mucho por los km. Si la salida no la lleva quien
 *  organiza (`con_organizador` falso), como mucho el tope diario (`tope_dia_libre`), igual que en la base de datos. */
export function puntosDeSalida(km: number | null | undefined, ajustes: AjustesManada = AJUSTES_POR_DEFECTO, sinOrganizador = false) {
  const puntos = ajustes.puntos.salida + Math.min(ajustes.puntos.km_tope, Math.floor(Number(km ?? 0)));
  return sinOrganizador ? Math.min(puntos, ajustes.puntos.tope_dia_libre ?? 200) : puntos;
}

/** El puesto en una lista ya ordenada por puntos: con los mismos puntos, el mismo puesto (como en la clasificación). */
export const puestoEn = (lista: { puntos: number }[], i: number) => lista.findIndex((p) => p.puntos === lista[i]!.puntos) + 1;

/**
 * La temporada que acaba de terminar y aún no está en el palmarés: del 1 al 14 de enero, la del año anterior. En esos
 * días todavía se puede pasar la lista de las salidas de diciembre (`palmares_del_club` la guarda el 15).
 */
export function temporadaPorCerrar(ahora: Date): number | null {
  const [anio, mes, dia] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(ahora).split("-").map(Number) as [number, number, number];
  return mes === 1 && dia < 15 ? anio - 1 : null;
}

/** El de arriba en la clasificación: a quién tienes que adelantar y por cuánto. Si vas primero, quién te sigue. */
export function rival(lista: Progreso[], yo: string) {
  const conPuntos = lista.filter((p) => p.puntos > 0 || p.usuario_id === yo);
  const i = conPuntos.findIndex((p) => p.usuario_id === yo);
  if (i < 0) return null;
  // Con todo el mundo a cero, ir «primero» no significa nada: no se enseña hasta que alguien sume.
  if (conPuntos.every((p) => p.puntos <= 0)) return null;
  const mio = conPuntos[i]!;
  if (i === 0) {
    const segundo = conPuntos[1];
    return { puesto: 1, delante: null, detras: segundo ?? null, distancia: segundo ? mio.puntos - segundo.puntos : 0 };
  }
  const delante = conPuntos[i - 1]!;
  return { puesto: puestoEn(conPuntos, i), delante, detras: null, distancia: delante.puntos - mio.puntos + 1 };
}

/** Los retos del mes cumplidos, para celebrarlos al verlos por primera vez (`CelebrarLogros`; el reto lleva el mes en su
 *  clave: cada mes se puede volver a cumplir). Los logros (insignias) se celebran aparte, con `logrosConseguidos`. */
export function retosParaCelebrar(retos: Reto[], mes: string) {
  return retos
    .filter((r) => r.n >= r.meta)
    .map((r) => ({ id: `reto:${mes}:${r.codigo}`, emoji: "🎯", titulo: "¡Reto cumplido!", texto: r.titulo }));
}
