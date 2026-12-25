// Guías paso a paso de Jauría: el tutorial de la primera vez, los de las novedades y la wiki pública (/guia).
// Pedido por el dueño el 29/11/2026: «un tutorial para personas torpes… y si metemos algo nuevo, que tengan que pasar
// ese tutorial al abrir la app… y una wiki que se vaya actualizando sola».
//
// Cómo funciona:
//   · La primera vez que alguien entra en su club ve «bienvenida»; al acabarla se dan por vistas todas las demás que
//     salen solas (`nueva`), porque la bienvenida ya lo cuenta.
//   · Una guía con `nueva` sale sola al abrir la app a quien ya estaba y no la ha visto (una cosa nueva importante).
//   · Todas se pueden repasar en «Perfil» → «Guías paso a paso», y salen en la wiki pública (/guia).
// AL AÑADIR UNA FUNCIÓN QUE LA GENTE TENGA QUE APRENDER: añadir aquí su guía (con `nueva` = la versión, si hay que
// enseñarla al abrir) y su pregunta en `lib/ayuda.ts`. La wiki y el tutorial se ponen al día solos.
//
// Los textos llevan {club}, {socios}, {Junta}… y `textoDeGuia` los cambia por las palabras de un club o de un grupo.

import { palabras, type Permiso, type TipoClub } from "@/lib/tipos";

export type PasoDeGuia = {
  /** Un emoji grande que se entienda de un vistazo. */
  icono: string;
  titulo: string;
  texto: string;
  /** A dónde lleva el botón «Ir allí» (relativo al club, sin `/c/<club>`). */
  ir?: { texto: string; ruta: string };
};

export type Guia = {
  id: string;
  titulo: string;
  resumen: string;
  /** Quién la ve: todos o quien tenga alguno de estos permisos. */
  para: "todos" | Permiso[];
  /** Versión en la que salió: se enseña sola al abrir la app a quien ya estaba y no la ha visto. */
  nueva?: string;
  pasos: PasoDeGuia[];
};

export const GUIAS: Guia[] = [
  {
    id: "bienvenida",
    titulo: "Jauría en un minuto",
    resumen: "Lo básico para empezar: salidas, el día de la ruta, el chat y los puntos.",
    para: "todos",
    pasos: [
      {
        icono: "👋",
        titulo: "¡Te damos la bienvenida a Jauría!",
        texto: "Aquí tienes todo lo de tu {club}: las salidas, el chat, las noticias y tus puntos. Te lo enseñamos en un minuto. Puedes saltarlo y repasarlo cuando quieras en «Perfil».",
      },
      {
        icono: "🏠",
        titulo: "El inicio",
        texto: "Es lo primero que ves: la próxima salida con el tiempo que hará y «Me apunto» a un toque, tus puntos, el chat, los retos del mes, lo que te vence en Mi taller y, debajo, las noticias. La campana de arriba te dice lo que tienes sin ver.",
      },
      {
        icono: "🏍️",
        titulo: "Apuntarte a una salida",
        texto: "En «Salidas» están todas. Entra en una y pulsa «Me apunto», que está abajo, siempre a mano. Ahí ves el mapa de la ruta, el tiempo de ese día, quién va, cómo llegar y el chat de dudas.",
        ir: { texto: "Ver las salidas", ruta: "/salidas" },
      },
      {
        icono: "📍",
        titulo: "El día de la salida: «Estoy aquí»",
        texto: "Al llegar al punto de encuentro, pulsa «Estoy aquí». Si te unes por el camino, púlsalo cuando te juntes con el grupo. Solo cuenta quien lo marca.",
      },
      {
        icono: "🏡",
        titulo: "Al volver: «Ya estoy en casa»",
        texto: "Cuando llegues a casa, púlsalo: el grupo se queda tranquilo y dejas de compartir tu ubicación. Cuando vuelven todos, sale el resumen de la ruta.",
      },
      {
        icono: "💬",
        titulo: "El chat",
        texto: "Para hablar con todo el {club}. Cada salida tiene además su propio chat de dudas.",
      },
      {
        icono: "🏆",
        titulo: "El ranking: tus puntos",
        texto: "Cada salida a la que vas suma puntos y vas subiendo de rango, de Cachorro a Leyenda. Mira cómo vas en «Ranking».",
      },
      {
        icono: "🙂",
        titulo: "Tu perfil",
        texto: "Pon tu foto y la de tu moto para que te pongan cara. En «Perfil» tienes también estas guías, para repasarlas cuando quieras.",
        ir: { texto: "Ir a mi perfil", ruta: "/perfil" },
      },
      {
        icono: "📖",
        titulo: "Antes de empezar: la ayuda",
        texto: "Arriba tienes siempre el botón «Ayuda», con todas las dudas resueltas y un buscador. Échale un vistazo ahora: son dos minutos.",
        ir: { texto: "Leer la ayuda ahora", ruta: "/ayuda" },
      },
    ],
  },
  {
    id: "rutas-de-verdad",
    titulo: "Novedad: así funcionan ahora las salidas",
    resumen: "Abrir la ruta, unirse por el camino, «Ya estoy en casa» y el resumen de la ruta.",
    para: ["privado.ver"],
    nueva: "0.55.0",
    pasos: [
      {
        icono: "🔓",
        titulo: "Quien crea la salida, la abre",
        texto: "El día de la salida, en el punto de encuentro, quien la creó pulsa «Estoy aquí». Si no la abre, o si al final solo va una persona, la salida se cancela sola. Si se le olvidó, puede guardarla después con «Sí que la hicimos», sin puntos.",
      },
      {
        icono: "📍",
        titulo: "Solo cuenta quien está",
        texto: "Apuntarse no basta: para que la salida te cuente (y te dé puntos), pulsa «Estoy aquí» al llegar al punto de encuentro.",
      },
      {
        icono: "🛣️",
        titulo: "¿Te unes por el camino?",
        texto: "Apúntate antes y, cuando te juntes con el grupo, pulsa «Estoy aquí». Vale si estás cerca de la ruta.",
      },
      {
        icono: "🏡",
        titulo: "«Ya estoy en casa»",
        texto: "Al volver, púlsalo. Si te quedas antes en tu pueblo, también: no pierdes nada. Cuando vuelven todos, la ruta termina y sale su resumen con los puntos de cada uno.",
      },
    ],
  },
  {
    id: "crear-ruta",
    titulo: "Cómo crear una ruta",
    resumen: "Ponerla en la app, marcar el punto y la ruta, avisar a la gente y abrirla el día de la salida.",
    para: ["salidas.organizar", "salidas.proponer"],
    nueva: "0.55.0",
    pasos: [
      {
        icono: "➕",
        titulo: "Créala",
        texto: "En «Salidas», pulsa «Crear una salida» (o «Proponer una ruta libre»). Pon el nombre, el día, la hora y dónde se queda. Tú vas en la lista desde el principio.",
        ir: { texto: "Ir a salidas", ruta: "/salidas" },
      },
      {
        icono: "🗺️",
        titulo: "Prepárala: el punto y la ruta",
        texto: "Al crearla, arriba sale «Prepara la salida» con lo que falta, en orden. Toca el mapa donde quedáis y pon la ruta paso a paso (el fichero GPX, dibujada en el mapa tocando por dónde pasáis, una vuelta que te propone Jauría, o un enlace). Luego, si quieres, quién abre y quién cierra, las paradas y el cartel; lo que no haga falta, «Me lo salto». Con la ruta, quien se une por el camino también cuenta.",
      },
      {
        icono: "📣",
        titulo: "Avisa a la gente",
        texto: "Desde la salida, «Avisar por WhatsApp» ya escribe el mensaje con el día, la hora y el enlace. A los {socios} les llega también un aviso en la app.",
      },
      {
        icono: "🔓",
        titulo: "Ábrela el día de la salida",
        texto: "En el punto de encuentro, pulsa «Estoy aquí». Si no la abres, o si solo vas tú, se cancela sola a la hora y pico. Te avisamos un cuarto de hora antes.",
      },
      {
        icono: "🏁",
        titulo: "Al terminar",
        texto: "Cada uno pulsa «Ya estoy en casa». Cuando vuelven todos, sale el resumen de la ruta. La lista se pasa sola: cuenta quien marcó «Estoy aquí».",
      },
    ],
  },
  {
    id: "hablar-en-ruta",
    titulo: "Hablar en ruta con el móvil bloqueado",
    resumen: "Mensajes de voz con el botón del casco y, para hablar en directo, un canal de Zello o una llamada de WhatsApp.",
    para: "todos",
    nueva: "0.75.0",
    pasos: [
      {
        icono: "🎙️",
        titulo: "La radio de Jauría",
        texto: "El día de la salida, en «Hablar en ruta», pulsa «Radio con el móvil bloqueado» (en la app de Android). Bloquea el móvil: lo que digan los demás te suena solo por el casco.",
        ir: { texto: "Ver las salidas", ruta: "/salidas" },
      },
      {
        icono: "🔘",
        titulo: "Hablar sin mirar",
        texto: "Pulsa el botón de pausa del intercomunicador (o «Hablar» en el aviso del móvil), habla y vuelve a pulsarlo para mandar. Un pitido al empezar y otro cuando ha llegado.",
      },
      {
        icono: "📻",
        titulo: "¿En directo, como un walkie?",
        texto: "Cread un canal en Zello (gratis, Android e iPhone, pulsar para hablar) o un enlace de llamada de WhatsApp, y quien lleva el {club} lo pega en «{Junta}» → «Hablar en ruta». En cada salida os sale el botón para entrar.",
      },
      {
        icono: "🏠",
        titulo: "Se apaga sola",
        texto: "La radio de Jauría se apaga al acabar la salida o cuando pulsas «Ya estoy en casa». También puedes apagarla desde su aviso.",
      },
    ],
  },
  {
    id: "web-del-club",
    titulo: "Cómo poner la web del {club}",
    resumen: "El logo, la foto, quiénes sois y dónde os juntáis, paso a paso.",
    para: ["club.administrar"],
    pasos: [
      {
        icono: "🧭",
        titulo: "Paso a paso",
        texto: "En «Web del {club}», arriba, elige «Paso a paso»: te pregunta una cosa cada vez, con «Siguiente» y «Atrás». Lo que no tengas, lo dejas.",
        ir: { texto: "Poner la web paso a paso", ruta: "/junta/web?modo=pasos" },
      },
      {
        icono: "🖼️",
        titulo: "El logo y la foto",
        texto: "Súbelos tal como salen del móvil: la app los reduce sola, y el color del {club} sale del logo. La foto, mejor apaisada: el grupo, las motos, una carretera vuestra.",
      },
      {
        icono: "📍",
        titulo: "Dónde os juntáis",
        texto: "Toca el mapa en la sede o el bar de siempre. Sale en vuestra web con su mapa y los botones para llegar.",
      },
      {
        icono: "💾",
        titulo: "Guárdala",
        texto: "En el último paso, «Guardar la web del {club}» lo guarda todo junto. Con «Ver cómo queda la web» la miras como la ve cualquiera.",
      },
    ],
  },
  {
    id: "invitar",
    titulo: "Cómo meter gente en el {club}",
    resumen: "Invitar a una persona, un enlace para el grupo de WhatsApp y las solicitudes de la web.",
    para: ["socios.gestionar"],
    pasos: [
      {
        icono: "👥",
        titulo: "¿A quién quieres meter?",
        texto: "En «{Junta}» → «Invitar» eliges: al grupo de WhatsApp entero, a una persona o a quien tengas delante.",
        ir: { texto: "Ir a invitar", ruta: "/junta/invitar" },
      },
      {
        icono: "📲",
        titulo: "Al grupo de WhatsApp",
        texto: "Te sale el mensaje escrito, con un enlace que vale para todos. Lo retocas si quieres, lo mandas y lo fijas arriba del grupo. Cada uno abre el enlace, se crea la cuenta y entra.",
      },
      {
        icono: "✉️",
        titulo: "A una persona",
        texto: "Pon su nombre y, si quieres, su email. Le mandas su invitación por WhatsApp. Va bien para quien se atasca con el enlace del grupo.",
      },
      {
        icono: "🔳",
        titulo: "A quien tienes delante",
        texto: "En la gasolinera o tomando algo, enseña el código: lo enfoca con la cámara y entra.",
      },
      {
        icono: "✅",
        titulo: "Quien lo pide desde la web",
        texto: "Quien pide unirse desde la web del {club} sale en «Quieren entrar». Pulsa «Invitar» y le mandas su enlace.",
      },
    ],
  },
  {
    id: "puntos",
    titulo: "Cómo funcionan los puntos",
    resumen: "Qué da puntos en el ranking, los rangos y los retos del mes.",
    para: ["privado.ver"],
    pasos: [
      {
        icono: "🏍️",
        titulo: "Ir a las salidas",
        texto: "Cada salida a la que vas (y en la que marcas «Estoy aquí») suma puntos. Si es oficial, suma además por los kilómetros.",
      },
      {
        icono: "⏰",
        titulo: "Llegar a tiempo",
        texto: "Si marcas «Estoy aquí» antes de la hora de salida, te llevas unos puntos extra de puntualidad.",
      },
      {
        icono: "🧭",
        titulo: "Organizar",
        texto: "Quien organiza una salida que se celebra con más gente se lleva puntos, y más cuanta más gente va.",
      },
      {
        icono: "📸",
        titulo: "Fotos y moto del día",
        texto: "Sube las fotos de la salida a su galería y vota la moto del día: la más votada se lleva un premio.",
      },
      {
        icono: "🎯",
        titulo: "Retos del mes y rangos",
        texto: "Cada mes hay retos que dan puntos. Con los puntos subes de rango, de Cachorro a Leyenda. Todo está en «Ranking».",
        ir: { texto: "Ir al ranking", ruta: "/ranking" },
      },
    ],
  },
  {
    id: "logros",
    titulo: "Logros: tu colección",
    resumen: "Más de 40 logros que se consiguen rodando, algunos secretos y otros que solo tiene una persona.",
    para: ["privado.ver"],
    nueva: "0.60.0",
    pasos: [
      {
        icono: "🏆",
        titulo: "Logros, como en un videojuego",
        texto: "Ir a salidas, sumar kilómetros, madrugar, llegar el primero, organizar… Cada cosa tiene su logro: de bronce, plata, oro y diamante.",
      },
      {
        icono: "❔",
        titulo: "Los hay secretos",
        texto: "Algunos no se ven hasta que los consigues: solo sale una pista. ¿Serás el primero en descubrirlos?",
      },
      {
        icono: "🔱",
        titulo: "Únicos y exclusivos",
        texto: "«Cabeza de la manada» solo la tiene quien va primero, y cambia de manos. Otros, como «Fundador» o «Pionero de Jauría», ya no se podrán conseguir más adelante.",
      },
      {
        icono: "🪪",
        titulo: "Tu vitrina",
        texto: "Elige los 3 que más te gusten: salen en tu ficha para que los vea todo el mundo. Y mira los de tus compañeros.",
        ir: { texto: "Ver mis logros", ruta: "/logros" },
      },
    ],
  },
  {
    id: "peligros",
    titulo: "Peligros en la carretera",
    resumen: "Gravilla, obras, aceite o animales: márcalo en el mapa para que no pille al siguiente.",
    para: ["privado.ver"],
    nueva: "0.71.0",
    pasos: [
      {
        icono: "⚠️",
        titulo: "Avisa de lo que te encuentras",
        texto: "En «Peligros» toca el mapa donde está (o «Donde estoy» si lo tienes delante), elige qué hay y deja una nota corta. Si quieres, una foto.",
        ir: { texto: "Ir a Peligros", ruta: "/peligros" },
      },
      {
        icono: "🗺️",
        titulo: "Sale donde hace falta",
        texto: "Los de tu {club} lo ven en el mapa de peligros, en el de las salidas y en el directo, si la ruta pasa cerca: un triángulo amarillo.",
      },
      {
        icono: "⏱️",
        titulo: "Se quita solo",
        texto: "A las 24, 48 o 72 horas, como elijas. Si pasas y sigue ahí, toca «Sigue ahí» y dura más; si ya no está, «Ya no está»: con dos que lo digan, se quita.",
      },
      {
        icono: "🚧",
        titulo: "Y lo que dice la DGT",
        texto: "En cada salida salen también las obras, cortes, accidentes o niebla que tiene la DGT cerca de la ruta (triángulo naranja) y los tramos de riesgo para motos por los que pasáis (rojo). Al prepararla, también los radares fijos de la ruta.",
      },
      {
        icono: "⛽",
        titulo: "Y dónde repostar",
        texto: "Con la ruta subida, la salida enseña las gasolineras que hay por el camino con el precio de hoy, y avisa si hay un tramo largo sin ninguna.",
      },
    ],
  },
  {
    id: "dos-pasos",
    titulo: "Tu cuenta, con el código del móvil",
    resumen: "La verificación en dos pasos: sin tu móvil, con la contraseña sola no se entra.",
    para: ["socios.gestionar", "club.administrar"],
    nueva: "0.89.14",
    pasos: [
      {
        icono: "🔐",
        titulo: "Llevas el {club}: protégelo",
        texto: "Ves los teléfonos, las cuotas y los datos de los {socios}. Si alguien se hiciera con tu contraseña, lo vería todo. Con la verificación en dos pasos, sin tu móvil no ve nada.",
        ir: { texto: "Ir a tu cuenta", ruta: "/perfil/cuenta#dos-pasos" },
      },
      {
        icono: "📲",
        titulo: "Se prepara una vez",
        texto: "Instala Google Authenticator o Microsoft Authenticator (gratis), toca «Activarla» y escanea el código QR. Desde entonces, al entrar te pedimos también las 6 cifras que salgan en la app.",
      },
      {
        icono: "🆘",
        titulo: "Si pierdes el móvil",
        texto: "Escribe a hola@jauria.club desde el correo de tu cuenta y te la quitamos. Y si un día no la quieres, se quita en el mismo sitio con «Quitarla».",
      },
    ],
  },
  {
    id: "mi-taller",
    titulo: "Mi taller",
    resumen: "El cuaderno de tu moto y las fechas que vencen (ITV, seguro, revisiones y el carné).",
    para: "todos",
    pasos: [
      {
        icono: "📅",
        titulo: "Tres fechas y listo",
        texto: "La ITV, el seguro y tu carné: te las preguntamos de una en una y te avisamos un mes antes. La que no sepas, la saltas. En el seguro, apunta el teléfono de la grúa: te sale en «Tengo un problema en ruta».",
        ir: { texto: "Poner las fechas", ruta: "/taller/empezar" },
      },
      {
        icono: "🔧",
        titulo: "El cuaderno de tu moto",
        texto: "Apunta lo que le haces (aceite, ruedas, revisión…) con los km y lo que costó. La revisión también puede avisarte por km. Solo lo ves tú.",
        ir: { texto: "Ir a Mi taller", ruta: "/taller" },
      },
      {
        icono: "🖨️",
        titulo: "Para vender la moto",
        texto: "El cuaderno se imprime o se guarda en PDF con todo lo que se le ha hecho.",
      },
    ],
  },
];

/** Cambia {club}, {socios}, {Junta}… por las palabras de un club o de un grupo. */
export function textoDeGuia(texto: string, tipo: TipoClub | null | undefined) {
  const p = palabras(tipo) as Record<string, string>;
  return texto.replace(/\{(\w+)\}/g, (_, clave: string) => p[clave] ?? clave);
}

/** Las guías que le tocan a alguien según lo que puede hacer en su club. */
export function guiasPara(permisos: Permiso[]) {
  return GUIAS.filter((g) => g.para === "todos" || g.para.some((p) => permisos.includes(p)));
}

/**
 * Qué guías hay que enseñarle al abrir la app: la bienvenida si nunca ha visto ninguna; si no, las nuevas que le toquen
 * y no haya visto.
 */
export function guiasPendientes(permisos: Permiso[], vistas: string[]) {
  const suyas = guiasPara(permisos);
  if (!vistas.length) return suyas.filter((g) => g.id === "bienvenida");
  return suyas.filter((g) => g.nueva && !vistas.includes(g.id));
}

/** Al acabar la bienvenida, las nuevas se dan también por vistas: la bienvenida ya lo cuenta. */
export function guiasQueSeDanPorVistas(id: string) {
  return id === "bienvenida" ? GUIAS.filter((g) => g.nueva).map((g) => g.id).concat("bienvenida") : [id];
}

/** Una guía con sus textos ya dichos para un club o un grupo. */
export function guiaPara(g: Guia, tipo: TipoClub | null | undefined): Guia {
  const t = (x: string) => textoDeGuia(x, tipo);
  return { ...g, titulo: t(g.titulo), resumen: t(g.resumen), pasos: g.pasos.map((p) => ({ ...p, titulo: t(p.titulo), texto: t(p.texto) })) };
}
