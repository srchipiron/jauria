// Novedades de Jauría, de la más reciente a la más antigua. Es lo que se enseña en /novedades.
// Al cerrar cada tanda de cambios: añadir aquí una entrada (en lenguaje llano, pensando en quien usa la app)
// y poner el mismo número en `version` de package.json. El primer elemento es la versión que se enseña al pie.

export type Novedad = {
  version: string;
  /** Día en que se cerró, AAAA-MM-DD. */
  fecha: string;
  titulo: string;
  cambios: string[];
};

export const NOVEDADES: Novedad[] = [
  {
    version: "0.32.0",
    fecha: "2026-11-25",
    titulo: "Encuestas con más opciones",
    cambios: [
      "Al crear una encuesta salen dos opciones y el botón «Añadir otra opción», hasta 12.",
      "Si se os olvidó alguna, quien creó la encuesta (o la junta) la añade después con «Añadir una opción» mientras siga abierta. Va al final y los votos que ya hay no cambian.",
      "Cambiar la contraseña ya funciona también para la administración de Jauría y no le pide otra vez el código del móvil.",
      "La ayuda dice siempre lo que vale cada cosa en La Manada, aunque la administración cambie los puntos o los rangos.",
    ],
  },
  {
    version: "0.31.0",
    fecha: "2026-11-25",
    titulo: "Repaso general: más ligera y más rápida",
    cambios: [
      "Los logos, el carné y las miniaturas de las fotos cargan la versión pequeña: menos datos del móvil.",
      "El chat y la campana preguntan con menos viajes a la base de datos: gastan menos batería y datos con la pantalla abierta.",
      "La salida, la noticia, la ficha de un socio, el perfil y el panel de la junta piden sus datos a la vez en vez de uno detrás de otro: abren antes.",
      "Las encuestas traen todos los recuentos de una vez (antes, uno por encuesta).",
      "La base de datos tiene los índices que le faltaban, para que siga rápida cuando haya muchos clubes.",
      "La ayuda, al día: los kilómetros solo suman en las salidas oficiales, y el chat también tiene canal de la junta y comentarios en las noticias.",
    ],
  },
  {
    version: "0.30.0",
    fecha: "2026-11-25",
    titulo: "Precios claros y el plan de cada club",
    cambios: [
      "Jauría es gratis para todos hasta el 30 de abril de 2027. La portada y «Crea tu club o grupo» enseñan ya lo que costará después.",
      "Los grupos de hasta 15 siguen gratis siempre. Los clubes pagan una vez al año, por Bizum o Revolut: nada de tarjetas ni cobros automáticos.",
      "Quien entra antes de mayo de 2027 es fundador y paga la mitad mientras siga.",
      "Quien lleva el club tiene en el panel «Plan del club»: su plan, lo que costará, cómo se paga y hasta cuándo está pagado.",
    ],
  },
  {
    version: "0.29.0",
    fecha: "2026-11-25",
    titulo: "Fotos más ligeras y en un almacén propio",
    cambios: [
      "Las fotos se guardan ahora en un almacén aparte, pensado para que no se quede corto aunque haya muchos clubes y muchas fotos.",
      "De cada foto se guarda además una versión pequeña: las listas, las tarjetas y las caras del chat cargan mucho antes y gastan menos datos del móvil.",
      "Las fotos se comprimen más (con los ajustes que más reducen sin que se note) y la de la moto y la cara tienen su tamaño justo.",
    ],
  },
  {
    version: "0.28.0",
    fecha: "2026-11-25",
    titulo: "Aviso legal, privacidad y cookies",
    cambios: [
      "Nuevas páginas de aviso legal, privacidad y cookies, a un toque desde el pie de todas las pantallas. Explican en llano qué datos se guardan, quién los ve, cuánto tiempo y cómo borrarlos.",
      "Son un borrador: faltan los datos de quien presta el servicio y la revisión de un profesional antes de que entren clubes reales.",
    ],
  },
  {
    version: "0.27.2",
    fecha: "2026-11-25",
    titulo: "Portada: el móvil de muestra, bien",
    cambios: ["El móvil de muestra de la portada ya no sale estirado ni se monta encima de la tabla: tiene su tamaño en cualquier pantalla."],
  },
  {
    version: "0.27.1",
    fecha: "2026-11-25",
    titulo: "Portada: rutas abiertas y vista previa al compartir",
    cambios: [
      "La portada enseña las tres próximas rutas abiertas de todos los clubes: cualquiera puede ir aunque no sea del club.",
      "Al compartir la portada por WhatsApp, Telegram o Facebook sale una tarjeta con la imagen de Jauría. Las tarjetas de clubes, salidas y rangos se leen mejor (fondo más oscuro).",
      "En el ordenador, la cabecera lleva a cada sección: Cómo funciona, La Manada, Clubes y Preguntas.",
      "El móvil de muestra de la portada flota despacio (se queda quieto si el móvil pide menos movimiento).",
    ],
  },
  {
    version: "0.27.0",
    fecha: "2026-11-25",
    titulo: "Portada nueva y motos que aceleran como deben",
    cambios: [
      "Portada: en el móvil se ve el móvil de muestra desde el principio, la tabla «frente a tu grupo de siempre» cabe en la pantalla y, al bajar, un botón «Crea tu club o grupo» te acompaña abajo.",
      "Portada: nuevas secciones «Empezar es así de fácil» (tres pasos), «La Manada» con los siete rangos y «Preguntas de siempre».",
      "«En boxes»: cada moto acelera como le toca. De 0 a 100: deportiva 2,8 s, naked 3,2 s, trail 4 s, enduro y turismo 4,2 s, custom 5 s, scooter 7,1 s y clásica 7,5 s. El scooter llega ahora a 160 km/h.",
    ],
  },
  {
    version: "0.26.0",
    fecha: "2026-11-25",
    titulo: "«En boxes» de lujo y carné que brilla solo",
    cambios: [
      "«En boxes» rehecho: la rueda trasera en el caballete del taller, con disco de freno, cadena, escape que escupe llamas y piloto que se enciende al soltar gas. A mucha velocidad, la rueda se emborrona como de verdad.",
      "Cuadro de mandos como el de una moto de ahora: barra de vueltas por segmentos, luces de cambio que parpadean al llegar al corte, velocidad en grande y marcha.",
      "Reto nuevo: de 0 a 100 km/h. Se guarda tu mejor tiempo con cada moto, y avisa cuando bates tu punta o tu récord.",
      "En el móvil todo cabe en una pantalla, con «Dale gas» a mano; en el ordenador, a dos columnas.",
      "Carné: fuera el botón «Que brille al moverlo». Si el móvil manda el movimiento, brilla al moverlo directamente; en el iPhone, pide permiso con el primer toque.",
    ],
  },
  {
    version: "0.25.2",
    fecha: "2026-11-25",
    titulo: "Del chat a la ficha de cada uno",
    cambios: ["En el chat (y en las dudas de una salida y los comentarios de una noticia), toca la cara o el nombre de quien escribe para ver su ficha."],
  },
  {
    version: "0.25.1",
    fecha: "2026-11-25",
    titulo: "«En boxes» sin sustos",
    cambios: [
      "Mantener pulsado «Dale gas» ya no saca la lupa ni el menú del móvil.",
      "La pantalla de «En boxes» ya no se recarga sola en mitad de la partida: si la app vuelve mientras juegas, sale un aviso «¡Ya hemos vuelto!» con un botón para entrar cuando quieras.",
    ],
  },
  {
    version: "0.25.0",
    fecha: "2026-11-25",
    titulo: "Palmarés para siempre y nadie baja de rango",
    cambios: [
      "El palmarés de cada temporada se guarda al cerrar el año: el podio y el fichaje quedan como estaban, aunque luego cambie lo que vale cada cosa en La Manada.",
      "Tu rango no baja nunca: se guarda el más alto que has alcanzado, aunque se cambien los puntos de los rangos.",
      "Las encuestas también se pueden denunciar desde su pantalla.",
      "Si alguien borra un mensaje, desaparece en unos segundos también en los móviles que tienen el chat abierto.",
    ],
  },
  {
    version: "0.24.0",
    fecha: "2026-11-25",
    titulo: "«En boxes» con sonido de motor y laboratorio de pruebas",
    cambios: [
      "El juego de «En boxes» suena como una moto de verdad y cada tipo suena distinto: deportiva de cuatro cilindros, custom en V que hace «potato», trail, naked, turismo, scooter automático, enduro de dos tiempos y clásica. Elige tu moto con un toque.",
      "Al soltar gas para cambiar ya no se pierde casi velocidad: las marchas entran como en una moto de verdad, con petardeos al cortar gas arriba.",
      "Botón «Sonido» para quitarlo, y la punta se guarda por cada moto.",
      "Para quien lleva Jauría: un laboratorio para crear usuarios de prueba de cualquier tipo (con foto, sin foto, solo con la moto…), darles puntos de La Manada y entrar como ellos para probarlo todo. No existe en el sitio real.",
    ],
  },
  {
    version: "0.23.0",
    fecha: "2026-11-25",
    titulo: "Repaso general: denunciar, bloquear, moderar y puntos sin trampas",
    cambios: [
      "Denunciar: una banderita en cada mensaje y cada foto de la galería, y «Denunciar» en perfiles, salidas y noticias. Le llega a la junta, que lo ve en «Junta» → «Denuncias» y lo borra con un toque.",
      "Bloquear a alguien desde su ficha: dejas de ver sus mensajes y sus fotos, y no se entera.",
      "La junta puede retirar la foto, la de la moto o el mote de un perfil desde su ficha. La administración de Jauría, además, suspender o borrar una cuenta.",
      "«Dejar el club» y «Borrar mi cuenta» en «Perfil». Al irte, dejas de estar apuntado a las salidas que vienen y tu carné viejo deja de valer.",
      "Puntos sin trampas: una salida que ya ha empezado no se cambia ni se borra; las rutas libres confirmadas con «Estoy aquí» dan puntos por ir, pero los kilómetros solo cuentan en las oficiales; la moto del día necesita al menos 2 votos y sin empate; fotos, votos y pasar lista, hasta 14 días después.",
      "Aviso de salida nueva y de salida cancelada en la campana.",
      "Al pasar lista se puede añadir a quien vino sin apuntarse.",
      "La invitación que nace de un «Quiero unirme» se manda directa a su WhatsApp o a su correo.",
      "La ayuda explica cómo denunciar, bloquear, irse del club y recuperar la contraseña.",
    ],
  },
  {
    version: "0.22.0",
    fecha: "2026-11-25",
    titulo: "Comunidad: rutas abiertas y mapa de clubes",
    cambios: [
      "Rutas abiertas: las salidas abiertas de todos los clubes de Jauría en un mapa, con filtros por provincia, tipo de moto y fecha. Para quedar a rodar con gente de otros clubes.",
      "Mapa de clubes: todos los clubes y grupos por provincia, con buscador.",
      "«Estamos en boxes» es ahora un juego: mantén «Dale gas» para subir de vueltas y meter marchas, con chispas y llamas en la zona roja, y gira la rueda con el dedo.",
      "La administración de Jauría puede cambiar los nombres, colores y puntos de los rangos y lo que vale cada cosa en La Manada.",
    ],
  },
  {
    version: "0.21.0",
    fecha: "2026-11-25",
    titulo: "Rutas oficiales y rutas libres",
    cambios: [
      "Las salidas oficiales las crean los jefes de ruta y la junta. Cualquier socio puede proponer además una ruta libre.",
      "Una ruta libre se ve bien clara: «no oficial, el club no la organiza ni se hace responsable». Quien organiza salidas la puede revisar, cambiar o cancelar.",
      "Las rutas libres no dan puntos, para que nadie se invente salidas. Empiezan a darlos si un jefe de ruta que va pasa lista y pulsa «Hacer oficial», o si al menos 3 marcan «Estoy aquí» en el punto de encuentro.",
    ],
  },
  {
    version: "0.20.0",
    fecha: "2026-11-25",
    titulo: "Estoy aquí, Liga de clubes y ojos de lobo",
    cambios: [
      "«Estoy aquí»: al llegar al punto de encuentro, un toque. Los demás ven que has llegado y, si es antes de la hora, +25 puntos.",
      "Trae a un amigo y llévate 200 puntos cuando vaya a su primera salida.",
      "Meta del club: «entre todos, 20.000 km este año», con su barra en el inicio. La pone quien administra el club.",
      "Liga de clubes: los clubes de Jauría por km por cabeza cada mes, en La Manada y en la portada. Solo sale el club, nunca nadie.",
      "En el carné, los ojos del lobo del escudo brillan cuando les da el reflejo: un poco en Cachorro y a tope, con chispa, en los rangos altos.",
      "Más rápida: el chat, los avisos y La Manada piden menos a la base de datos, y cada pantalla del club se pide de una vez.",
      "Más segura: ya no se pueden sumar puntos moviendo una salida al pasado ni cambiando quién la organiza, y la pregunta de una encuesta no se cambia cuando ya hay votos.",
    ],
  },
  {
    version: "0.19.0",
    fecha: "2026-11-24",
    titulo: "La Manada, más picante",
    cambios: [
      "Liga de la temporada: empieza a cero cada 1 de enero, así que cualquiera puede ganarla. El podio (y el fichaje del año) se queda para siempre en el palmarés del club, con su medalla.",
      "Tu rival a la vista: «Te faltan 120 puntos para adelantar a Paco», en La Manada y en el inicio, y si la próxima salida te basta para pasarle.",
      "Retos del mes: tres retos cada mes, iguales para todos, de 75 puntos cada uno.",
      "«Tus últimos puntos»: de dónde sale cada punto que ganas.",
      "Los km dan como mucho 200 puntos por salida: cuenta más salir a menudo que hacer una ruta enorme. Organizar da 10 más por cada uno que va.",
      "Pasado Leyenda, una estrella cada 4.000 puntos. El rango sigue siendo tuyo para siempre.",
    ],
  },
  {
    version: "0.18.1",
    fecha: "2026-11-24",
    titulo: "Carné holográfico, rangos a la vista y versión de ordenador",
    cambios: [
      "La Manada enseña los 7 rangos como los niveles de un juego: los que tienes, dónde estás, cuánto te falta (en puntos y en salidas) y cuánta gente hay en cada uno.",
      "«Presume de rango»: mándalo por WhatsApp o Facebook. Sale tu escudo y tu club, sin tu nombre, y quien lo vea puede pedir unirse.",
      "«Trae a un amigo», en Perfil: le pasas la web del club para que pida entrar.",
      "Encuestas: si no puedes crearlas, te lo dice y te lleva al chat para pedirlo.",
      "En el ordenador, Jauría se ve como una web de verdad: menú a la izquierda con todo a la vista y la portada a lo ancho.",
      "Nuevo lema: «la app para rodar en grupo». Para clubes, grupos y amigos.",
      "Carné nuevo, holográfico de verdad: al inclinar el móvil una franja de luz lo cruza, los lobos de la lámina se encienden en arcoíris donde cae la luz, el sello y el escudo de rango cambian de color y el canto brilla. El reflejo es como el de un plástico de verdad: realza los colores donde cae la luz y oscurece el otro lado, sin manchas blancas. Sigue a cualquier móvil (y si no, pasa el dedo por encima); si no lo tocas, la luz pasea sola.",
      "Las salidas se abren al momento desde el móvil: antes podían tardar varios segundos en aparecer.",
      "El inicio y las salidas piden todo a la vez: cargan antes.",
      "Cambiar entre «Temporada» y «Desde siempre» en La Manada, entre General y Junta en el chat, o de mes en el calendario es instantáneo: ya no recarga la página ni te sube arriba.",
    ],
  },
  {
    version: "0.18.0",
    fecha: "2026-11-24",
    titulo: "La Manada, carné holográfico y más rápida",
    cambios: [
      "La Manada: cada salida suma puntos (100 por ir, 1 por km, 150 por organizarla, fotos y moto del día) y vas subiendo de rango, de Cachorro a Leyenda.",
      "Insignias que se ganan rodando: Primera ruta, Madrugador, Mil kilómetros, Fiel (3 meses seguidos), Guía, Fotógrafo… y una celebración en grande cuando subes de rango.",
      "Tu rango en el inicio, con lo que te falta para el siguiente, y en cada salida lo que te da ir.",
      "Carné nuevo, como uno de verdad: holograma que cambia al mover el móvil, tu foto, la de tu moto, el logo del club y tu rango. Se le da la vuelta para enseñar el QR. Y el «desde» ya lleva el año.",
      "«Me interesa» en las salidas: para cuando aún no sabes si vas, y quien organiza sabe con quién puede contar.",
      "Las salidas abiertas tienen su página para compartir en WhatsApp, Facebook o Telegram, con su vista previa en grande. Quien la ve puede pedir venir desde ahí.",
      "La app va más rápida: ahora funciona en Europa, al lado de la base de datos, y hace menos viajes por pantalla.",
    ],
  },
  {
    version: "0.17.0",
    fecha: "2026-11-24",
    titulo: "Para grupos de amigos, encuestas, cuotas, carné y cara nueva",
    cambios: [
      "Jauría ya no es solo para motoclubs: un grupo de amigos que sale en moto puede tenerla, sin cargos, y cualquiera propone salidas.",
      "Encuestas: «¿dónde comemos?», un voto cada uno y el resultado a la vista. Se vota desde el inicio.",
      "Cuotas: el tesorero marca quién ha pagado y cada socio ve las suyas.",
      "Carné digital con QR, para enseñarlo en bares, talleres y concentraciones.",
      "«Avisar por WhatsApp» en cada salida, para quien todavía está en el grupo.",
      "Cara nueva: letra más grande y clara, más contraste y una portada que explica por qué dejar el grupo de WhatsApp.",
      "Más seguridad: invitaciones atadas a su email, la ubicación se borra sola a las 6 horas y freno contra los mensajes en ráfaga.",
      "«¿Se te ha olvidado la contraseña?»: te llega un correo con un enlace para poner una nueva.",
      "«Estamos en boxes»: mientras actualizamos la app, una pantalla te avisa y vuelve sola cuando terminamos.",
    ],
  },
  {
    version: "0.16.0",
    fecha: "2026-11-24",
    titulo: "Avisos de lo nuevo y comentarios en las noticias",
    cambios: [
      "Una campana arriba te dice cuántas cosas tienes sin ver: mensajes del chat, dudas de tus salidas, noticias nuevas y comentarios.",
      "El menú de abajo enseña el número en Inicio, Salidas y Chat, y el icono de la app instalada también.",
      "Ahora se puede escribir en las noticias: cada una tiene sus comentarios, solo para los socios.",
      "Tú decides de qué te avisamos, en «Perfil» → «Mis avisos». También puedes pedir un aviso en la pantalla del móvil.",
    ],
  },
  {
    version: "0.15.0",
    fecha: "2026-11-24",
    titulo: "Pasar lista, calendario y ayuda con buscador",
    cambios: [
      "Quien organiza salidas puede pasar lista: el ranking y la moto del día cuentan solo a quien fue de verdad.",
      "«Añadir a mi calendario» en cada salida: queda en el calendario del móvil, con aviso el día antes y 2 horas antes.",
      "La ayuda tiene un buscador: escribe lo que buscas (contraseña, GPX, fotos…) y salen las respuestas.",
      "Las dudas de una salida gastan menos datos y batería con la pantalla abierta.",
    ],
  },
  {
    version: "0.14.0",
    fecha: "2026-11-24",
    titulo: "Administración con doble llave",
    cambios: [
      "La administración de Jauría pide, además de la contraseña, un código del móvil, y anota todo lo que se hace desde ella.",
      "Al leer una noticia completa sigue a mano el menú de abajo.",
      "Si un voto a la moto del día o borrar una foto no sale bien, la app lo dice.",
    ],
  },
  {
    version: "0.13.0",
    fecha: "2026-11-23",
    titulo: "Repaso general",
    cambios: [
      "Más seguridad: en un club solo se entra con invitación, y los datos de cada socio quedan mejor guardados.",
      "Las salidas que ya han empezado siguen a la vista unas horas, marcadas «En marcha».",
      "La ubicación en directo aguanta cortes de señal y se deja de compartir al salir de la salida.",
      "Antes de dar de baja a alguien o borrar una noticia, la app pide confirmarlo.",
      "Si estás en varios clubes, pasas de uno a otro desde «Perfil».",
      "Al abrir una salida ya no salta la pantalla hasta el chat, y en el móvil se pueden escribir mensajes de varias líneas.",
    ],
  },
  {
    version: "0.12.0",
    fecha: "2026-11-23",
    titulo: "Administración, avisos y dudas de cada salida",
    cambios: [
      "En «Perfil» hay «Avisar de un problema o pedir ayuda»: le llega a quien lleva Jauría y la respuesta sale ahí mismo.",
      "Quien lleva Jauría tiene su propia administración para dar de alta clubes, atender avisos y ayudar con las cuentas.",
      "Cada salida dice quién la organiza y tiene su propio chat para dudas.",
      "La administración puede entrar en cualquier club para arreglar salidas, noticias o lo que haga falta.",
    ],
  },
  {
    version: "0.11.0",
    fecha: "2026-11-23",
    titulo: "En directo y contraseña",
    cambios: [
      "El día de la salida, quien va puede compartir su ubicación: se renueva cada minuto y todos los que van ven en el mapa por dónde va cada uno.",
      "La ubicación solo la ven quienes van a esa salida y quien la organiza, y se borra al dejar de compartir.",
      "Desde «Perfil» puedes cambiar tu contraseña.",
    ],
  },
  {
    version: "0.10.0",
    fecha: "2026-11-23",
    titulo: "Galería, moto del día, calendario y datos prácticos",
    cambios: [
      "Galería de cada salida: cuando ya se ha celebrado, cada socio sube sus fotos (hasta 12 por salida).",
      "La moto del día: quienes fueron a la salida votan la moto que más les gustó.",
      "Calendario del club: el mes entero a la vista, con las salidas de cada día, también las ya celebradas.",
      "Al editar una salida se puede poner dónde se come, qué cuesta, dónde se reposta, la vuelta prevista, qué llevar y la dificultad.",
    ],
  },
  {
    version: "0.9.0",
    fecha: "2026-11-23",
    titulo: "Cartel de la salida",
    cambios: [
      "Quien organiza una salida puede subirle un cartel desde «Editar o cancelar la salida».",
      "El cartel sale en grande en la salida y de fondo en la próxima salida del inicio.",
    ],
  },
  {
    version: "0.8.0",
    fecha: "2026-11-23",
    titulo: "Chat del club",
    cambios: [
      "Chat general del club para los socios, en el menú de abajo.",
      "Chat interno de la junta, que solo ven el presidente y la junta.",
      "Cada uno puede borrar sus mensajes y la junta puede retirar cualquiera.",
    ],
  },
  {
    version: "0.7.0",
    fecha: "2026-11-23",
    titulo: "Nueva cara",
    cambios: [
      "La app estrena aspecto: fondos con el color del club, tarjetas y botones con más cuerpo y un menú de abajo flotante.",
      "La portada del club luce en grande; los clubes sin foto propia tienen una portada genérica con su color.",
      "En el inicio, la próxima salida sale destacada con los días que faltan.",
      "Página de ayuda con lo que hace cada rol y consejos para usar la app (en «Perfil»).",
    ],
  },
  {
    version: "0.6.0",
    fecha: "2026-11-23",
    titulo: "Mote, firmas y ranking",
    cambios: [
      "Puedes ponerte un mote: es lo que sale en las listas y en «quién va» en vez de tu nombre.",
      "Cada noticia dice quién la publicó y quién la modificó por última vez.",
      "Ranking del club: quién va más a las salidas, con puntos por salida y por kilómetros.",
    ],
  },
  {
    version: "0.5.0",
    fecha: "2026-11-23",
    titulo: "Tipos de moto",
    cambios: [
      "Cada socio dice de qué tipo es su moto (trail, naked, deportiva, custom, turismo, scooter, enduro, clásica…), con su dibujo.",
      "Una salida puede ser solo para ciertos tipos de moto: las demás no se pueden apuntar.",
      "Al pie de cada pantalla sale la versión de la app y esta página de novedades.",
    ],
  },
  {
    version: "0.4.0",
    fecha: "2026-11-23",
    titulo: "Tu foto y la de tu moto",
    cambios: [
      "Desde «Perfil» puedes subir tu foto y la de tu moto.",
      "Tu cara sale junto a tu nombre en el directorio, en «quién va» y en la cabecera; la moto, en grande en tu ficha.",
    ],
  },
  {
    version: "0.3.0",
    fecha: "2026-11-23",
    titulo: "La web del club a su gusto y noticias con fotos",
    cambios: [
      "El club personaliza su portada: logo, foto grande, color, textos, contacto y redes.",
      "Noticias con hasta 6 fotos, que se pueden fijar arriba, corregir y borrar.",
      "«Lo he leído» en cada noticia: tú marcas las que has visto y la junta ve a quién le ha llegado el aviso.",
      "Las fotos se reducen solas al subirlas para que carguen rápido y no ocupen de más.",
    ],
  },
  {
    version: "0.2.0",
    fecha: "2026-11-23",
    titulo: "Socios, fichas y rutas en el mapa",
    cambios: [
      "Alta de socios por invitación: la junta pasa un enlace o enseña un código QR y cada uno se crea su cuenta.",
      "Directorio de socios, ficha de cada uno y «Mi perfil», con teléfono y contacto de emergencia reservados.",
      "Las salidas se pueden editar y cancelar.",
      "Punto de encuentro y ruta en el mapa, con importación de GPX y enlaces para llegar con Google Maps, Waze o Apple Maps.",
    ],
  },
  {
    version: "0.1.0",
    fecha: "2026-11-23",
    titulo: "Primera versión",
    cambios: [
      "Web pública del club con noticias, próximas salidas abiertas y «quiero unirme».",
      "Entrada de socios, inicio con la próxima salida y las últimas noticias, y «me apunto».",
      "Panel de la junta para publicar noticias y crear salidas.",
      "Se puede instalar en el móvil como una app.",
    ],
  },
];

export const VERSION = NOVEDADES[0]!.version;

export type Entorno = "local" | "pruebas" | "real";

/**
 * En qué sitio se está viendo la app: el ordenador de desarrollo, el sitio de pruebas o el real.
 * Manda la variable `NEXT_PUBLIC_ENTORNO` si está puesta. Si no, se deduce: con la base de datos local es «local»,
 * y cualquier otro caso se da por «pruebas» (el sitio real tiene que decirlo expresamente).
 */
export function entorno(): Entorno {
  const dicho = process.env.NEXT_PUBLIC_ENTORNO;
  if (dicho === "local" || dicho === "pruebas" || dicho === "real") return dicho;
  return /127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "") ? "local" : "pruebas";
}

export const NOMBRE_ENTORNO: Record<Entorno, string> = { local: "desarrollo", pruebas: "pruebas", real: "final" };

/** Los 7 primeros caracteres del commit publicado, si el alojamiento lo dice. */
export const COMMIT = (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || null;
