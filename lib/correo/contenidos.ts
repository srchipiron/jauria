// Qué dice cada correo de Jauría. Funciones puras (sin base de datos): las usan los envíos de verdad
// (lib/correo/avisos.ts) y la galería de la administración (/admin/correos), que así enseña exactamente lo que se manda.

import { enlacesParaLlegar } from "@/lib/gpx";
import { nombresDeRol, palabras, type Rol, type TipoClub } from "@/lib/tipos";
import type { Correo, FilaFicha } from "./diseno";

export type ClubEnCorreo = {
  nombre: string;
  slug: string;
  color: string | null;
  logo: string | null;
  tipo: TipoClub;
  /** Dirección de la foto de portada del club (para la cabecera de la bienvenida y la invitación). */
  portada?: string | null;
  /** Instagram, Facebook y web del club, para el pie. */
  redes?: { texto: string; url: string }[];
};
export type SalidaEnCorreo = {
  id: string;
  titulo: string;
  fecha: string;
  punto_encuentro: string;
  encuentro_lat: number | null;
  encuentro_lon: number | null;
  ruta_km: number | null;
  plazas: number | null;
  apuntados: number;
  /** Dirección del cartel de la salida (si tiene). */
  cartel?: string | null;
  /** Quién va (nombres visibles) y cuántos son. */
  gente?: { nombres: string[]; total: number };
};
export type Contenido = { asunto: string; correo: Correo };

const hora = (iso: string) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const diaLargo = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));

const marca = (club: ClubEnCorreo) => ({ nombre: club.nombre, color: club.color, logo: club.logo });

/** Lo que va con todos los correos de un club: su portada arriba y sus redes al pie. */
const delClub = (club: ClubEnCorreo) => ({ club: marca(club), portada: club.portada ?? null, redes: club.redes });

/** `deFuera`: sin cuántos van; ahí no se cuentan los inscritos y salía «Todavía nadie» a quien va. */
function fichaDeSalida(s: SalidaEnCorreo, deFuera = false): FilaFicha[] {
  return [
    { icono: "🕘", titulo: "Cuándo", valor: `${diaLargo(s.fecha)}, a las ${hora(s.fecha)} h` },
    { icono: "📍", titulo: "Punto de encuentro", valor: s.punto_encuentro },
    ...(s.ruta_km ? [{ icono: "🛣️", titulo: "Ruta", valor: `${Number(s.ruta_km).toLocaleString("es-ES")} km` }] : []),
    ...(deFuera ? [] : [s.apuntados === 0
      ? { icono: "👥", titulo: s.plazas ? `${s.plazas} plazas` : "Van", valor: "Todavía nadie: ¡sé el primero!" }
      : s.plazas
        ? { icono: "👥", titulo: "Plazas", valor: `${s.apuntados} de ${s.plazas} apuntados` }
        : { icono: "👥", titulo: "Van", valor: s.apuntados === 1 ? "1 apuntado" : `${s.apuntados} apuntados` }]),
  ];
}

/** Debajo del botón de una salida: cómo llegar (si tiene punto en el mapa) y añadirla al calendario del móvil. */
const enlacesDeSalida = (sitio: string, club: ClubEnCorreo, s: SalidaEnCorreo) => [
  ...(s.encuentro_lat !== null && s.encuentro_lon !== null
    ? [{ texto: "Cómo llegar", url: enlacesParaLlegar([s.encuentro_lat, s.encuentro_lon]).google }]
    : []),
  { texto: "Añadir a mi calendario", url: `${sitio}/c/${club.slug}/salidas/${s.id}/salida.ics` },
];

export function invitacion(p: { sitio: string; club: ClubEnCorreo; nombre: string; rol: Rol; quienInvita: string | null; enlace: string; caduca: string }): Contenido {
  const pal = palabras(p.club.tipo);
  return {
    asunto: `${p.quienInvita ?? p.club.nombre} te invita a ${p.club.nombre} en Jauría`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      etiqueta: "Invitación",
      previo: `Te esperan en ${p.club.nombre}: crea tu cuenta en un minuto y entra.`,
      titulo: `¡Te esperan en el ${pal.club}!`,
      parrafos: [
        `Hola, **${p.nombre}**. ${p.quienInvita ? `**${p.quienInvita}** te` : "Te"} invita a entrar en **${p.club.nombre}** como ${nombresDeRol(p.club.tipo)[p.rol].toLowerCase()}.`,
        `En Jauría está todo lo del ${pal.club} en un solo sitio: las salidas con su ruta y «me apunto», el chat, la llamada para hablar en ruta, las fotos y el ranking.`,
      ],
      boton: { texto: "Crear mi cuenta y entrar", url: p.enlace },
      nota: `El enlace es solo para ti y vale hasta el **${diaLargo(p.caduca)}**. Si ya tienes cuenta en Jauría, entra con ella al abrirlo.`,
      motivo: `Te escribimos porque ${p.club.nombre} te ha invitado con este email.`,
    },
  };
}

export function bienvenida(p: { sitio: string; club: ClubEnCorreo; nombre: string; baja?: string }): Contenido {
  const pal = palabras(p.club.tipo);
  return {
    asunto: `Te damos la bienvenida a ${p.club.nombre} 🏍️`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      etiqueta: "Bienvenida",
      previo: `Ya eres de ${p.club.nombre}. Tres cosas para empezar con buen pie.`,
      titulo: `Ya eres de la jauría, ${p.nombre}`,
      parrafos: [`Te damos la bienvenida a **${p.club.nombre}**. Para empezar con buen pie:`],
      ficha: [
        { icono: "📸", titulo: "Pon tu foto y la de tu moto", valor: `Así en el ${pal.club} te ponen cara.` },
        { icono: "🗓️", titulo: "Apúntate a la próxima salida", valor: "Con su ruta, punto de encuentro y quién va." },
        { icono: "📲", titulo: "Instálala en el móvil", valor: "Como una app más, con avisos de lo nuevo." },
      ],
      boton: { texto: `Entrar en el ${pal.club}`, url: `${p.sitio}/c/${p.club.slug}/inicio` },
      enlace: { texto: "Cómo instalarla en el móvil", url: `${p.sitio}/instalar` },
      motivo: `Te escribimos porque acabas de entrar en ${p.club.nombre} en Jauría.`,
      baja: p.baja,
    },
  };
}

/** Era simpatizante o aspirante y ya es de pleno derecho (sin decir «socio»: vale para grupos y no da por hecho el género). */
export function pasaASocio(p: { sitio: string; club: ClubEnCorreo; nombre: string; baja?: string }): Contenido {
  const pal = palabras(p.club.tipo);
  return {
    asunto: `Ya eres de pleno derecho en ${p.club.nombre} 🏍️`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      etiqueta: "Ya eres de los nuestros",
      previo: `Desde hoy puedes apuntarte a las salidas y verlo todo en ${p.club.nombre}.`,
      titulo: `Ya es oficial, ${p.nombre}`,
      parrafos: [`En **${p.club.nombre}** te han dado el paso: desde hoy eres de pleno derecho en el ${pal.club}.`],
      ficha: [
        { icono: "🗓️", titulo: "Apúntate a las salidas", valor: "Desde la app, con su ruta, punto de encuentro y quién va." },
        { icono: "💬", titulo: "Todo a la vista", valor: `El chat, las noticias y la gente del ${pal.club}.` },
      ],
      boton: { texto: `Entrar en el ${pal.club}`, url: `${p.sitio}/c/${p.club.slug}/inicio` },
      motivo: `Te escribimos porque en ${p.club.nombre} te han cambiado el papel en Jauría.`,
      baja: p.baja,
    },
  };
}

/** A quien creó el club o grupo desde «Crea tu club»: la administración lo ha revisado y ya es público. */
export function clubRevisado(p: { sitio: string; club: ClubEnCorreo; nombre: string; baja?: string }): Contenido {
  const pal = palabras(p.club.tipo);
  return {
    asunto: `${p.club.nombre} ya está revisado ✅`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      etiqueta: "Revisado",
      previo: `Todo bien: ${p.club.nombre} ya sale en Jauría y su web está abierta.`,
      titulo: `Todo en orden, ${p.nombre}`,
      parrafos: [`Hemos revisado **${p.club.nombre}** y está todo bien. Desde ahora sale en Jauría y cualquiera puede ver su web.`],
      ficha: [
        { icono: "🌐", titulo: "Vuestra web", valor: `${p.sitio.replace(/^https?:\/\//, "")}/c/${p.club.slug}` },
        { icono: "📲", titulo: "Mete a tu gente", valor: `Un solo enlace en el grupo de WhatsApp y cada uno se crea su cuenta.` },
      ],
      boton: { texto: `Entrar en el ${pal.club}`, url: `${p.sitio}/c/${p.club.slug}/inicio` },
      motivo: `Te escribimos porque creaste ${p.club.nombre} en Jauría.`,
      baja: p.baja,
    },
  };
}

/**
 * A quien creó un club o grupo que no arranca (a los 3 y a los 10 días, solo si no ha vuelto a entrar): qué le falta y
 * un botón al siguiente paso. `gente`: personas dentro (con quien lo creó); `salidas`: las creadas.
 */
export function arranqueDelClub(p: { sitio: string; club: ClubEnCorreo; nombre: string; vez: 1 | 2; gente: number; salidas: number; baja?: string }): Contenido {
  const sola = p.gente <= 1;
  const faltaGente = p.gente < 4;
  const estado = sola
    ? `De momento en **${p.club.nombre}** solo estás tú. Jauría se nota cuando entra la gente con la que ya sales.`
    : faltaGente
      ? `En **${p.club.nombre}** ya sois ${p.gente}. Cuantos más entréis, más útil es: quién viene, el punto, la ruta y el chat, en un sitio.`
      : `En **${p.club.nombre}** ya sois ${p.gente}: falta la primera salida para que todo eso se use.`;
  const paso = faltaGente && p.salidas === 0
    ? {
        parrafo: "Lo más rápido: pon qué día salís y dónde quedáis. Con eso te damos hecho el mensaje para vuestro grupo de WhatsApp, y cada uno entra y se apunta desde él, sin instalar nada de las tiendas.",
        boton: { texto: "Quedar con mi gente", url: `${p.sitio}/c/${p.club.slug}/inicio` },
      }
    : faltaGente
    ? {
        parrafo: "Lo más rápido: manda a vuestro grupo de WhatsApp el mensaje que ya te damos escrito. Cada uno se crea su cuenta en un minuto, sin instalar nada de las tiendas.",
        boton: { texto: "Preparar el mensaje", url: `${p.sitio}/c/${p.club.slug}/junta/invitar?como=grupo` },
      }
    : {
        parrafo: "Crea la próxima salida que tengáis pensada: el día, el punto en el mapa y, si quieres, la ruta (se dibuja con el dedo, sin GPX). A los demás les llega el aviso.",
        boton: { texto: "Crear la primera salida", url: `${p.sitio}/c/${p.club.slug}/salidas/nueva` },
      };
  const ficha = [
    { icono: faltaGente ? "⬜" : "✅", titulo: "Tu gente dentro", valor: sola ? "Solo tú, por ahora" : `${p.gente} personas` },
    { icono: p.salidas ? "✅" : "⬜", titulo: "Primera salida", valor: p.salidas ? "Hecha" : "Sin crear todavía" },
  ];
  return {
    asunto: p.vez === 1 ? `${p.club.nombre}: el siguiente paso` : `¿Arrancamos ${p.club.nombre}?`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      etiqueta: "Puesta en marcha",
      previo: faltaGente && p.salidas === 0 ? "El día y el sitio, y el mensaje para el WhatsApp sale hecho." : faltaGente ? "Un enlace en el grupo de WhatsApp y tu gente entra sola." : "Solo falta la primera salida.",
      titulo: p.vez === 1 ? `Hola, ${p.nombre}` : `${p.nombre}, ¿lo intentamos?`,
      parrafos: [
        estado,
        paso.parrafo,
        ...(p.vez === 2 ? [`Si algo no te convence o no sabes por dónde seguir, contesta a este correo y te echamos una mano. Y si al final no lo vais a usar, no pasa nada: no te volvemos a escribir por esto.`] : []),
      ],
      ficha,
      boton: paso.boton,
      motivo: `Te escribimos porque llevas ${p.club.nombre} en Jauría, que se creó hace poco. Para esto, como mucho dos veces.`,
      baja: p.baja,
    },
  };
}

/** A quien puede crear salidas en un club o grupo que ya ha rodado pero lleva días sin ninguna por delante. */
export function sinSalidaALaVista(p: { sitio: string; club: ClubEnCorreo; nombre: string; ultima: string; dias: number; baja?: string }): Contenido {
  return {
    asunto: `${p.club.nombre}: ¿cuándo es la próxima?`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      etiqueta: "Próxima salida",
      previo: "No hay ninguna salida a la vista. Se crea en un minuto.",
      titulo: `Hola, ${p.nombre}`,
      parrafos: [
        `La última salida de **${p.club.nombre}** fue «${p.ultima}», hace ${p.dias} días, y ahora mismo no hay ninguna a la vista.`,
        "Si tenéis algo pensado para estos días, crea la salida: el día, el punto en el mapa y, si quieres, la ruta (se dibuja con el dedo, sin GPX). A los demás les llega el aviso y cada uno se apunta con un toque.",
        "Si la marcas como abierta, sale también en «Rutas abiertas» de Jauría y se pueden apuntar moteros de otros clubes y grupos.",
      ],
      boton: { texto: "Crear la próxima salida", url: `${p.sitio}/c/${p.club.slug}/salidas/nueva` },
      motivo: `Te escribimos porque puedes crear salidas en ${p.club.nombre} y no hay ninguna por delante. Como mucho una vez al mes.`,
      baja: p.baja,
    },
  };
}

/** A quien lleva una salida que hay que abrir: falta poco y sigue sin el punto de encuentro en el mapa. */
/** Lo que tiene que saber quien lleva una salida que hay que abrir. `van`: cuántos van, contando a esa persona. */
function laAbresTu(van: number | null) {
  return `**La abres tú:** al llegar al punto de encuentro, pulsa «Estoy aquí» en la salida. Si no lo haces, o si no llegáis al menos dos, se cancela sola una hora después.${van !== null && van < 2 ? " De momento solo vas tú: avisa a alguien más." : ""}`;
}

export function salidaSinPunto(p: { sitio: string; club: ClubEnCorreo; salida: SalidaEnCorreo; nombre: string; van?: number; baja?: string }): Contenido {
  const s = p.salida;
  return {
    asunto: `Falta el punto en el mapa: ${s.titulo}`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      etiqueta: "Falta un paso",
      previo: "Con el punto de encuentro en el mapa, los demás saben llegar.",
      titulo: "Pon el punto de encuentro en el mapa",
      fecha: s.fecha,
      parrafos: [
        `Hola, ${p.nombre}. **${s.titulo}** es ${diaLargo(s.fecha)} a las ${hora(s.fecha)} y aún no tiene el punto de encuentro en el mapa.`,
        "Con él los demás saben llegar. Ponerlo es un minuto: abre la salida y toca el mapa en «Prepara la salida». Si no te da tiempo, al llegar pulsa «Estoy aquí» y ese sitio quedará como punto de encuentro.",
        laAbresTu(p.van ?? null),
      ],
      boton: { texto: "Poner el punto", url: `${p.sitio}/c/${p.club.slug}/salidas/${s.id}#prepara-la-salida` },
      motivo: `Te escribimos porque llevas esta salida de ${p.club.nombre}.`,
      baja: p.baja,
    },
  };
}

export function salidaNueva(p: { sitio: string; club: ClubEnCorreo; salida: SalidaEnCorreo; nombre: string; baja?: string }): Contenido {
  const pal = palabras(p.club.tipo);
  const s = p.salida;
  return {
    asunto: `Nueva salida: ${s.titulo}`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      portada: s.cartel ?? p.club.portada ?? null,
      etiqueta: "Nueva salida",
      previo: `${diaLargo(s.fecha)} · ${s.punto_encuentro}. ¿Te apuntas?`,
      titulo: s.titulo,
      fecha: s.fecha,
      parrafos: [`Hola, ${p.nombre}. Hay salida nueva en el ${pal.club}. ¿Te vienes?`],
      ficha: fichaDeSalida(s),
      gente: s.gente,
      boton: { texto: "Ver la salida y apuntarme", url: `${p.sitio}/c/${p.club.slug}/salidas/${s.id}` },
      enlaces: enlacesDeSalida(p.sitio, p.club, s),
      motivo: `Te escribimos porque eres de ${p.club.nombre} y tienes encendidos los correos de salidas nuevas.`,
      baja: p.baja,
    },
  };
}

export function salidaCancelada(p: { sitio: string; club: ClubEnCorreo; salida: SalidaEnCorreo; nombre: string; baja?: string; deFuera?: boolean }): Contenido {
  const s = p.salida;
  return {
    asunto: `Cancelada: ${s.titulo}`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      club: { ...marca(p.club), color: "#dc2626" },
      portada: null,
      etiqueta: "Salida cancelada",
      previo: `La salida del ${diaLargo(s.fecha)} no se hace.`,
      titulo: `Se cancela: ${s.titulo}`,
      fecha: s.fecha,
      parrafos: [p.deFuera
        ? `Hola, ${p.nombre}. La salida a la que ibas a ir **no se hace**. Si habías pagado o tienes dudas, habla con ${p.club.nombre}.`
        : `Hola, ${p.nombre}. La salida a la que ibas a ir **no se hace**. Mira en la app si hay otra a la vista o pregunta en las dudas de la salida.`],
      boton: p.deFuera
        ? { texto: "Ver otras rutas", url: `${p.sitio}/rutas` }
        : { texto: "Ver la salida", url: `${p.sitio}/c/${p.club.slug}/salidas/${s.id}` },
      motivo: `Te escribimos porque ibas a ir a esta salida de ${p.club.nombre}.`,
      baja: p.baja,
    },
  };
}

/** La salida a la que vas ha cambiado de día, hora o punto de encuentro, o vuelve a hacerse tras cancelarla. */
export function salidaCambiada(p: { sitio: string; club: ClubEnCorreo; salida: SalidaEnCorreo; nombre: string; vuelve?: boolean; baja?: string; deFuera?: boolean }): Contenido {
  const s = p.salida;
  return {
    asunto: p.vuelve ? `Vuelve: ${s.titulo}` : `Cambia: ${s.titulo}`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      portada: null,
      etiqueta: p.vuelve ? "La salida vuelve" : "La salida cambia",
      previo: `${diaLargo(s.fecha)} · ${s.punto_encuentro}`,
      titulo: p.vuelve ? `Al final sí se hace: ${s.titulo}` : `Ha cambiado: ${s.titulo}`,
      fecha: s.fecha,
      parrafos: [
        p.vuelve
          ? `Hola, ${p.nombre}. La salida que se había cancelado **vuelve a hacerse** y sigues apuntado.${p.deFuera ? "" : " Si al final no puedes, toca «Ya no voy» en la app."}`
          : `Hola, ${p.nombre}. La salida a la que vas **ha cambiado**. Así queda el día, la hora y el punto de encuentro:`,
      ],
      ficha: fichaDeSalida(s, p.deFuera),
      boton: p.deFuera
        ? { texto: "Ver otras rutas", url: `${p.sitio}/rutas` }
        : { texto: "Ver la salida", url: `${p.sitio}/c/${p.club.slug}/salidas/${s.id}` },
      motivo: `Te escribimos porque vas a ir a esta salida de ${p.club.nombre}.`,
      baja: p.baja,
    },
  };
}

/** Confirmar el correo de una cuenta nueva (enlace abierto o invitación sin email). Hace también de bienvenida. */
export function confirmarCorreo(p: { sitio: string; club: ClubEnCorreo | null; nombre: string; enlace: string }): Contenido {
  return {
    asunto: p.club ? `Confirma tu correo para ${p.club.nombre}` : "Confirma tu correo de Jauría",
    correo: {
      sitio: p.sitio,
      ...(p.club ? delClub(p.club) : {}),
      portada: null,
      etiqueta: "Confirma tu correo",
      previo: "Un toque y listo: así sabemos que este correo es tuyo.",
      titulo: `Hola, ${p.nombre}`,
      parrafos: [
        p.club
          ? `Ya estás dentro de **${p.club.nombre}**. Falta una cosa: confirma que este correo es tuyo. Hasta entonces no te mandaremos avisos de salidas ni recordatorios.`
          : "Confirma que este correo es tuyo. Hasta entonces no te mandaremos avisos de salidas ni recordatorios.",
        "Si no has sido tú quien se ha dado de alta, no hagas nada: sin confirmar, este correo no recibirá nada más de Jauría.",
      ],
      boton: { texto: "Confirmar mi correo", url: p.enlace },
      motivo: "Te escribimos porque alguien se ha dado de alta en Jauría con este correo.",
    },
  };
}

/** «Crea tu club o grupo»: el botón para confirmar el correo y crearlo (hasta tocarlo, no se crea nada). */
export function confirmarAlta(p: { sitio: string; nombre: string; club: string; grupo: boolean; enlace: string }): Contenido {
  return {
    asunto: `Confirma tu correo para crear ${p.club}`,
    correo: {
      sitio: p.sitio,
      portada: null,
      etiqueta: p.grupo ? "Tu grupo en Jauría" : "Tu club en Jauría",
      previo: "Un toque y entras a llevarlo.",
      titulo: `Hola, ${p.nombre}`,
      parrafos: [
        `Toca el botón para confirmar que este correo es tuyo: en ese momento se crea **${p.club}** y entras a llevarlo.`,
        "Tienes dos días para tocarlo. Si se te pasa, vuelve a pedirlo desde «Crea tu club o grupo»: es un minuto.",
        "¿No lo has pedido tú? Bórralo sin más: si nadie toca el botón, no se crea nada.",
      ],
      boton: { texto: p.grupo ? "Crear mi grupo" : "Crear mi club", url: p.enlace },
      motivo: "Te escribimos porque alguien ha pedido crear un club o grupo en Jauría con este correo.",
    },
  };
}

/** Lista de espera: ha quedado sitio en una salida que estaba completa. */
export function hueco(p: { sitio: string; club: ClubEnCorreo; salida: SalidaEnCorreo; nombre: string; baja?: string }): Contenido {
  const s = p.salida;
  return {
    asunto: `¡Ha quedado sitio! ${s.titulo}`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      portada: s.cartel ?? p.club.portada ?? null,
      etiqueta: "Lista de espera",
      previo: `Alguien se ha borrado de la salida del ${diaLargo(s.fecha)}: hay sitio.`,
      titulo: "Ha quedado sitio",
      fecha: s.fecha,
      parrafos: [
        `Hola, ${p.nombre}. Alguien se ha borrado de **${s.titulo}** y ha quedado sitio. Como estabas en la lista de espera, te avisamos a ti y a quien también esperaba: **el primero que se apunte, se lo queda**.`,
      ],
      boton: { texto: "Apuntarme", url: `${p.sitio}/c/${p.club.slug}/salidas/${s.id}` },
      motivo: `Te escribimos porque pediste que te avisáramos si quedaba sitio en esta salida de ${p.club.nombre}.`,
      baja: p.baja,
    },
  };
}

/** Para quien lleva la gente: alguien ha pedido entrar desde la web del club o grupo. */
export function solicitud(p: {
  sitio: string;
  club: ClubEnCorreo;
  nombre: string;
  quien: string;
  mensaje?: string | null;
  moto?: string | null;
  baja?: string;
  /** Si ya está dentro y lo pide desde la app («Quiero ser socio»): la frase de `pideSerSocio`. */
  yaDentro?: string | null;
}): Contenido {
  const pal = palabras(p.club.tipo);
  if (p.yaDentro) {
    const pide = p.yaDentro.replace(/^Ya es /, "ya es ").replace(/\.$/, "");
    return {
      asunto: `${p.quien} quiere ser ${pal.socio} de ${p.club.nombre}`,
      correo: {
        sitio: p.sitio,
        ...delClub(p.club),
        portada: null,
        etiqueta: "Quiere dar el paso",
        previo: `${p.quien} ${pide}. Contéstale pronto: es cuando más ganas tiene.`,
        titulo: `${p.quien} quiere dar el paso`,
        parrafos: [
          `Hola, ${p.nombre}. **${p.quien}** ${pide}: lo ha pedido desde la app. Si os parece bien, cámbiale el rol en su ficha y la petición se cierra sola; si no, descártala en el panel.`,
        ],
        ficha: p.mensaje ? [{ icono: "💬", titulo: "Su mensaje", valor: p.mensaje.slice(0, 400) }] : [],
        boton: { texto: "Verlo en el panel", url: `${p.sitio}/c/${p.club.slug}/junta#solicitudes` },
        motivo: `Te escribimos porque llevas la gente de ${p.club.nombre}.`,
        baja: p.baja,
      },
    };
  }
  return {
    asunto: `${p.quien} quiere entrar en ${p.club.nombre}`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      portada: null,
      etiqueta: "Quiere unirse",
      previo: `${p.quien} ha pedido entrar desde la web. Contéstale pronto: es cuando más ganas tiene.`,
      titulo: `${p.quien} quiere unirse`,
      parrafos: [
        `Hola, ${p.nombre}. **${p.quien}** ha pedido entrar en el ${pal.club} desde vuestra web de Jauría. En el panel puedes invitarle con un toque (le llega el enlace por WhatsApp o por correo) o descartarlo.`,
      ],
      ficha: [
        ...(p.moto ? [{ icono: "🏍️", titulo: "Su moto", valor: p.moto }] : []),
        ...(p.mensaje ? [{ icono: "💬", titulo: "Su mensaje", valor: p.mensaje.slice(0, 400) }] : []),
      ],
      boton: { texto: "Verlo en el panel", url: `${p.sitio}/c/${p.club.slug}/junta#solicitudes` },
      motivo: `Te escribimos porque llevas la gente de ${p.club.nombre}.`,
      baja: p.baja,
    },
  };
}

/** Lo primero que se dice del mal tiempo, para el asunto: «lluvia», «tormenta»… */
const MAL_TIEMPO: Record<string, string> = { tormenta: "tormenta", lluvia: "lluvia", nieve: "nieve", viento: "viento", frio: "frío", niebla: "niebla" };

export function recordatorio(p: {
  sitio: string;
  club: ClubEnCorreo;
  salida: SalidaEnCorreo;
  nombre: string;
  conRadio: boolean;
  /** El mal tiempo previsto en la ruta (vacío si hace bueno o no hay previsión). */
  tiempo?: { tipo: string; texto: string }[];
  /** A quien la lleva y tiene que abrirla: cuántos van, contando a esa persona. */
  abre?: number | null;
  /** Se inscribió desde otro club o sin cuenta: no puede abrir la salida por dentro. */
  deFuera?: boolean;
  baja?: string;
}): Contenido {
  const s = p.salida;
  const tiempo = p.tiempo ?? [];
  const ojo = tiempo.length ? tiempo.map((t) => MAL_TIEMPO[t.tipo] ?? t.tipo).filter((x, i, a) => a.indexOf(x) === i).slice(0, 2).join(" y ") : null;
  return {
    asunto: `Mañana: ${s.titulo} a las ${hora(s.fecha)}${ojo ? ` (ojo: ${ojo})` : ""}`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      portada: s.cartel ?? p.club.portada ?? null,
      // A quien no es del club, sin nombres: no los puede ver en ningún otro sitio.
      gente: p.deFuera ? undefined : s.gente,
      etiqueta: "Mañana se rueda",
      previo: ojo ? `A las ${hora(s.fecha)} en ${s.punto_encuentro}. Ojo, se espera ${ojo}: ${p.deFuera ? "mira el tiempo antes de salir" : "mira el tiempo en la salida"}.` : `A las ${hora(s.fecha)} en ${s.punto_encuentro}. Gasolina, casco y a disfrutar.`,
      titulo: `Mañana: ${s.titulo}`,
      fecha: s.fecha,
      parrafos: [`¡${p.nombre}, mañana hay salida y vas! Lo que necesitas:`],
      ficha: [
        ...fichaDeSalida(s, p.deFuera),
        ...tiempo.slice(0, 3).map((t) => ({ icono: t.tipo === "tormenta" ? "⛈️" : t.tipo === "lluvia" ? "🌧️" : t.tipo === "viento" ? "💨" : t.tipo === "niebla" ? "🌫️" : "❄️", titulo: "El tiempo", valor: t.texto })),
        { icono: "⛽", titulo: "Antes de salir", valor: `Depósito lleno, ruedas, documentación y el móvil cargado.${p.deFuera ? "" : " En la salida tienes «Antes de salir» para ir marcando."}` },
        ...(p.conRadio && !p.deFuera ? [{ icono: "🎧", titulo: "Hablar en ruta", valor: "En la salida tienes el botón para entrar en la llamada del grupo." }] : []),
      ],
      boton: p.deFuera
        ? s.encuentro_lat !== null && s.encuentro_lon !== null
          ? { texto: "Cómo llegar", url: enlacesParaLlegar([s.encuentro_lat, s.encuentro_lon]).google }
          : { texto: "Ver otras rutas", url: `${p.sitio}/rutas` }
        : { texto: "Ver la salida", url: `${p.sitio}/c/${p.club.slug}/salidas/${s.id}` },
      enlaces: p.deFuera ? undefined : enlacesDeSalida(p.sitio, p.club, s),
      nota: p.abre
        ? laAbresTu(p.abre)
        : p.deFuera
        ? `Si al final no puedes ir, avisa a ${p.club.nombre}.`
        : "Al llegar, pulsa **«Estoy aquí»** en la salida: si llegas antes de la hora, suma puntos para el ranking.",
      motivo: `Te escribimos porque vas a esta salida de ${p.club.nombre}.`,
      baja: p.baja,
    },
  };
}

export function respuesta(p: { sitio: string; nombre: string; respuesta: string; enlace: string; baja?: string }): Contenido {
  return {
    asunto: "Te hemos contestado en Jauría",
    correo: {
      sitio: p.sitio,
      etiqueta: "Tu aviso",
      previo: "Ya tienes respuesta a lo que nos contaste.",
      titulo: "Te hemos contestado",
      parrafos: [`Hola, ${p.nombre}. Gracias por avisarnos. Esto es lo que te decimos:`, `«${p.respuesta.slice(0, 1500)}»`],
      boton: { texto: "Verlo en la app", url: p.enlace },
      motivo: "Te escribimos porque nos mandaste un aviso desde la app.",
      baja: p.baja,
    },
  };
}

/** De vez en cuando, a quien lleva un tiempo sin entrar: lo que se mueve en su club. Solo si hay algo que contar. */
export function resumenDelClub(p: {
  sitio: string;
  club: ClubEnCorreo;
  nombre: string;
  /** `vas`: ya está apuntado (o la organiza): se le recuerda en vez de invitarle. */
  salidas: { titulo: string; fecha: string; apuntados: number; vas?: boolean }[];
  noticias: { cuantas: number; ultima: string | null };
  mensajes: number;
  baja?: string;
}): Contenido {
  const pal = palabras(p.club.tipo);
  const proxima = p.salidas[0] ?? null;
  const vas = !!proxima?.vas;
  const conCuantos = (s: { apuntados: number; vas?: boolean }) => {
    const otros = s.vas ? s.apuntados - 1 : s.apuntados;
    if (s.vas) return otros <= 0 ? " · vas tú" : ` · vas tú y ${otros === 1 ? "1 más" : `${otros} más`}`;
    return otros > 0 ? ` · ${otros === 1 ? "va 1" : `van ${otros}`}` : "";
  };
  const ficha: FilaFicha[] = [
    ...p.salidas.slice(0, 3).map((s) => ({
      icono: "🗓️",
      titulo: s.titulo,
      valor: `${diaLargo(s.fecha)}, a las ${hora(s.fecha)} h${conCuantos(s)}`,
    })),
    ...(p.noticias.cuantas > 0
      ? [{ icono: "📰", titulo: p.noticias.cuantas === 1 ? "1 noticia nueva" : `${p.noticias.cuantas} noticias nuevas`, valor: p.noticias.ultima ? `«${p.noticias.ultima.slice(0, 90)}»` : "Están en el inicio." }]
      : []),
    ...(p.mensajes >= 5 ? [{ icono: "💬", titulo: "El chat se mueve", valor: `${p.mensajes} mensajes en las dos últimas semanas.` }] : []),
  ];
  return {
    asunto: proxima ? `${p.club.nombre}: ${proxima.titulo}, el ${diaLargo(proxima.fecha)}` : `Novedades en ${p.club.nombre}`,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      etiqueta: `Tu ${pal.club}`,
      previo: !proxima ? `Esto es lo último de ${p.club.nombre}.` : vas ? `Vas a ${proxima.titulo}${proxima.apuntados > 1 ? ` con ${proxima.apuntados - 1 === 1 ? "1 más" : `${proxima.apuntados - 1} más`}` : ""}.` : `Hay salida a la vista: ${proxima.titulo}. ¿Te vienes?`,
      titulo: !proxima ? `Lo último de ${p.club.nombre}` : vas ? "Tu próxima salida" : "Hay salida a la vista",
      parrafos: [`Hola, ${p.nombre}. Hace días que no te vemos por **${p.club.nombre}** y hay cosas nuevas:`],
      fecha: proxima?.fecha,
      ficha,
      boton: proxima ? { texto: vas ? "Ver las salidas" : "Ver las salidas y apuntarme", url: `${p.sitio}/c/${p.club.slug}/salidas` } : { texto: `Entrar en el ${pal.club}`, url: `${p.sitio}/c/${p.club.slug}/inicio` },
      motivo: `Te escribimos de vez en cuando (como mucho una vez al mes) si llevas un tiempo sin entrar y hay novedades en ${p.club.nombre}.`,
      baja: p.baja,
    },
  };
}

/** «Mi taller»: algo de una moto vence pronto (ITV, seguro…). Solo a su dueño. */
export function vencimientoDelTaller(p: { sitio: string; nombre: string; que: string; moto: string | null; dia: string; dias: number; enlace: string; baja?: string }): Contenido {
  const cuando = p.dias <= 0 ? "hoy" : p.dias === 1 ? "mañana" : `en ${p.dias} días`;
  const deLaMoto = p.moto ? ` de tu ${p.moto}` : "";
  return {
    asunto: `${p.que}${deLaMoto}: vence ${cuando}`,
    correo: {
      sitio: p.sitio,
      etiqueta: "Mi taller",
      previo: `Vence ${cuando}. Te lo recordamos para que no se te pase.`,
      titulo: `${p.que}: vence ${cuando}`,
      parrafos: [`Hola, ${p.nombre}. Lo apuntaste en «Mi taller» y se acerca la fecha.`],
      ficha: [
        ...(p.moto ? [{ icono: "🏍️", titulo: "Moto", valor: p.moto }] : []),
        { icono: "📅", titulo: "Vence", valor: p.dia },
      ],
      boton: { texto: "Abrir Mi taller", url: p.enlace },
      motivo: "Te escribimos porque apuntaste esta fecha en «Mi taller». Solo la ves tú.",
      baja: p.baja,
    },
  };
}

export type EtapaDePago = "mes" | "semana" | "vencido" | "corte_cerca" | "cortado";

/**
 * A quien lleva el club: el plan vence o ha vencido. Cinco momentos (un mes antes, una semana antes, al vencer, una
 * semana antes del corte y al cortar), cada uno una sola vez. `primero`: es el primer pago (mayo de 2027).
 */
export function pagoDelPlan(p: {
  sitio: string;
  club: ClubEnCorreo;
  nombre: string;
  etapa: EtapaDePago;
  vence: string;
  corte: string;
  importe: string;
  primero: boolean;
  /** Es el fin del mes de prueba (club que entró desde mayo de 2027), no un vencimiento. */
  prueba?: boolean;
  /** Teléfono de Bizum, para pagar desde el mismo correo. */
  bizum?: string | null;
  enlace: string;
}): Contenido {
  const del = p.club.tipo === "grupo" ? "del grupo" : "del club";
  const textos: Record<EtapaDePago, { asunto: string; titulo: string; parrafo: string }> = {
    mes: p.primero
      ? {
          asunto: `${p.club.nombre}: el 1 de mayo empieza el plan de Jauría`,
          titulo: "El año gratis se acaba el 30 de abril",
          parrafo: `Hola, ${p.nombre}. Desde el 1 de mayo, el plan ${del} cuesta **${p.importe} al año**. Si lo pagáis antes de mayo, os cubre 13 meses (hasta el 31 de mayo de 2028).`,
        }
      : {
          asunto: `${p.club.nombre}: el plan de Jauría vence el ${p.vence}`,
          titulo: `Vuestro plan vence el ${p.vence}`,
          parrafo: `Hola, ${p.nombre}. Dentro de un mes toca renovar el plan ${del}: **${p.importe}** por otro año.`,
        },
    semana: p.prueba
      ? {
          asunto: `${p.club.nombre}: queda una semana del mes de prueba`,
          titulo: `El mes de prueba acaba el ${p.vence}`,
          parrafo: `Hola, ${p.nombre}. Esperamos que os esté gustando. Para seguir con todo, el plan ${del} cuesta **${p.importe} al año**. Si no, lo gratis sigue funcionando.`,
        }
      : {
      asunto: `${p.club.nombre}: el plan vence en una semana`,
      titulo: `Queda una semana: vence el ${p.vence}`,
      parrafo: `Hola, ${p.nombre}. Para que no se pare nada, pagad **${p.importe}** antes del ${p.vence}. Se tarda un minuto, por Bizum o Revolut.`,
    },
    vencido: {
      asunto: `${p.club.nombre}: el plan ha vencido (tenéis un mes de margen)`,
      titulo: "El plan ha vencido, pero no se ha parado nada",
      parrafo: `Hola, ${p.nombre}. Tenéis margen hasta el **${p.corte}**. Si para entonces no ha llegado el pago (**${p.importe}**), lo del plan se queda quieto. No se borra nada.`,
    },
    corte_cerca: {
      asunto: `${p.club.nombre}: el ${p.corte} se para lo del plan`,
      titulo: `El ${p.corte} se para lo del plan`,
      parrafo: `Hola, ${p.nombre}. Si no llega el pago (**${p.importe}**) antes del ${p.corte}, se paran la web pública, el directo, las inscripciones y lo demás del plan, y no podréis pasar de 15. Lo gratis sigue igual.`,
    },
    cortado: {
      asunto: `${p.club.nombre}: lo del plan está parado`,
      titulo: "Lo del plan se ha quedado quieto",
      parrafo: `Hola, ${p.nombre}. No ha llegado el pago y lo del plan está parado: la web pública sale reducida y no se puede usar el directo ni lo demás del plan. Las salidas, el chat y lo gratis siguen. **En cuanto paguéis (${p.importe}), vuelve todo tal cual estaba.**`,
    },
  };
  const t = textos[p.etapa];
  return {
    asunto: t.asunto,
    correo: {
      sitio: p.sitio,
      ...delClub(p.club),
      etiqueta: `Plan ${del}`,
      previo: t.parrafo.replace(/\*\*/g, ""),
      titulo: t.titulo,
      parrafos: [t.parrafo, "En «Plan» tenéis el Bizum y el enlace de Revolut, con botones para copiar. Cuando paguéis, pulsad «Ya hemos pagado» y lo apuntamos."],
      ficha: [
        { icono: "💶", titulo: "Importe", valor: p.importe },
        ...(p.bizum ? [{ icono: "📲", titulo: "Bizum", valor: `${p.bizum} · concepto «Jauría ${p.club.slug}»` }] : []),
        { icono: "📅", titulo: p.etapa === "cortado" ? "Parado desde" : p.etapa === "mes" || p.etapa === "semana" ? "Vence" : "Margen hasta", valor: p.etapa === "mes" || p.etapa === "semana" ? p.vence : p.corte },
      ],
      boton: { texto: "Ver el plan y pagar", url: p.enlace },
      motivo: `Te escribimos porque llevas ${p.club.nombre} en Jauría (lo ve quien lo administra).`,
    },
  };
}

export type TipoAdmin = "peticion" | "alta" | "incidencia" | "denuncia" | "pago" | "correo";

export function paraLaAdministracion(p: {
  sitio: string;
  tipo: TipoAdmin;
  asunto: string;
  titulo: string;
  parrafos: string[];
  ficha?: FilaFicha[];
  ruta: string;
  /** El club del que viene (su nombre y su color en la franja de arriba). */
  club?: { nombre: string; color?: string | null } | null;
}): Contenido {
  const etiqueta = { peticion: "Quieren entrar en Jauría", alta: "Club en marcha", incidencia: "Aviso de un problema", denuncia: "Reporte", pago: "Dicen que han pagado", correo: "Correos sin salir" }[p.tipo];
  return {
    asunto: `[Jauría] ${p.asunto}`,
    correo: {
      sitio: p.sitio,
      etiqueta,
      club: p.club ? { nombre: p.club.nombre, color: p.club.color ?? null } : undefined,
      previo: p.parrafos[0] ?? p.titulo,
      titulo: p.titulo,
      parrafos: p.parrafos,
      ficha: p.ficha,
      boton: { texto: "Abrir la administración", url: `${p.sitio}${p.ruta}` },
      motivo: "Te escribimos porque administras Jauría (ADMIN_CORREO).",
    },
  };
}
