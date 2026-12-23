// Logros: las insignias del ranking, como los logros de un videojuego (pedido por el dueño el 30/11/2026).
// Se calculan al momento con los números de `public.manada` (o `manada_con_rango`) y `public.logros_del_club`: no se
// guardan, así que no hay forma de «darse» uno a mano. No dan puntos. Sirve igual en el servidor que en la pantalla.
//
// Niveles: bronce, plata, oro y diamante (cuanto más difícil, más alto). Además:
//  - «exclusiva»: solo la tienen unos pocos y ya no se puede conseguir de otra forma (fundador, pionero, campeón…).
//  - «unica»: solo una persona del club la tiene cada vez y cambia de manos (va primero, más km).
// Las «ocultas» salen como «???» con una pista hasta que alguien las consigue.

import { racha, type Progreso } from "@/lib/manada";

export type LogrosExtra = {
  usuario_id: string;
  nocturnas: number;
  ruta_max: number;
  estaciones: number;
  faltas: number;
  primeros: number;
  gran_manada: number;
  vueltas: number;
  motos: number;
  orden_alta: number;
  alta_en: string;
  campeon: number[];
  podios: number[];
  fichajes: number[];
  lider: boolean;
  rey_km: boolean;
};

/** `grupo`: los datos son de un grupo de amigos (algún logro se llama de otra forma). */
export type DatosLogro = Progreso & Partial<LogrosExtra> & { grupo?: boolean };

export type Nivel = "bronce" | "plata" | "oro" | "diamante" | "exclusiva" | "unica";

export const NOMBRE_NIVEL: Record<Nivel, string> = {
  bronce: "Bronce",
  plata: "Plata",
  oro: "Oro",
  diamante: "Diamante",
  exclusiva: "Exclusiva",
  unica: "Única",
};

/** Colores del aro de cada nivel (el de dentro y el brillo). */
export const COLOR_NIVEL: Record<Nivel, { aro: string; brillo: string }> = {
  bronce: { aro: "#b87333", brillo: "#f0b27a" },
  plata: { aro: "#9ca3af", brillo: "#f3f4f6" },
  oro: { aro: "#d4a017", brillo: "#fde68a" },
  diamante: { aro: "#38bdf8", brillo: "#e0f2fe" },
  exclusiva: { aro: "#a855f7", brillo: "#f0abfc" },
  unica: { aro: "#ef4444", brillo: "#fdba74" },
};

export type Familia = { clave: string; nombre: string };

export const FAMILIAS: Familia[] = [
  { clave: "unicas", nombre: "Únicas: solo una persona cada vez" },
  { clave: "exclusivas", nombre: "Exclusivas" },
  { clave: "secretos", nombre: "Secretos de la manada" },
  { clave: "salidas", nombre: "Rodar" },
  { clave: "km", nombre: "Kilómetros" },
  { clave: "constancia", nombre: "Constancia" },
  { clave: "horario", nombre: "Al alba y de noche" },
  { clave: "puntualidad", nombre: "Puntualidad" },
  { clave: "organizar", nombre: "Organizar" },
  { clave: "fotos", nombre: "Fotos" },
  { clave: "moto", nombre: "La moto del día" },
  { clave: "comunidad", nombre: "La manada" },
  { clave: "retos", nombre: "Retos del mes" },
];

export type Logro = {
  clave: string;
  familia: string;
  nombre: string;
  /** Cómo se llama en un grupo, si el nombre suena a cargo de club. */
  enGrupo?: string;
  emoji: string;
  /** Qué hay que hacer, en una frase. */
  como: string;
  nivel: Nivel;
  /** Sale como «???» hasta conseguirla; `pista` es lo único que se enseña. */
  oculta?: boolean;
  pista?: string;
  /** Lo que lleva y lo que hace falta (para la barra). */
  valor: (d: DatosLogro) => number;
  meta: number;
  /** Algo más que decir cuando se tiene («Campeón 2026»). */
  detalle?: (d: DatosLogro) => string | null;
};

const INICIO_COBRO = "2027-05-01";
const anios = (a: number[] | undefined) => (a?.length ? a.join(", ") : null);

export const LOGROS: Logro[] = [
  // Únicas: cambian de manos.
  { clave: "cabeza-de-manada", familia: "unicas", nombre: "Cabeza de la manada", emoji: "🔱", nivel: "unica",
    como: "Ir primero en la liga de esta temporada (sin empate). Si te adelantan, pasa a quien vaya primero.",
    valor: (d) => (d.lider ? 1 : 0), meta: 1 },
  { clave: "rey-del-km", familia: "unicas", nombre: "Rey del kilómetro", emoji: "🛣️", nivel: "unica",
    como: "Llevar más kilómetros que nadie esta temporada (sin empate).",
    valor: (d) => (d.rey_km ? 1 : 0), meta: 1 },

  // Exclusivas: ya no se pueden conseguir de otra forma.
  { clave: "fundador", familia: "exclusivas", nombre: "Fundador", emoji: "🏴", nivel: "exclusiva",
    como: "Estar entre los 10 primeros en entrar.",
    valor: (d) => (d.orden_alta && d.orden_alta <= 10 ? 1 : 0), meta: 1,
    detalle: (d) => (d.orden_alta ? `El n.º ${d.orden_alta} en entrar` : null) },
  { clave: "pionero", familia: "exclusivas", nombre: "Pionero de Jauría", emoji: "🚀", nivel: "exclusiva",
    como: "Haber entrado antes del 1 de mayo de 2027: los primeros de Jauría.",
    valor: (d) => (d.alta_en && d.alta_en < INICIO_COBRO ? 1 : 0), meta: 1 },
  { clave: "campeon", familia: "exclusivas", nombre: "Campeón de temporada", emoji: "👑", nivel: "exclusiva",
    como: "Ganar la liga de una temporada.",
    valor: (d) => d.campeon?.length ?? 0, meta: 1, detalle: (d) => anios(d.campeon) },
  { clave: "podio", familia: "exclusivas", nombre: "En el podio", emoji: "🏅", nivel: "exclusiva",
    como: "Acabar una temporada entre los tres primeros.",
    valor: (d) => d.podios?.length ?? 0, meta: 1, detalle: (d) => anios(d.podios) },
  { clave: "fichaje", familia: "exclusivas", nombre: "Fichaje del año", emoji: "⭐", nivel: "exclusiva",
    como: "Ser quien más puntos hace de los que entraron ese año.",
    valor: (d) => d.fichajes?.length ?? 0, meta: 1, detalle: (d) => anios(d.fichajes) },

  // Secretos de la manada (pedido por el dueño el 2/12/2026: «logros secretos que sean muy muy exclusivos»). Todos
  // ocultos hasta conseguirlos y al alcance de muy pocos: años de rodar, o haber estado en el momento justo.
  { clave: "la-llave", familia: "secretos", nombre: "La llave", emoji: "🗝️", nivel: "exclusiva", oculta: true,
    pista: "Alguien tuvo que abrir la puerta.",
    como: "Ser la primera persona en entrar en el club o grupo.", valor: (d) => (d.orden_alta === 1 ? 1 : 0), meta: 1 },
  { clave: "tres-coronas", familia: "secretos", nombre: "Tres coronas", emoji: "🏰", nivel: "exclusiva", oculta: true,
    pista: "Una corona es suerte. Tres ya es otra cosa.",
    como: "Ganar la liga de tres temporadas.", valor: (d) => d.campeon?.length ?? 0, meta: 3, detalle: (d) => anios(d.campeon) },
  { clave: "rey-de-reyes", familia: "secretos", nombre: "Rey de reyes", emoji: "💎", nivel: "unica", oculta: true,
    pista: "Mandar en los puntos y en la carretera a la vez.",
    como: "Ir primero en la liga y llevar más kilómetros que nadie, los dos a la vez y sin empate.",
    valor: (d) => (d.lider && d.rey_km ? 1 : 0), meta: 1 },
  { clave: "fundador-campeon", familia: "secretos", nombre: "De los de antes", emoji: "🏴‍☠️", nivel: "exclusiva", oculta: true,
    pista: "Estuviste al principio… y llegaste a lo más alto.",
    como: "Ser de los 10 primeros en entrar y ganar una temporada.",
    valor: (d) => (d.orden_alta && d.orden_alta <= 10 && (d.campeon?.length ?? 0) > 0 ? 1 : 0), meta: 1 },
  { clave: "palabra-de-hierro", familia: "secretos", nombre: "Palabra de hierro", emoji: "🛡️", nivel: "diamante", oculta: true,
    pista: "Cincuenta veces dijiste que ibas. Cincuenta veces fuiste.",
    como: "Ir a 50 salidas sin fallar nunca a una a la que te apuntaste.", valor: (d) => ((d.faltas ?? 0) > 0 ? 0 : d.rutas), meta: 50 },
  { clave: "amanecer-eterno", familia: "secretos", nombre: "Amanecer eterno", emoji: "🌄", nivel: "diamante", oculta: true,
    pista: "Has visto salir el sol desde el manillar más veces que desde la ventana.",
    como: "Ir a 40 salidas que empiezan antes de las 9.", valor: (d) => d.madrugadas, meta: 40 },
  { clave: "reloj-atomico", familia: "secretos", nombre: "Reloj atómico", emoji: "⏱️", nivel: "diamante", oculta: true,
    pista: "Ni un minuto tarde. Cincuenta veces.",
    como: "Llegar antes de la hora al punto de encuentro 50 veces.", valor: (d) => d.puntuales, meta: 50 },
  { clave: "ruta-de-leyenda", familia: "secretos", nombre: "Ruta de leyenda", emoji: "🪐", nivel: "diamante", oculta: true,
    pista: "De sol a sol, y un poco más.",
    como: "Ir a una ruta oficial de 500 km o más.", valor: (d) => d.ruta_max ?? 0, meta: 500 },
  { clave: "alma-del-club", familia: "secretos", nombre: "El alma de la manada", emoji: "🔥", nivel: "diamante", oculta: true,
    pista: "Sin ti, esto no existiría.",
    como: "Organizar 30 salidas y traer a 5 personas que acaben rodando.",
    valor: (d) => Math.min(Math.floor(d.organizadas / 6), d.traidos), meta: 5 },

  // Rodar.
  { clave: "primera-ruta", familia: "salidas", nombre: "Primera ruta", emoji: "🛣️", nivel: "bronce", como: "Ir a tu primera salida.", valor: (d) => d.rutas, meta: 1 },
  { clave: "diez-salidas", familia: "salidas", nombre: "Diez salidas", emoji: "🔟", nivel: "plata", como: "Ir a 10 salidas.", valor: (d) => d.rutas, meta: 10 },
  { clave: "veterano", familia: "salidas", nombre: "Veterano", emoji: "🎖️", nivel: "oro", como: "Ir a 25 salidas.", valor: (d) => d.rutas, meta: 25 },
  { clave: "centurion", familia: "salidas", nombre: "Centurión", emoji: "🏛️", nivel: "diamante", como: "Ir a 100 salidas.", valor: (d) => d.rutas, meta: 100 },
  { clave: "gran-manada", familia: "salidas", nombre: "Gran manada", emoji: "👥", nivel: "plata", como: "Ir a una salida con 10 o más.", valor: (d) => d.gran_manada ?? 0, meta: 1 },

  // Kilómetros (de salidas oficiales).
  { clave: "km-500", familia: "km", nombre: "Calentando motores", emoji: "🛞", nivel: "bronce", como: "Sumar 500 km de rutas.", valor: (d) => d.km, meta: 500 },
  { clave: "mil-km", familia: "km", nombre: "Mil kilómetros", emoji: "🏁", nivel: "plata", como: "Sumar 1.000 km de rutas.", valor: (d) => d.km, meta: 1000 },
  { clave: "cinco-mil", familia: "km", nombre: "Cinco mil", emoji: "🌍", nivel: "oro", como: "Sumar 5.000 km de rutas.", valor: (d) => d.km, meta: 5000 },
  { clave: "vuelta-al-mundo", familia: "km", nombre: "Vuelta al mundo", emoji: "🌐", nivel: "diamante", como: "Sumar 40.075 km de rutas: una vuelta a la Tierra.", valor: (d) => d.km, meta: 40075 },
  { clave: "ruta-epica", familia: "km", nombre: "Ruta épica", emoji: "🗺️", nivel: "oro", como: "Ir a una ruta oficial de 300 km o más.", valor: (d) => d.ruta_max ?? 0, meta: 300 },

  // Constancia.
  { clave: "fiel", familia: "constancia", nombre: "Fiel", emoji: "🔥", nivel: "bronce", como: "Salir 3 meses seguidos.", valor: (d) => racha(d.meses), meta: 3 },
  { clave: "incansable", familia: "constancia", nombre: "Incansable", emoji: "⚡", nivel: "plata", como: "Salir 6 meses seguidos.", valor: (d) => racha(d.meses), meta: 6 },
  { clave: "todo-el-ano", familia: "constancia", nombre: "Todo el año", emoji: "📅", nivel: "oro", como: "Salir 12 meses seguidos.", valor: (d) => racha(d.meses), meta: 12 },
  { clave: "cuatro-estaciones", familia: "constancia", nombre: "Cuatro estaciones", emoji: "🍂", nivel: "oro", oculta: true,
    pista: "Con frío, con flores, con calor y con hojas por el suelo.",
    como: "Salir en invierno, primavera, verano y otoño del mismo año.", valor: (d) => d.estaciones ?? 0, meta: 4 },
  { clave: "palabra-de-motero", familia: "constancia", nombre: "Palabra de motero", emoji: "🤝", nivel: "oro", oculta: true,
    pista: "Cumple siempre lo que dices.",
    como: "Ir a 10 salidas sin fallar nunca a una a la que te apuntaste.", valor: (d) => ((d.faltas ?? 0) > 0 ? 0 : d.rutas), meta: 10 },

  // Al alba y de noche.
  { clave: "madrugador", familia: "horario", nombre: "Madrugador", emoji: "🌅", nivel: "bronce", como: "Ir a 3 salidas que empiezan antes de las 9.", valor: (d) => d.madrugadas, meta: 3 },
  { clave: "gallo", familia: "horario", nombre: "Gallo de la manada", emoji: "🐓", nivel: "plata", como: "Ir a 10 salidas que empiezan antes de las 9.", valor: (d) => d.madrugadas, meta: 10 },
  { clave: "lobo-nocturno", familia: "horario", nombre: "Lobo nocturno", emoji: "🌙", nivel: "plata", oculta: true,
    pista: "Hay rutas que empiezan cuando se va el sol.", como: "Ir a una salida que empieza a las 20:00 o más tarde.", valor: (d) => d.nocturnas ?? 0, meta: 1 },
  { clave: "buho", familia: "horario", nombre: "Búho", emoji: "🦉", nivel: "oro", como: "Ir a 5 salidas que empiezan a las 20:00 o más tarde.", valor: (d) => d.nocturnas ?? 0, meta: 5 },

  // Puntualidad.
  { clave: "puntual", familia: "puntualidad", nombre: "Puntual", emoji: "⏱️", nivel: "bronce", como: "Marcar «Estoy aquí» antes de la hora en 5 salidas.", valor: (d) => d.puntuales, meta: 5 },
  { clave: "reloj-suizo", familia: "puntualidad", nombre: "Reloj suizo", emoji: "⌚", nivel: "oro", como: "Marcar «Estoy aquí» antes de la hora en 20 salidas.", valor: (d) => d.puntuales, meta: 20 },
  { clave: "siempre-el-primero", familia: "puntualidad", nombre: "Siempre el primero", emoji: "🥇", nivel: "oro", como: "Ser el primero en llegar al punto de encuentro en 5 salidas.", valor: (d) => d.primeros ?? 0, meta: 5 },

  // Organizar.
  { clave: "guia", familia: "organizar", nombre: "Guía", emoji: "🧭", nivel: "plata", como: "Organizar 3 salidas que se celebren.", valor: (d) => d.organizadas, meta: 3 },
  { clave: "jefe-de-ruta", familia: "organizar", nombre: "Jefe de ruta", enGrupo: "Abre camino", emoji: "🚩", nivel: "oro", como: "Organizar 10 salidas que se celebren.", valor: (d) => d.organizadas, meta: 10 },
  { clave: "capitan", familia: "organizar", nombre: "Capitán", emoji: "⚓", nivel: "diamante", como: "Organizar 25 salidas que se celebren.", valor: (d) => d.organizadas, meta: 25 },

  // Fotos (cuentan 5 por salida).
  { clave: "fotografo", familia: "fotos", nombre: "Fotógrafo", emoji: "📸", nivel: "plata", como: "Subir 20 fotos a las galerías (cuentan 5 por salida).", valor: (d) => d.fotos, meta: 20 },
  { clave: "reportero", familia: "fotos", nombre: "Reportero", emoji: "🎞️", nivel: "oro", como: "Subir 50 fotos a las galerías (cuentan 5 por salida).", valor: (d) => d.fotos, meta: 50 },
  { clave: "ojo-de-halcon", familia: "fotos", nombre: "Ojo de halcón", emoji: "🦅", nivel: "diamante", como: "Subir 100 fotos a las galerías (cuentan 5 por salida).", valor: (d) => d.fotos, meta: 100 },

  // La moto del día.
  { clave: "moto-del-dia", familia: "moto", nombre: "Moto del día", emoji: "🏆", nivel: "plata", como: "Que voten tu moto como la del día.", valor: (d) => d.motos_del_dia, meta: 1 },
  { clave: "moto-de-exposicion", familia: "moto", nombre: "Moto de exposición", emoji: "✨", nivel: "oro", como: "Ser la moto del día 3 veces.", valor: (d) => d.motos_del_dia, meta: 3 },
  { clave: "icono", familia: "moto", nombre: "Icono", emoji: "💎", nivel: "diamante", como: "Ser la moto del día 10 veces.", valor: (d) => d.motos_del_dia, meta: 10 },

  // La manada.
  { clave: "padrino", familia: "comunidad", nombre: "Padrino", emoji: "🫂", nivel: "bronce", como: "Traer a alguien que va a su primera salida.", valor: (d) => d.traidos, meta: 1 },
  { clave: "reclutador", familia: "comunidad", nombre: "Reclutador", emoji: "📣", nivel: "oro", como: "Traer a 3 personas que acaban saliendo en ruta.", valor: (d) => d.traidos, meta: 3 },
  { clave: "lider-de-manada", familia: "comunidad", nombre: "Líder de manada", emoji: "🐺", nivel: "diamante", como: "Traer a 5 personas que acaban saliendo en ruta.", valor: (d) => d.traidos, meta: 5 },
  { clave: "vuelta-segura", familia: "comunidad", nombre: "Vuelta segura", emoji: "🏠", nivel: "plata", como: "Avisar «Ya estoy en casa» en 10 salidas.", valor: (d) => d.vueltas ?? 0, meta: 10 },
  { clave: "coleccionista", familia: "comunidad", nombre: "Coleccionista", emoji: "🏍️", nivel: "plata", como: "Tener 3 motos en tu garaje.", valor: (d) => d.motos ?? 0, meta: 3 },

  // Retos del mes.
  { clave: "retador", familia: "retos", nombre: "Retador", emoji: "🎯", nivel: "plata", como: "Cumplir 3 retos del mes.", valor: (d) => d.retos, meta: 3 },
  { clave: "cazarretos", familia: "retos", nombre: "Cazarretos", emoji: "🏹", nivel: "oro", como: "Cumplir 10 retos del mes.", valor: (d) => d.retos, meta: 10 },
];

export const CLAVES_LOGROS = new Set(LOGROS.map((l) => l.clave));

export type EstadoLogro = Logro & { tiene: boolean; n: number; texto: string | null };

/** Los logros de una persona: cuáles tiene y cuánto lleva de los demás. */
export function logrosDe(d: DatosLogro): EstadoLogro[] {
  return LOGROS.map((l) => {
    const n = Math.max(0, l.valor(d));
    const tiene = n >= l.meta;
    return { ...l, nombre: (d.grupo && l.enGrupo) || l.nombre, tiene, n, texto: tiene && l.detalle ? l.detalle(d) : null };
  });
}

/** Junta la manada de siempre con los números extra de los logros (por persona). */
export function juntarDatos(manada: Progreso[], extra: LogrosExtra[]): DatosLogro[] {
  const porId = new Map(extra.map((e) => [e.usuario_id, e]));
  return manada.map((p) => ({ ...p, ...(porId.get(p.usuario_id) ?? {}) }));
}

/** Rareza de cada logro en el club: qué parte de la manada lo tiene. */
export function rarezas(todos: DatosLogro[]): Map<string, { cuantos: number; de: number }> {
  const mapa = new Map<string, { cuantos: number; de: number }>();
  for (const l of LOGROS) mapa.set(l.clave, { cuantos: 0, de: todos.length });
  for (const d of todos) for (const e of logrosDe(d)) if (e.tiene) mapa.get(e.clave)!.cuantos += 1;
  return mapa;
}

/** «Rara · la tiene el 8 %»: cómo de difícil es, según cuántos del club la tienen. */
export function textoRareza(l: Logro, r: { cuantos: number; de: number } | undefined) {
  if (l.nivel === "unica") return "Única";
  if (!r || !r.de) return null;
  const pct = Math.round((r.cuantos / r.de) * 100);
  // Las exclusivas no son «comunes» aunque las tenga medio club (son de los que estaban): solo se dice cuántos.
  // Si la tiene todo el club (pasa en un club nuevo con «Fundador» o «Pionero») el porcentaje no dice nada.
  if (l.nivel === "exclusiva") return r.cuantos === 0 ? "Nadie la tiene aún" : pct >= 100 ? null : `La tiene el ${pct} %`;
  const nombre = r.cuantos === 0 ? "Nadie la tiene aún" : pct >= 50 ? "Común" : pct >= 20 ? "Poco común" : pct >= 7 ? "Rara" : "Épica";
  return r.cuantos === 0 ? nombre : `${nombre} · la tiene el ${pct} %`;
}

/** «En Jauría: la tiene el 3 %»: lo mismo, pero con todos los clubes. Las únicas son de cada club: no se dice. */
export function textoRarezaJauria(l: Logro, r: { cuantos: number; de: number } | undefined) {
  if (l.nivel === "unica" || !r || !r.de) return null;
  if (r.cuantos === 0) return "En Jauría: nadie la tiene aún";
  const pct = (r.cuantos / r.de) * 100;
  return `En Jauría: la tiene ${pct < 1 ? "menos del 1 %" : `el ${Math.round(pct)} %`}`;
}

/** Orden para enseñar: primero lo más difícil de conseguir. */
const PESO: Record<Nivel, number> = { unica: 6, exclusiva: 5, diamante: 4, oro: 3, plata: 2, bronce: 1 };
export function masValiosos(lista: EstadoLogro[], rz?: Map<string, { cuantos: number; de: number }>) {
  return lista
    .filter((l) => l.tiene)
    .sort((a, b) => PESO[b.nivel] - PESO[a.nivel] || (rz ? (rz.get(a.clave)?.cuantos ?? 0) - (rz.get(b.clave)?.cuantos ?? 0) : 0));
}

/** La vitrina del perfil: primero los que eligió (si los tiene) y los huecos que queden, con los más valiosos. */
export function vitrina(lista: EstadoLogro[], elegidos: string[] | null | undefined, rz?: Map<string, { cuantos: number; de: number }>) {
  const tiene = new Map(lista.filter((l) => l.tiene).map((l) => [l.clave, l]));
  const suyos = (elegidos ?? []).map((c) => tiene.get(c)).filter((l): l is EstadoLogro => !!l).slice(0, 3);
  const resto = masValiosos(lista, rz).filter((l) => !suyos.some((s) => s.clave === l.clave));
  return [...suyos, ...resto].slice(0, 3);
}

/** Para celebrar los nuevos (`CelebrarLogros`): uno por logro conseguido. */
export function logrosConseguidos(d: DatosLogro) {
  return logrosDe(d)
    .filter((l) => l.tiene)
    .map((l) => ({ id: `logro:${l.clave}`, emoji: l.emoji, titulo: l.nivel === "unica" || l.nivel === "exclusiva" ? "¡Logro especial!" : "¡Logro nuevo!", texto: l.nombre }));
}
