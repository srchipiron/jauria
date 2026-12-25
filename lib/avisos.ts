// Avisos de lo que no has visto en un club (chat, dudas de salidas, noticias y sus comentarios).
// Lo que hay sin ver lo calcula la base de datos (`public.mis_avisos`); aquí solo se le pone texto y enlace.

import type { TipoClub } from "@/lib/tipos";

export type Aviso = {
  tipo: "general" | "junta" | "salida" | "noticia" | "comentarios" | "salida_nueva" | "cancelada" | "sin_abrir" | "cambiada" | "visita_cancelada" | "visita_cambiada" | "va_sin_cuenta" | "solicitud" | "altas" | "hueco" | "socio" | "sin_punto" | "sede" | "falta" | "normas" | "version" | "buzon" | "buzon_respuesta" | "anio" | "abrir" | "llegar";
  ref: string;
  titulo: string;
  cuantos: number;
  ultimo: string;
};

export type PreferenciasAvisos = {
  chat_general: boolean;
  chat_junta: boolean;
  chat_salidas: boolean;
  noticias: boolean;
  comentarios: boolean;
  /** «Sede abierta»: solo en la app (campana y móvil), nunca por correo. */
  sede: boolean;
  en_el_icono: boolean;
  en_pantalla: boolean;
};

/** Sin fila guardada: todo encendido menos el aviso en la pantalla del móvil (ese hay que pedirlo). */
export const PREFERENCIAS_DE_PARTIDA: PreferenciasAvisos = {
  chat_general: true,
  chat_junta: true,
  chat_salidas: true,
  noticias: true,
  comentarios: true,
  sede: true,
  en_el_icono: true,
  en_pantalla: false,
};

export const COLUMNAS_PREFERENCIAS = "chat_general, chat_junta, chat_salidas, noticias, comentarios, sede, en_el_icono, en_pantalla";

/** Dónde se ve cada aviso. */
export function enlaceDeAviso(slug: string, a: Aviso) {
  switch (a.tipo) {
    case "general":
      return `/c/${slug}/chat`;
    case "junta":
      return `/c/${slug}/chat?canal=junta`;
    case "salida":
      return `/c/${slug}/salidas/${a.ref}#dudas`;
    case "salida_nueva":
    case "cancelada":
    case "sin_abrir":
    case "cambiada":
    case "hueco":
    case "abrir":
    case "llegar":
      return `/c/${slug}/salidas/${a.ref}`;
    case "va_sin_cuenta":
      return `/c/${slug}/salidas/${a.ref}#quien-va`;
    case "visita_cancelada":
    case "visita_cambiada":
      return `/c/${slug}/con-otros-clubes#s-${a.ref}`;
    case "solicitud":
      return `/c/${slug}/junta#solicitudes`;
    case "altas":
      return `/c/${slug}/junta#socios`;
    case "comentarios":
      return `/c/${slug}/noticias/${a.ref}#comentarios`;
    case "socio":
      return `/c/${slug}/inicio`;
    case "sin_punto":
      return `/c/${slug}/salidas/${a.ref}#prepara-la-salida`;
    case "sede":
      return `/c/${slug}/sede`;
    case "falta":
    case "normas":
    case "version":
      return `/c/${slug}/normas`;
    case "buzon":
    case "buzon_respuesta":
      return `/c/${slug}/buzon`;
    case "anio":
      // Llega el 1 de enero y es del año que acaba de terminar.
      return `/c/${slug}/resumen/${new Date(a.ultimo).getUTCFullYear() - 1}`;
    default:
      return `/c/${slug}/noticias/${a.ref}`;
  }
}

/**
 * Título del aviso. Los de los chats los pone la base de datos con palabras de club («Chat del club», «Chat de la
 * junta»); en un grupo de amigos se cambian aquí.
 */
export function tituloDeAviso(a: Aviso, tipo: TipoClub | null | undefined) {
  if (tipo !== "grupo") return a.titulo;
  if (a.tipo === "general") return "Chat del grupo";
  if (a.tipo === "junta") return "Chat de quienes lo llevan";
  return a.titulo;
}

/** Qué ha pasado, en una línea. */
export function textoDeAviso(a: Aviso) {
  const n = a.cuantos;
  switch (a.tipo) {
    case "general":
    case "junta":
      return n === 1 ? "1 mensaje nuevo" : `${n} mensajes nuevos`;
    case "salida":
      return n === 1 ? "1 mensaje nuevo en las dudas" : `${n} mensajes nuevos en las dudas`;
    case "comentarios":
      return n === 1 ? "1 comentario nuevo" : `${n} comentarios nuevos`;
    case "salida_nueva":
      return "Salida nueva: ¿te apuntas?";
    case "cancelada":
      return "Se ha cancelado: ya no se hace";
    case "sin_abrir":
      return "Se canceló sola. ¿La hicisteis? Guárdala";
    case "cambiada":
      return "Ha cambiado: mira el día, la hora y el sitio";
    case "visita_cancelada":
      return "Salida de otro club: se ha cancelado, ya no se hace";
    case "visita_cambiada":
      return "Salida de otro club: ha cambiado, mira el día, la hora y el sitio";
    case "va_sin_cuenta":
      return n === 1 ? "1 persona más va, sin cuenta" : `${n} personas más van, sin cuenta`;
    case "hueco":
      return "¡Ha quedado sitio! Apúntate antes de que vuele";
    case "solicitud":
      return n === 1 ? "1 persona ha pedido entrar" : `${n} personas han pedido entrar`;
    case "altas":
      return n === 1 ? "Ha entrado 1 persona" : `Han entrado ${n} personas`;
    case "socio":
      return "Ya puedes apuntarte a las salidas y verlo todo";
    case "sin_punto":
      return "Pon el punto de encuentro en el mapa para que sepan llegar";
    case "sede":
      return "Ya está abierta: pásate cuando quieras";
    case "falta":
      return "Mira en «Normas» cuántos puntos te quedan";
    case "normas":
      return "Léelas y toca «Las he leído»";
    case "version":
      return n === 1 ? "1 socio ha dado su versión" : `${n} han dado su versión`;
    case "buzon":
      return n === 1 ? "1 mensaje sin contestar" : `${n} mensajes sin contestar`;
    case "buzon_respuesta":
      return "Mira la respuesta en «Buzón»";
    case "abrir":
      return "Al llegar al punto de encuentro, toca «Estoy aquí»: si no, se cancela sola";
    case "llegar":
      return "La ruta está abierta: toca «Estoy aquí» al llegar";
    case "anio":
      return "Ya está el resumen del año: míralo y compártelo";
    default:
      return "Noticia nueva";
  }
}

/** Cuántas cosas hay sin ver de ciertos tipos (para los números del menú). */
export function cuantosDe(avisos: Aviso[], tipos: Aviso["tipo"][]) {
  return avisos.filter((a) => tipos.includes(a.tipo)).reduce((suma, a) => suma + a.cuantos, 0);
}

/** El canal del chat al que corresponde cada aviso (para marcarlo como visto). */
export function canalDeAviso(a: Aviso): "general" | "junta" | "salida" | "noticia" | "gente" | "socio" | "sede" | "normas" | "buzon" | "anio" {
  if (a.tipo === "falta" || a.tipo === "version") return "normas";
  if (a.tipo === "buzon_respuesta") return "buzon";
  if (a.tipo === "comentarios") return "noticia";
  // La gente nueva se da por vista al abrir el panel; el hueco se va al apuntarse o al salir de la lista de espera.
  if (a.tipo === "solicitud" || a.tipo === "altas") return "gente";
  // «Abrir» y «llegar» se van al tocar «Estoy aquí».
  if (a.tipo === "hueco" || a.tipo === "sin_punto" || a.tipo === "abrir" || a.tipo === "llegar") return "salida";
  // Abrir la salida da por vistas sus novedades (nueva o cancelada).
  if (a.tipo === "salida_nueva" || a.tipo === "cancelada" || a.tipo === "sin_abrir" || a.tipo === "cambiada" || a.tipo === "visita_cancelada" || a.tipo === "visita_cambiada" || a.tipo === "va_sin_cuenta") return "salida";
  return a.tipo;
}
