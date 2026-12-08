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
    version: "0.74.0",
    fecha: "2026-12-08",
    titulo: "Crear una salida, de una vez",
    cambios: [
      "Al crear una salida pones en la misma pantalla el punto de encuentro en el mapa, la ruta en GPX y las paradas. Ya no hay que crearla y luego volver a «Editar» para lo importante.",
      "Debajo del punto de encuentro salen los sitios donde más soléis quedar: un toque y se pone el nombre y el punto en el mapa a la vez.",
      "Dónde se desayuna, se come o se reposta va en las paradas, con su km y el sitio. Si hay ruta, la salida calcula a qué hora llegáis a cada una.",
      "Los dibujos de los tipos de moto son nuevos: cada uno se distingue de un vistazo, y elegir para qué motos es una salida ocupa la mitad.",
    ],
    nota: "Casi siempre quedamos en los mismos dos o tres sitios, y escribir el nombre y buscarlo en el mapa cada vez era lo más pesado de montar una salida.",
  },
  {
    version: "0.73.3",
    fecha: "2026-12-08",
    titulo: "Botones más parejos",
    cambios: [
      "Los botones de al lado (añadir al calendario, compartir, editar…) son todos iguales, en claro y en oscuro. Antes unos salían blancos y otros grises, uno detrás de otro.",
      "El botón naranja ya no lleva esa raya gris por debajo en el modo claro: el canto es del mismo color, un poco más oscuro.",
      "En la ficha de la salida, arriba de las caras pone solo cuántos vais; las plazas que quedan, una sola vez, en los datos. Y «Google Maps», «Waze» y «Apple Maps» caben sin apretarse en un móvil pequeño.",
    ],
  },
  {
    version: "0.73.0",
    fecha: "2026-12-08",
    titulo: "La app de Android ya no es solo la web",
    cambios: [
      "Con la app de Android, «Compartir mi ubicación» en una salida ya sigue mandándola aunque guardes el móvil en el bolsillo o cambies a otra app. Arriba ves un aviso fijo con «Parar».",
      "Se para sola cuando acaba la salida o pulsas «Ya estoy en casa». Solo si lo enciendes tú, y solo durante esa salida.",
      "Manteniendo pulsado el icono de Jauría tienes atajos a Salidas, Chat y Peligros.",
      "Si usas Jauría en Android sin la app, te lo digo donde se nota (en los avisos y al compartir la ubicación), con el botón para instalarla. Y en «Cómo instalarla» está «Por qué es segura»: qué permisos pide y para qué, que no lleva publicidad ni rastreadores, que la monta GitHub con nuestro código, que es público, y la huella de su firma para quien quiera comprobarlo.",
    ],
    nota: "Hasta ahora, si bloqueabas el móvil, dejabas de salir en el mapa, y en ruta nadie va mirando la pantalla. Es lo primero que la web sola no podía hacer, y también lo que hará falta para subirla a Google Play. Sé que da cosa instalar algo que el móvil llama «desconocido»: por eso lo he puesto todo a la vista.",
  },
];

/** Lo que ya trae Jauría, por temas. Sin fechas ni versiones. */
export const RESUMEN: { tema: string; cosas: string[] }[] = [
  {
    tema: "Tu club, a la vista",
    cosas: [
      "Si estás en varios clubes o grupos, cambias de uno a otro tocando su nombre arriba, y en «Inicio» ves las salidas de los demás.",
      "Una web para el club, con su logo, su foto, su color, sus textos y sus redes. Cada club elige qué secciones salen y en qué orden, y puede añadir galería, apartados propios y «Dónde estamos» con mapa. O ser privado: solo lo veis los de dentro.",
      "Noticias con fotos, para todo el mundo o solo para socios, con «Lo he leído» y comentarios.",
      "Vale para motoclubes con junta y cargos y para grupos de amigos que salen juntos, sin papeleo.",
      "Si no hay ninguna salida abierta, la web dice qué día y a qué hora soléis salir y cuántas salidas lleváis en seis meses.",
      "«Pon en marcha tu club»: los primeros pasos, cada uno con su botón, para arrancar en un rato.",
      "El lobo es nuestro. Estamos en Instagram como @jauriamoto.",
    ],
  },
  {
    tema: "Salidas",
    cosas: [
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
      "Inscripciones para concentraciones y comidas, con precio, plazas, camiseta y pagos a la vista. Puede apuntarse gente de fuera.",
      "Rutas libres que proponen los socios y un mapa con las rutas abiertas de todos los clubes.",
      "«Prepara la salida»: al crearla, lo que falta (el punto en el mapa, la ruta, los papeles, las paradas, el cartel), paso a paso y saltando lo que no haga falta.",
      "«Peligros en la carretera»: gravilla, obras, aceite o animales marcados en el mapa por los socios, que se quitan solos en un día o tres.",
      "En cada salida, lo que dice la DGT cerca de la ruta (obras, cortes, accidentes, niebla) y los tramos de riesgo para motos por los que pasáis.",
      "Si llevas días sin entrar, algún jueves te llega «Lo que se mueve» con las próximas salidas, y sabe si ya vas.",
    ],
  },
  {
    tema: "La gente",
    cosas: [
      "Si eres simpatizante, donde algo es solo para socios tienes a mano «Quiero ser socio», para pedirlo con un toque.",
      "Invitaciones por enlace, WhatsApp o QR, o un solo enlace para el grupo de WhatsApp y cada uno se hace su cuenta.",
      "Ficha de cada uno con foto, mote y su garaje (hasta 6 motos), y cada uno elige si quiere salir en masculino o en femenino («Socia», «Presidenta»…). El teléfono, el contacto de emergencia y la matrícula, reservados.",
      "Chat del club, chat de la junta y dudas de cada salida, con reacciones y respuestas a un mensaje concreto.",
      "Encuestas, cuotas (el cuaderno del tesorero, con un recordatorio para todo el grupo sin nombres, o sin cuotas si no se cobran) y carné digital con QR.",
      "«Mi taller»: el cuaderno de cada moto y las fechas que vencen (ITV, seguro, revisión), con aviso y en colores según lo que falte. Solo lo ves tú.",
      "Tu perfil, tus logros y el chat, repasados: casillas más grandes que se aciertan con guantes finos.",
      "Para clubes: descuentos en comercios, documentos (estatutos, actas, seguro; al subirlos se reconoce qué son por el nombre), las cuentas del club con la foto de cada ticket (las cuotas pagadas entran solas), listados a Excel y el resumen del año para la asamblea.",
      "«Tu cuenta», aparte del perfil: cambiar la contraseña, descargar tus datos, dejar el club o borrar la cuenta.",
      "«Descargar mis datos» en «Tu cuenta»: todo lo tuyo (Mi taller, salidas, puntos, motos, cuotas, mensajes) en hojas para Excel y en un archivo que leen otras apps.",
      "Reportar, bloquear y retirar lo que no debe estar.",
    ],
  },
  {
    tema: "Ranking",
    cosas: [
      "Tu rango en un anillo que se va llenando y tu racha de meses saliendo en cuadritos.",
      "Puntos por salir a rodar, rangos de Cachorro a Leyenda, retos del mes y la liga de la temporada. Lo de rutas que se confirman solas tiene un tope de puntos al día, para que se gane rodando.",
      "Más de 40 logros como en un videojuego, algunos secretos y otros que ya no se podrán conseguir más adelante. Eliges 3 para tu vitrina.",
      "«Gana puntos ahora» te dice qué puedes hacer ya, y la app te avisa cuando adelantas a alguien (o te adelantan).",
      "Palmarés del club, la Liga de Clubes y la Liga de Grupos, la clasificación de toda Jauría (si quieres salir) y «Presume de rango» para enseñarlo por ahí.",
    ],
  },
  {
    tema: "En el móvil y en el ordenador",
    cosas: [
      "Si te roban la moto, en Mi taller tocas «Me la han robado» y sale un cartel con su foto, la matrícula y el bastidor para pasarlo por WhatsApp; con «La he recuperado» deja de verse.",
      "Jauría para Android como app para descargar, fuera de Google Play: se pasa por WhatsApp, y si hay versión nueva se actualiza desde dentro con un toque.",
      "En el directo, si nadie tiene el papel de abrir, el aviso de «se ha quedado atrás» se mide desde quien lleva la salida: también salta en salidas pequeñas.",
      "Para clubes, el libro de actas (borrador, aprobada y el libro entero para imprimir) y el libro de socios, que lleva la app sola.",
      "Menos adornos: etiquetas como rótulos pequeños y avisos con una raya de color al margen en vez de cajas de colores.",
      "Salidas con otros clubes: quien organiza invita a otro club o grupo de Jauría y su gente se apunta desde «Salidas» → «Con otros clubes». Y una página pública con las concentraciones y eventos, mes a mes.",
      "Con el tema claro, los colores de rangos y logros se oscurecen para que se lean bien sobre el papel.",
      "Una cara nueva: arriba solo el escudo, el nombre y la campana; el menú de abajo más ligero; y las pantallas entran deslizando.",
      "Se instala como una app, con avisos de lo que tienes sin ver y el número en el icono.",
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
      "Gratis hasta el 30 de abril de 2027, y los precios a la vista desde el principio.",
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
