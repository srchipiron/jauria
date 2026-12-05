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
    version: "0.64.4",
    fecha: "2026-12-05",
    titulo: "Modo en ruta y la salida como imagen",
    cambios: [
      "El día de la salida, si vas, en la salida sale «Modo en ruta»: la pantalla entera para cuatro botones enormes que se aciertan con guantes y el móvil en el manillar. «Estoy aquí», «Pedir parada», llamar a quien organiza (si enseña su teléfono) y el mapa en directo. La pantalla no se apaga mientras lo tengas abierto y cada toque vibra un poco.",
      "Cada salida se puede compartir como una imagen para WhatsApp o historias: la ruta dibujada, el nombre, la fecha, los km y la web del club. Si la salida es solo para el club, la imagen no lleva el punto de encuentro ni quién va.",
      "Y cuando termina: «Hicimos 180 km con 12 moteros», para presumir de ruta.",
    ],
    nota: "Con guantes no hay quien acierte un botón normal, y en los grupos de WhatsApp una foto con la ruta llama mucho más que un enlace. Las dos cosas me las pedía el cuerpo cada domingo.",
  },
  {
    version: "0.64.1",
    fecha: "2026-12-05",
    titulo: "El chat, como los de siempre",
    cambios: [
      "Mantén pulsado un mensaje y reacciona con 👍 🔥 😂 ❤️ 🏍️ o 👏, o respóndele citándolo. Las reacciones salen debajo con su número; para quitar la tuya, tócala.",
      "Los mensajes seguidos de la misma persona van juntos, con su nombre una sola vez, y los días se separan con «Hoy», «Ayer» o la fecha.",
      "Si alguien pega el enlace de una salida, sale su tarjeta con el día y el nombre, y con un toque vas a ella.",
      "Cuando alguien está escribiendo, lo veis debajo de los mensajes.",
    ],
    nota: "Es con lo que todos nos comparamos: el chat de toda la vida. Ahora un «🔥» vale más que diez «ok».",
  },
  {
    version: "0.64.0",
    fecha: "2026-12-05",
    titulo: "Jauría estrena cara (primera parte)",
    cambios: [
      "Arriba ya solo están el escudo y el nombre del club, y la campana de avisos: queda más sitio para lo que vienes a ver. Claro u oscuro y la ayuda siguen a un toque, en «Perfil».",
      "El menú de abajo es más ligero: la pantalla en la que estás se marca en el color del club, sin el bloque macizo de antes.",
      "Los títulos de cada apartado se leen más tranquilos; la letra gorda de Jauría se queda para lo importante.",
      "Al cambiar de pantalla entra deslizando, y en Android el móvil vibra un poco cuando algo sale bien. Con la app instalada, tira hacia abajo desde arriba del todo para ver lo último.",
    ],
    nota: "Le he dado una vuelta al diseño de toda la app con lo que se lleva ahora, sin brillos ni adornos. Esta es la primera parte: en los próximos días cambian Inicio, las salidas, el chat, La Manada y Mi taller.",
  },

];

/** Lo que ya trae Jauría, por temas. Sin fechas ni versiones. */
export const RESUMEN: { tema: string; cosas: string[] }[] = [
  {
    tema: "Tu club, a la vista",
    cosas: [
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
      "Las fotos de fondo y las tarjetas de salida usan una versión ligera del cartel: se nota con poca cobertura.",
      "«Me apunto», «Me interesa», plazas, lista de espera, quién va y quién organiza. Al apuntarte ves con quién vas.",
      "Mientras rodáis, «Pedir parada» (gasolina, descansar, baño, comer) avisa a los que vais sin alarmar a nadie.",
      "El día se elige en un calendario, con «Hoy», «Mañana» y el fin de semana a un toque.",
      "Punto de encuentro y ruta en un mapa de España propio, con los colores de Jauría, claro u oscuro, GPX para el GPS y botones para llegar con Google Maps, Waze o Apple Maps.",
      "Datos prácticos: dónde se come, qué cuesta, dónde se reposta, dificultad y qué llevar.",
      "Cartel, galería de fotos, la moto del día, «Estoy aquí» al llegar y «Ya estoy en casa» al volver.",
      "Ubicación en directo durante la ruta, para quien quiera compartirla: cada uno con su cara sobre el mapa.",
      "Hablar en ruta: mensajes de voz (mantén pulsado y habla, también con guantes) y una llamada del grupo por WhatsApp, Zello o BT Talk, que sigue con el móvil bloqueado.",
      "«Tengo un problema en ruta»: avisa con tu ubicación y deja a mano la llamada a quien organiza y al 112.",
      "Inscripciones para concentraciones y comidas, con precio, plazas, camiseta y pagos a la vista. Puede apuntarse gente de fuera.",
      "Rutas libres que proponen los socios y un mapa con las rutas abiertas de todos los clubes.",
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
      "«Mi taller»: el cuaderno de cada moto y las fechas que vencen (ITV, seguro, revisión), con aviso. Solo lo ves tú.",
      "Para clubes: comercios amigos con descuento, documentos (estatutos, actas, seguro; al subirlos se reconoce qué son por el nombre), listados a Excel y el resumen del año para la asamblea.",
      "Reportar, bloquear y retirar lo que no debe estar.",
    ],
  },
  {
    tema: "La Manada",
    cosas: [
      "Puntos por salir a rodar, rangos de Cachorro a Leyenda, retos del mes y la liga de la temporada. Lo de rutas que se confirman solas tiene un tope de puntos al día, para que se gane rodando.",
      "Más de 40 logros como en un videojuego, algunos secretos y otros que ya no se podrán conseguir más adelante. Eliges 3 para tu vitrina.",
      "«Gana puntos ahora» te dice qué puedes hacer ya, y la app te avisa cuando adelantas a alguien (o te adelantan).",
      "Palmarés del club, la Liga de Clubes y la Liga de Grupos, la clasificación de toda Jauría (si quieres salir) y «Presume de rango» para enseñarlo por ahí.",
    ],
  },
  {
    tema: "En el móvil y en el ordenador",
    cosas: [
      "Se instala como una app, con avisos de lo que tienes sin ver y el número en el icono.",
      "En el mapa de clubes, cada club sale en su sede si la ha marcado en «Web del club».",
      "Claro u oscuro: como tengas el móvil o como elijas en «Perfil» → «Cómo se ve».",
      "Una cara sencilla y motera: asfalto, el dorsal con el día, los datos de cada salida como una hoja de ruta y las fotos de las rutas delante.",
      "Tema claro u oscuro: sigue al móvil o lo eliges tú en «Perfil». Las fotos y el carné siempre en oscuro.",
      "En el ordenador se ve a lo grande, con el menú a la izquierda y el color de tu club.",
      "Una cara sobria, de asfalto: lo importante grande y primero, y los datos de la salida como una hoja de ruta.",
      "Lo importante también llega por correo: invitación, bienvenida, salidas nuevas y un recordatorio la tarde antes. Tú eliges cuáles.",
      "Si llevas días sin entrar, algún jueves te llega «Lo que se mueve» con las próximas salidas, y sabe si ya vas a alguna.",
      "Carné de socio (o de socia, si lo eliges en «Perfil») en el móvil, y una pantalla de «En boxes» con un juego de carretera por Almería (con su sonido de motor) mientras actualizo.",
      "Abre rápido aunque vayas con poca cobertura.",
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
