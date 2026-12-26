// Novedades de Jauría: lo que se enseña en /novedades, que es pública. Solo las últimas versiones, contadas para quien
// usa la app (qué puede hacer de nuevo), sin detalles de cómo está hecha por dentro, de seguridad ni de la
// administración. Lo de antes se resume en `RESUMEN`, por temas y sin fechas: así nadie de fuera ve paso a paso cómo
// se ha ido construyendo. El historial completo está en git y en CLAUDE.md.
// Al cerrar cada tanda de cambios: añadir aquí una entrada arriba y poner el mismo número en `version` de package.json.
// Se escribe en primera persona, con la voz de Javi (ver la nota de abajo), y con una `nota` cuando haya algo que contar.
// Que no pase de tres entradas: lo que salga por abajo, si es algo que se nota, se pasa a `RESUMEN`.
// El primer elemento es la versión que se enseña al pie.

export type Novedad = {
  version: string;
  /** Día en que se cerró, AAAA-MM-DD. */
  fecha: string;
  titulo: string;
  cambios: string[];
  /** Una nota a mano, en primera persona: por qué lo he hecho o qué me contasteis. Opcional. */
  nota?: string;
};

// Las novedades las cuenta Javi, el que hace Jauría, en primera persona y como se lo contaría a un compañero en la
// gasolinera: qué ha cambiado y, si viene a cuento, por qué. Sin jerga y sin vender humo.

/** La carta de arriba de /novedades. */
export const PRESENTACION =
  "Hola, soy Javi. Salgo en moto siempre que puedo y Jauría la voy haciendo entre ruta y ruta, a ratos sueltos, pensando en lo que de verdad nos hace falta cuando quedamos para rodar. Aquí os cuento qué cambio y por qué. Si algo no os funciona o se os ocurre una idea, escribidme desde «Avisar de un problema»: me llega a mí y lo leo todo, de verdad.";

/** La despedida al pie de /novedades, también a mano. */
export const DESPEDIDA = "Gracias por probarla y por cada cosa que me contáis. Nos vemos en la carretera, y no os olvidéis de saludar con la V.";

export const NOVEDADES: Novedad[] = [
  {
    version: "0.89.89",
    fecha: "2026-12-26",
    titulo: "Las rutas y los sitios de Google Maps, con su enlace",
    cambios: [
      "Pega en la salida el enlace de una ruta de Google Maps y se dibuja sola en el mapa, con todas sus paradas. Igual que con Kurviger.",
      "¿Te han mandado por WhatsApp dónde quedáis? En «Dónde quedáis», toca «Pegar sitio» y pega ese enlace: el mapa va al sitio y pone su nombre. Si Google no trae el punto exacto, te pide que lo toques.",
      "Con un enlace de Calimoto te digo cómo sacar el GPX, que es la única forma que dejan.",
    ],
  },
  {
    version: "0.89.88",
    fecha: "2026-12-26",
    titulo: "La salida entera, en un solo mapa",
    cambios: [
      "Al crear una salida ya no hay un mapa para el punto y otro para la ruta: es el mismo. Arriba eliges qué estás poniendo, tocas, y lo que ves es lo que se guarda.",
      "Pega el enlace de Kurviger y la ruta se dibuja sola, con su nombre y sus kilómetros. En Android, también compartiéndolo con Jauría. Si no va por donde quieres, la corriges con el dedo.",
      "Al dibujar una ruta puedes pedir que vuelva por otra carretera, si la hay.",
    ],
    nota: "Al ir a crear una ruta no me encontraba a gusto saltando de un mapa a otro. Y ojo con Kurviger: el enlace trae los sitios por los que pasas, no el camino exacto: échale un ojo. Si la quieres clavada, súbela en GPX.",
  },
  {
    version: "0.89.87",
    fecha: "2026-12-26",
    titulo: "Que no se le pase a nadie",
    cambios: [
      "Quien dice «Voy» sin cuenta puede añadir la salida a su calendario: su móvil se lo recuerda el día antes, con el enlace para mirar si ha cambiado algo.",
    ],
    nota: "A quien no tiene cuenta no le puedo avisar yo. Su móvil, sí.",
  },
];

/** Lo que ya trae Jauría, por temas. Sin fechas ni versiones. */
export const RESUMEN: { tema: string; cosas: string[] }[] = [
  {
    tema: "Tu club, a la vista",
    cosas: [
      "«Volver» te deja donde estabas, la ayuda va por temas y, si una pantalla se corta por la cobertura, se vuelve a pedir sola.",
      "La app instalada en Android va derecha a tu club al abrirla; si estás en más de uno, al último que miraste.",
      "En «Resumen del año» hay una imagen con vuestras salidas, los km y cuántos habéis rodado, sin nombres; y el 1 de enero la campana te avisa de que ya está el del año que termina.",
      "En «Junta» → «Invitar» eliges a quién: al grupo de WhatsApp entero, con el mensaje ya escrito y la próxima salida; a una persona; o a quien tengas delante, con un código grande.",
      "En una salida con ruta ves en qué kilómetro está cada radar fijo, en qué carretera y si es de tramo, con la lista pública de la DGT. Es para prepararla: con la salida en marcha no aparecen.",
      "Al corregir una salida, una noticia o tu perfil, el botón de guardar se queda a la vista en cuanto cambias algo.",
      "Tras apuntarte a una salida puedes encender los avisos del móvil de un toque, y crear una salida pide solo el nombre, el día y el sitio.",
      "Recién creado tu club o grupo, dices qué día salís y dónde quedáis, y te queda la primera salida hecha y el mensaje de WhatsApp escrito, con el nombre del club y la salida en la vista previa.",
      "«Tengo un problema en ruta» enseña tus coordenadas en grande, avisa si la posición es solo aproximada y guarda lo escrito si no hay cobertura; y si tu ubicación deja de salir, te lo dice.",
      "Al abrir la invitación o el enlace de tu club o grupo se ve qué es Jauría, cuál es la próxima salida y cuántos sois, antes de pedir ningún dato; y quien lleva a la gente ve cuántas veces se ha abierto sin cuenta.",
      "Si se te olvida la contraseña, el email que acabas de escribir ya sale puesto para pedir el enlace.",
      "En el móvil, al abrir una salida ves su nombre, día, hora y punto de encuentro antes que los avisos de la DGT y los peligros de la ruta.",
      "La app no deja poner contraseñas de las que se adivinan, y el enlace de entrada de tu club o grupo vale 90 días: quien lleva a la gente lo alarga con un botón y sigue siendo el mismo.",
      "Te puedes suscribir desde tu calendario (Google o iPhone) a las rutas abiertas de tu provincia o de toda España, sin cuenta: las nuevas te salen solas y las canceladas se tachan.",
      "«Prepara la salida» ofrece abrirla a todo el mundo con un toque: sale en la web de tu club o grupo y en «Rutas abiertas».",
      "«La ruta de la semana» en la portada de Jauría: cada lunes, una ruta abierta que algún club ya rodó, con su forma y sus km.",
      "Un muro de pegatinas de los clubes y grupos en la portada de Jauría: subís la vuestra desde «Web del club» y, cuando la reviso, sale con enlace a vuestra web.",
      "Si entraste con Google, en «Perfil» → «Tu cuenta» te puedes poner también una contraseña, y para borrar la cuenta basta con haber entrado con Google hace un rato.",
      "Puedes entrar con tu cuenta de Google, y también crearte la cuenta con ella al abrir la invitación o el enlace de tu club o grupo: sin contraseña nueva. Así no te pide el código del móvil, que solo es para quien entra con email y contraseña y lo activa.",
      "En el panel de la junta, «Quieren entrar» junta a quien lo pide desde la web y a quien ya está dentro y quiere dar el paso, dicho con las palabras de vuestro club o grupo.",
      "En el panel de la junta, cada invitación sin usar dice «Abierta» o «Sin abrir», para saber a quién darle un toque.",
      "Cuando invitas a alguien poniendo su correo, la invitación le llega sola; si no mira el correo, tienes el enlace para WhatsApp.",
      "Puedes entrar con tu cuenta de Google, también la primera vez desde la invitación o el enlace de tu club: sin contraseña nueva.",
      "Una cuenta vale para todos tus clubes y grupos: si te invitan a otro, «Ya tengo cuenta: entrar» y te unes con un toque.",
      "Si estás en varios clubes o grupos, cambias de uno a otro tocando su nombre arriba, y en «Inicio» ves las salidas de los demás.",
      "Hasta el 30 de abril de 2027 no se paga nada; si queréis apoyar Jauría, en «Plan del club» está el Bizum y el Revolut para un donativo voluntario, y si llega al precio del plan cuenta como el primer año.",
      "Quien lleva el club tiene en «Plan del club» cómo está, hasta cuándo y cómo se paga, con avisos por correo antes de que venza; y si traéis a otro club o grupo con vuestro enlace, os quito hasta la mitad del siguiente pago.",
      "Al compartir tu ubicación en una salida, debajo del botón pone quién la ve (quienes van y quien la organiza) y que se borra al dejar de compartir o, como mucho, a las 6 horas.",
      "Un grupo de amigos no ve cosas de motoclub: ni sede, ni nevera, ni normas, ni buzón, ni simpatizantes, tampoco en la ayuda.",
      "Cuando la sede está abierta sale lo primero en el inicio, en verde, con «Estoy en la sede» a un toque; y el material del club (banderola, carpa, chalecos…) con «Me lo llevo» y «Lo devuelvo», para saber siempre quién lo tiene.",
      "En la nevera no se pone dos veces el mismo producto: si ya está, la app te dice que cambies «Cuántos hay».",
      "Al subir el logo, la app saca de él el color del club y viste toda la app de ese color; si no os convence, elegís otro.",
      "Una web para el club, con su logo, su foto, su color, sus textos y sus redes. Cada club elige qué secciones salen y en qué orden, y puede añadir galería, apartados propios y «Dónde estamos» con mapa. O ser privado: solo lo veis los de dentro. Se rellena paso a paso, una pregunta cada vez, o todo en una pantalla.",
      "Noticias con fotos, para todo el mundo o solo para socios, con «Lo he leído» y comentarios.",
      "Vale para motoclubes con junta y cargos y para grupos de amigos que salen juntos, sin papeleo.",
      "La web de un club recién creado empieza en privado y se hace pública en cuanto le echamos un ojo, que suele ser en el día.",
      "Creas tu club o grupo en un minuto desde «Crea tu club o grupo»: confirmas tu correo y entras al mando, sin esperar a nadie. Eso sí, con un nombre que se pueda decir en voz alta. Mientras lo reviso ya podéis usarlo todo; solo la web pública espera.",
      "Al crear tu club o grupo eliges tu pueblo de una lista de pueblos de verdad, y el club sale en el mapa de clubes desde el primer minuto.",
      "Al pie de la portada, dónde estamos en redes: Instagram, YouTube, Telegram y X, todo como @jauriamoto.",
      "Vista en un ordenador, la web del club aprovecha el ancho: lo principal a la izquierda y «Quiero unirme», el contacto y dónde quedáis, a la derecha.",
      "La web del club carga rápido en el móvil: el mapa y el formulario de «Quiero unirme» no se cargan hasta que bajas hasta ellos, y ofrece apuntarse a vuestro calendario aunque aún no haya salidas abiertas.",
      "Si no hay ninguna salida abierta, la web dice qué día y a qué hora soléis salir y cuántas salidas lleváis en seis meses.",
      "«Pon en marcha tu club»: los primeros pasos, cada uno con su botón, para arrancar en un rato. Solo le sale a quien lo lleva. Y si a los pocos días sigue parado, un correo te recuerda el siguiente paso.",
      "Cada provincia tiene su página con sus clubes, grupos y rutas abiertas, y la web de cada club sale en Google con su nombre, su pueblo, sus salidas abiertas y sus noticias públicas.",
      "La web del club enseña las últimas rutas que habéis hecho, con sus km y cuántas motos fueron, y quien la mira puede llevarse vuestras salidas abiertas a su calendario.",
      "Si marcáis el club como privado, deja de salir en Google en ese mismo momento.",
      "El lobo es nuestro.",
    ],
  },
  {
    tema: "Salidas",
    cosas: [
      "Si vas a la salida de otro club, los cambios y las cancelaciones te llegan a la campana y al móvil, no solo por correo.",
      "El recordatorio de la víspera llega también a quien se inscribió en la salida, aunque venga de otro club o no tenga cuenta.",
      "Un cuarto de hora antes te aviso de que abras la salida que creaste, y al abrirla aviso a los demás. Si se canceló sola y sí la hicisteis, con «Sí que la hicimos» se guarda, sin puntos.",
      "En «Rutas abiertas», cualquiera dice de dónde sale, cuántos kilómetros y hacia dónde y se lleva una ruta propuesta, sin tener cuenta; se pasa por WhatsApp y sirve para crear la salida.",
      "Al dibujar la ruta de una salida, dices cuántos kilómetros y hacia dónde y la app te propone una vuelta por pueblos, sin autovías; y cada ruta dice cuántas curvas tiene y en qué kilómetros está lo más revirado.",
      "En la salida abierta de otro club o grupo, si ya estás en uno, le das a «Voy» y vas: cuentas en las plazas, quien la lleva sabe de dónde vienes y te queda en «Con otros clubes».",
      "Si te quedas sin cobertura al mandar algo, no se te va la pantalla: te lo dice y lo escrito sigue ahí para probar otra vez.",
      "Con las plazas contadas, «Voy» cuenta también a los inscritos y a quien viene de otros clubes.",
      "El día de la salida, si la organizas, ves antes «Estoy aquí» y debajo «Prepara la salida», con lo que te falte.",
      "Al abrir una salida a todo el mundo, la app os cuenta lo que pasa de verdad: la ven en vuestra web y en «Rutas abiertas», y quien quiera venir os lo pide (o se inscribe, si abrís la inscripción).",
      "«Cómo es la ruta»: cuántos metros sube y baja, lo más alto y el perfil dibujado, km a km.",
      "«Repetirla otro día» en una salida ya hecha: otra igual con todo puesto menos el día.",
      "Las gasolineras que hay en la ruta, con el precio de ese día.",
      "Si cambian el día, la hora o el punto de encuentro de una salida a la que vas, te llega un aviso en la campana, en el móvil y por correo.",
      "Guarda una ruta abierta de otro club para hacerla otro día: sale arriba en «Rutas abiertas» con su forma y sus km, y si el club la vuelve a poner, te avisa en el Inicio.",
      "Tu póliza y tu permiso de circulación en «Mi taller», solo para ti, y a mano en «Tengo un problema en ruta».",
      "La ruta de otro club, a una salida vuestra con un toque («Hacerla con»), también entrando desde su página sin cuenta.",
      "Filtros por provincia, distancia y dificultad en «Rutas que ya se hicieron».",
      "Las paradas de siempre se quedan guardadas: al preparar la siguiente salida, el sitio donde más paráis ya va puesto y los demás salen a un toque.",
      "En una salida con la ruta subida, «Gasolineras en la ruta»: las que quedan cerca del camino, en qué km y a qué precio hoy, con aviso si hay un tramo largo sin ninguna.",
      "Las salidas abiertas que llevan ruta enseñan su forma en pequeño en «Rutas abiertas» y en la portada.",
      "En «Rutas abiertas», debajo de las que vienen, las rutas abiertas que los clubes ya rodaron, con su forma y sus km, para sacar ideas; se filtran por provincia y distancia.",
      "En el directo, si alguien deja de compartir su ubicación a propósito, sale «ha dejado de compartir» sin alarma: así no parece que se haya perdido.",
      "Para una concentración, una comida o un evento con precio, la inscripción se abre paso a paso al preparar la salida: cuánto cuesta, cuántos caben, cómo se paga y hasta cuándo.",
      "Si ya habláis con vuestros intercomunicadores, en «Hablar en ruta» marcáis «Usamos nuestros intercomunicadores» y no hay nada más que configurar.",
      "Al crear o editar una salida salen las últimas rutas que ya hicisteis: se repiten de un toque.",
      "Si la salida no tiene el punto de encuentro en el mapa, quien la lleva pulsa «Estoy aquí» al llegar y ese sitio queda puesto. El día de la salida, el botón sale arriba del todo.",
      "«Seguir la ruta con Google Maps» te lleva hasta el comienzo de la salida y luego por su ruta.",
      "La ruta, en GPX o dibujada con el dedo en el mapa: la línea va sola por las carreteras y te dice los km.",
      "Un mapa hecho para ir en moto: relieve para ver las sierras, el número de cada carretera en un cartelito del color de su señal, gasolineras y miradores, y un botón para ver la foto aérea.",
      "Con la app de Android, la radio de la salida sigue sonando por el casco con el móvil bloqueado, y se habla con el botón de pausa del intercomunicador, sin mirar la pantalla.",
      "El mapa de la ruta se ajusta a ella sin meterse bajo los botones, y en «Modo en ruta» ocupa casi toda la pantalla.",
      "Si llevas una salida y le falta el punto de encuentro en el mapa, te avisamos día y medio antes, en la campana y por correo.",
      "Crear una salida de una vez: el punto de encuentro en el mapa (con los sitios donde soléis quedar a un toque), la ruta en GPX y las paradas con su km, en la misma pantalla.",
      "«Modo en ruta»: botones enormes para usar con guantes y la pantalla siempre encendida. Y cada salida se comparte como una imagen con la ruta dibujada.",
      "Si alguien se queda atrás, a quien cierra y a quien lleva la salida le sale en rojo y le vibra el móvil (aunque no haya papeles repartidos); en el mapa del directo, quien se queda sin señal sale en gris donde dio señal por última vez.",
      "Si vas a una salida, desde el día antes tu móvil guarda su hoja de ruta (hora, punto, paradas, comida, la ruta dibujada y a quién llamar), para verla aunque te quedes sin cobertura.",
      "Inicio de un vistazo: la próxima salida con el tiempo que va a hacer y quién va, y «Me apunto» a un toque.",
      "La salida empieza por el mapa, con el tiempo de ese día de dos en dos horas y «Cómo llegar» siempre a mano.",
      "Las fotos de fondo y las tarjetas de salida usan una versión ligera del cartel: se nota con poca cobertura.",
      "«Me apunto», «Me interesa», plazas, lista de espera, quién va y quién organiza. Al apuntarte ves con quién vas.",
      "Mientras rodáis, «Pedir parada» (gasolina, descansar, baño, comer) avisa a los que vais sin alarmar a nadie.",
      "El día se elige en un calendario, con «Hoy», «Mañana» y el fin de semana a un toque.",
      "Punto de encuentro y ruta en un mapa de España propio, con los colores de Jauría, claro u oscuro, GPX para el GPS y botones para llegar con Google Maps, Waze o Apple Maps.",
      "Datos prácticos: dónde se come, qué cuesta, dónde se reposta, dificultad y qué llevar.",
      "«El tiempo en la ruta»: a qué hora pasáis por cada sitio y qué tiempo hará entonces, con las paradas (desayuno, café, repostaje, comida) que pone quien organiza.",
      "Las rutas de Kurviger, Calimoto o Wikiloc se comparten como GPX a Jauría y la salida queda creada con su trazado.",
      "Cartel, galería de fotos, la moto del día, «Estoy aquí» al llegar y «Ya estoy en casa» al volver.",
      "Ubicación en directo durante la ruta, para quien quiera compartirla: cada uno con su cara sobre el mapa.",
      "Hablar en ruta: mensajes de voz (mantén pulsado y habla, también con guantes) y una llamada del grupo por WhatsApp, Zello o BT Talk, que sigue con el móvil bloqueado.",
      "«Tengo un problema en ruta»: avisa con tu ubicación y deja a mano la llamada a quien organiza y al 112.",
      "Quien organiza reparte quién abre la ruta, quién cierra (la escoba), quién lleva el botiquín y quién sabe de mecánica.",
      "Inscripciones para concentraciones y comidas, con precio, plazas, camiseta y pagos a la vista, que se abren paso a paso al preparar la salida. Puede apuntarse gente de fuera.",
      "Rutas libres que proponen los socios y un mapa con las rutas abiertas de todos los clubes.",
      "Si lleváis más de diez días sin salida y no hay ninguna a la vista, a quien puede crearlas le llega un martes un correo para poner la próxima.",
      "«Prepara la salida»: al crearla, lo que falta (el punto en el mapa, la ruta, los papeles, las paradas, el cartel), paso a paso y saltando lo que no haga falta.",
      "«Peligros en la carretera»: gravilla, obras, aceite o animales marcados en el mapa por los socios, que se quitan solos en un día o tres.",
      "En cada salida, lo que dice la DGT cerca de la ruta (obras, cortes, accidentes, niebla) y los tramos de riesgo para motos por los que pasáis.",
      "Si llevas días sin entrar, algún jueves te llega «Lo que se mueve» con las próximas salidas, y sabe si ya vas.",
    ],
  },
  {
    tema: "El local y la convivencia",
    cosas: [
      "El material del club también está en «Perfil», junto a la sede, la nevera y las normas; y al abrir la sede, el aviso dice a qué hora se cierra sola.",
      "En «Lo que usa el club» encendéis solo lo que os sirve (sede, nevera, material, normas, buzón, cuotas); lo apagado no sale en ningún sitio.",
      "Sede: quien tiene llave la abre y la cierra de un toque, todos veis si está abierta con un aviso en la app, quién hay dentro y, si ponéis aforo, cuándo se llena. Si nadie la cierra, se cierra sola de madrugada.",
      "Nevera: tocas la foto de lo que coges (o escaneas el código en Android) y la app lleva lo que debe cada uno; la junta lo marca como pagado y sabe qué reponer.",
      "Normas con puntos en el carné: la junta apunta las faltas, los puntos vuelven al año, cada uno toca «Las he leído» y puede dar su versión.",
      "Buzón anónimo para escribir a la junta, o solo a la presidencia, sin que se sepa quién eres.",
    ],
  },
  {
    tema: "La gente",
    cosas: [
      "Quitar un pago apuntado, en las cuotas o en los inscritos, pregunta antes y te dice de quién es.",
      "El cuadro de «Mi taller» del inicio ya no dice «Vacío» si has subido algún papel de la moto, aunque aún no hayas apuntado fechas.",
      "En «Mi taller» guardas los papeles de cada moto (seguro, permiso de circulación, ficha técnica, ITV) en PDF o foto, solo para ti, y los tienes a un toque en «Tengo un problema en ruta».",
      "Si la junta te hace socio, te enteras: te sale en la campana, te llega al móvil y te mandamos un correo.",
      "Si el equipo de Jauría os escribe en el chat, sale con un escudo y «Equipo de Jauría» junto al nombre.",
      "Si eres simpatizante, donde algo es solo para socios tienes a mano «Quiero ser socio», para pedirlo con un toque.",
      "En el panel de la junta, cada invitación sin usar dice si la persona ya ha abierto el enlace o no.",
      "La verificación en dos pasos es cosa de cada uno (en «Perfil» → «Tu cuenta»), y si entras con Google no te pide el código.",
      "Si te hiciste la cuenta con Google, puedes ponerte también una contraseña, y borrar la cuenta sin que te pida ninguna.",
      "Entras con tu cuenta de Google, y la primera vez también te la crea desde la invitación o el enlace de tu club.",
      "Invitaciones por enlace, WhatsApp o QR, o un solo enlace para el grupo de WhatsApp y cada uno se hace su cuenta.",
      "Si ya tienes cuenta en Jauría, al pedir unirte a otro club o apuntarte a una salida abierta tus datos salen ya puestos.",
      "Ficha de cada uno con foto, mote y su garaje (hasta 6 motos), y cada uno elige si quiere salir en masculino o en femenino («Socia», «Presidenta»…). El teléfono, el contacto de emergencia y la matrícula, reservados.",
      "Chat del club, chat de la junta y dudas de cada salida, con reacciones y respuestas a un mensaje concreto.",
      "Encuestas, cuotas (el cuaderno del tesorero, con un recordatorio para todo el grupo sin nombres, o sin cuotas si no se cobran) y carné digital con QR.",
      "«Mi taller»: el cuaderno de cada moto y las fechas que vencen (ITV, seguro, revisión), con aviso y en colores según lo que falte. Solo lo ves tú.",
      "Tu perfil, tus logros y el chat, repasados: casillas más grandes que se aciertan con guantes finos.",
      "En «Cuentas», un importe, un día o un concepto equivocado se arregla con «Corregir este apunte», sin borrarlo ni volver a subir el ticket.",
      "Para clubes: descuentos en comercios, documentos (estatutos, actas, seguro; al subirlos se reconoce qué son por el nombre), las cuentas del club con la foto de cada ticket (las cuotas pagadas entran solas), listados a Excel y el resumen del año para la asamblea.",
      "«Tu cuenta», aparte del perfil: cambiar la contraseña, descargar tus datos, dejar el club o borrar la cuenta.",
      "«Descargar mis datos» en «Tu cuenta»: todo lo tuyo (Mi taller, salidas, puntos, motos, cuotas, mensajes, rutas guardadas, votos y hasta el uso que haces de la app) en hojas para Excel y en un archivo que leen otras apps.",
      "Reportar, bloquear y retirar lo que no debe estar.",
    ],
  },
  {
    tema: "Ranking",
    cosas: [
      "En enero, mientras la liga empieza de cero, sigues viendo cómo ha quedado el año anterior con su podio; y quien va empatado a puntos va en el mismo puesto en todas partes.",
      "Los escudos del Ranking llevan el lobo de Jauría en el color de tu rango y, según subes, ganan filete, pico, corona y alas.",
      "Tu rango en un anillo que se va llenando y tu racha de meses saliendo en cuadritos.",
      "En la racha, los meses de antes de entrar en el club salen vacíos: quien acaba de llegar no ve una fila de fallos.",
      "Puntos por salir a rodar, rangos de Cachorro a Leyenda, retos del mes y la liga de la temporada. Lo de rutas que se confirman solas tiene un tope de puntos al día, para que se gane rodando.",
      "Más de 40 logros como en un videojuego, algunos secretos y otros que ya no se podrán conseguir más adelante. Eliges 3 para tu vitrina.",
      "«Gana puntos ahora» te dice qué puedes hacer ya, y la app te avisa cuando adelantas a alguien (o te adelantan).",
      "Palmarés del club, la Liga de Clubes y la Liga de Grupos, la clasificación de toda Jauría (si quieres salir) y «Presume de rango» para enseñarlo por ahí.",
    ],
  },
  {
    tema: "En el móvil y en el ordenador",
    cosas: [
      "«Mi taller» te pregunta hasta cuándo valen la ITV, el seguro y el carné, de uno en uno y diciéndote dónde mirarlo. Con una sola fecha ya te avisa un mes antes.",
      "El modo en ruta, las guías y las fotos en grande se manejan también con teclado y con lector de pantalla.",
      "Cuando hay una versión nueva de la app de Android, te lo dice claro y, al actualizar, te enseña los tres pasos y en cuál vas, sin perder nada.",
      "Puedes pedir un código del móvil al entrar (verificación en dos pasos, en «Perfil» → «Tu cuenta»): si alguien se hace con tu contraseña, sin tu móvil no ve nada. Si entras con Google, no te lo pide: de eso se encarga Google.",
      "La app va más ligera: las pantallas se piden en cuanto pones el dedo en el menú, y la que acabas de ver sale al momento.",
      "En Android, el icono de la app es el lobo sobre fondo negro, y se pinta a juego si usas iconos del color del tema.",
      "Con la app de Android puedes compartir tu ubicación con el móvil bloqueado: antes de empezar te enseña la salida, el club y de quién es el enlace, y te pregunta.",
      "Si te roban la moto, en Mi taller tocas «Me la han robado» y sale un cartel con su foto, la matrícula y el bastidor para pasarlo por WhatsApp; con «La he recuperado» deja de verse.",
      "Jauría para Android como app para descargar, fuera de Google Play: se pasa por WhatsApp, y si hay versión nueva se actualiza desde dentro con un toque.",
      "Con la app de Android, la ubicación de la salida sigue mandándose con el móvil en el bolsillo (solo si la enciendes, y se para sola al acabar), atajos a Salidas, Chat y Peligros en el icono, y en «Cómo instalarla», «Por qué es segura».",
      "En el directo, si nadie tiene el papel de abrir, el aviso de «se ha quedado atrás» se mide desde quien lleva la salida: también salta en salidas pequeñas.",
      "Para clubes, el libro de actas (borrador, aprobada y el libro entero para imprimir) y el libro de socios, que lleva la app sola.",
      "Menos adornos: etiquetas como rótulos pequeños y avisos con una raya de color al margen en vez de cajas de colores.",
      "Salidas con otros clubes: quien organiza invita a otro club o grupo de Jauría y su gente se apunta desde «Salidas» → «Con otros clubes». Y una página pública con las concentraciones y eventos, mes a mes.",
      "Con el tema claro, los colores de rangos y logros se oscurecen para que se lean bien sobre el papel.",
      "Una cara nueva: arriba solo el escudo, el nombre y la campana; el menú de abajo más ligero; y las pantallas entran deslizando.",
      "Se instala como una app, con avisos de lo que tienes sin ver y el número en el icono.",
      "Cuando paro la app un rato para hacerle algo, sale el cuentavueltas de la moto al ralentí, te dice cuándo volvemos y se abre sola en cuanto está lista.",
      "En el mapa de clubes, cada club sale en su sede si la ha marcado en «Web del club».",
      "Claro u oscuro: como tengas el móvil o como elijas en «Perfil» → «Cómo se ve».",
      "Una cara sencilla y motera: asfalto, el dorsal con el día, los datos de cada salida como una hoja de ruta y las fotos de las rutas delante.",
      "Tema claro u oscuro: sigue al móvil o lo eliges tú en «Perfil». Las fotos y el carné siempre en oscuro.",
      "En el ordenador se ve a lo grande, con el menú a la izquierda y el color de tu club.",
      "Lo corto (pedir parada, avisar de un problema, reportar, compartir la salida) se abre en una ventana que sube desde abajo, al alcance del pulgar.",
      "Una cara sobria, de asfalto: lo importante grande y primero, y los datos de la salida como una hoja de ruta.",
      "Lo importante también llega por correo: invitación, bienvenida, salidas nuevas y un recordatorio la tarde antes, que avisa si va a llover o a soplar en la ruta. Tú eliges cuáles.",
      "En la salida a la que vas, desde el día antes, «Antes de salir»: el repaso de la moto y de lo que llevar, que mira tu Mi taller y el tiempo de la ruta.",
      "Quien lleva la salida tiene «El grupo en ruta»: quién ha llegado, quién no tiene señal, quién va lejos y quién está ya en casa, con botón para llamar.",
      "Si nadie lleva el papel de abrir, el aviso de quien se queda atrás se mide desde quien lleva la salida: vale también para las salidas pequeñas.",
      "Te llevas tus datos cuando quieras: «Descargar mis datos» en «Perfil» baja todo lo tuyo en hojas que abre Excel o Google Sheets.",
      "En Mi taller, el carné de conducir avisa antes de caducar, y el teléfono de la grúa del seguro sale en «Tengo un problema en ruta».",
      "Si llevas días sin entrar, algún jueves te llega «Lo que se mueve» con las próximas salidas, y sabe si ya vas a alguna.",
      "Carné de socio (o de socia, si lo eliges en «Perfil») en el móvil.",
      "Abre rápido aunque vayas con poca cobertura.",
      "Al crear una salida, si falta el punto de encuentro en el mapa, te lo pido: sin él no se puede abrir con «Estoy aquí».",
      "Avisos en la pantalla del móvil aunque tengas la app cerrada (Android y iPhone con Jauría instalada), juntos si llegan varios, y «Pantalla negra para el bolsillo» en el modo en ruta para seguir compartiendo la ubicación gastando menos.",
      "Ayuda con buscador, guías paso a paso y «Avisar de un problema», que me llega a mí.",
      "Gratis hasta el 30 de abril de 2027, y los precios a la vista desde el principio. Desde mayo, las salidas con su mapa, el chat, las fotos, los avisos, «Modo en ruta», el ranking y Mi taller siguen gratis para siempre; si no se paga el plan no se borra nada.",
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

/**
 * ¿Puede existir el laboratorio (usuarios de prueba y «Entrar como»)? Solo con la base de datos local o la del sitio de
 * pruebas: si algún día se monta el sitio real y se olvida NEXT_PUBLIC_ENTORNO, el laboratorio sigue cerrado.
 */
export function laboratorioPermitido(): boolean {
  if (entorno() === "real") return false;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return /127\.0\.0\.1|localhost/.test(base) || base.includes("xaqslurfikonzbesmyru.supabase.co");
}

export const NOMBRE_ENTORNO: Record<Entorno, string> = { local: "desarrollo", pruebas: "pruebas", real: "final" };

/** Los 7 primeros caracteres del commit publicado, si el alojamiento lo dice. */
// En Vercel lo pone Vercel; si publica GitHub (publicar.yml), va en COMMIT_PUBLICADO.
export const COMMIT = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.COMMIT_PUBLICADO || "").slice(0, 7) || null;
