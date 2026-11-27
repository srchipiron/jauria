// Novedades de Jauría: lo que se enseña en /novedades, que es pública. Solo las últimas versiones, contadas para quien
// usa la app (qué puede hacer de nuevo), sin detalles de cómo está hecha por dentro, de seguridad ni de la
// administración. Lo de antes se resume en `RESUMEN`, por temas y sin fechas: así nadie de fuera ve paso a paso cómo
// se ha ido construyendo. El historial completo está en git y en CLAUDE.md.
// Al cerrar cada tanda de cambios: añadir aquí una entrada arriba y poner el mismo número en `version` de package.json.
// Que no pase de tres entradas: lo que salga por abajo, si es algo que se nota, se pasa a `RESUMEN`.
// El primer elemento es la versión que se enseña al pie.

export type Novedad = {
  version: string;
  /** Día en que se cerró, AAAA-MM-DD. */
  fecha: string;
  titulo: string;
  cambios: string[];
};

export const NOVEDADES: Novedad[] = [
  {
    version: "0.41.2",
    fecha: "2026-11-27",
    titulo: "Más claro al apuntarse y al votar",
    cambios: [
      "Si una salida lleva inscripción, se va inscribiéndose: ya no hay a la vez «Me apunto» e «Inscribirme» con plazas distintas.",
      "La moto del día: cuántos votos lleva cada moto lo ves después de votar, para que votes la que te gustó y no la que va ganando.",
      "Al marcar el punto de encuentro, el mapa empieza en la zona de tu club en vez de en media España.",
      "Las cuotas ya no cuentan a los simpatizantes, y los botones de guardar los avisos dicen claro qué guardan.",
    ],
  },
  {
    version: "0.41.1",
    fecha: "2026-11-26",
    titulo: "A lo grande en el ordenador, y repaso a fondo",
    cambios: [
      "Hemos probado la app como cada uno (presidente, junta, jefe de ruta, socio, aspirante, simpatizante y en un grupo de amigos) y arreglado lo que fallaba: por ejemplo, ya se guarda bien qué correos quieres recibir.",
      "En los grupos de amigos se habla siempre de grupo y miembros, también en los rótulos de cada persona; y al dejar un club o grupo sale una despedida clara.",
      "En el ordenador, Jauría aprovecha toda la pantalla: el inicio, La Manada y el panel de la junta van en dos columnas, y las salidas y los socios en rejilla.",
      "La salida se ve más grande, con el mapa más alto y quién va en fichas; el calendario enseña el nombre de cada salida en su día.",
      "Menú de la izquierda más claro, con el color de tu club, y que cabe entero en pantallas pequeñas de portátil.",
    ],
  },
  {
    version: "0.40.0",
    fecha: "2026-11-26",
    titulo: "Más cuidada en el móvil",
    cambios: [
      "Salidas, calendario, socios, La Manada, avisos y el panel se ven más claros en el móvil: nada se sale de la pantalla, los nombres y las motos caben enteros y los botones son más fáciles de acertar.",
      "Los correos de salidas llevan el cartel de la salida, quién va (con sus iniciales) y «Añadir a mi calendario», y al pie las redes de tu club.",
      "Si alguien borra un mensaje del chat, ahora desaparece también en la pantalla de los demás aunque fuera el último.",
    ],
  },
];

/** Lo que ya trae Jauría, por temas. Sin fechas ni versiones. */
export const RESUMEN: { tema: string; cosas: string[] }[] = [
  {
    tema: "El club, a la vista",
    cosas: [
      "Web pública del club con su logo, foto de portada, color, textos, contacto y redes.",
      "La web, a vuestro gusto: qué secciones salen y en qué orden, apartados propios, galería de fotos y «Dónde estamos» con mapa.",
      "Jauría tiene imagen propia: el lobo. Síguenos en Instagram: @jauriamoto.",
      "Noticias con fotos, públicas o solo para socios, con «Lo he leído» y comentarios.",
      "Para motoclubes con junta y cargos, y para grupos de amigos que salen juntos.",
      "«Pon en marcha tu club»: los primeros pasos, cada uno con su botón, para que un club nuevo arranque en un rato.",
    ],
  },
  {
    tema: "Salidas",
    cosas: [
      "«Me apunto», «Me interesa», plazas, quién va y quién organiza.",
      "Punto de encuentro y ruta en el mapa, GPX para el GPS y botones para llegar con Google Maps, Waze o Apple Maps.",
      "Datos prácticos: dónde se come, qué cuesta, dónde se reposta, dificultad y qué llevar.",
      "Cartel, galería de fotos, la moto del día, pasar lista y «Estoy aquí» al llegar.",
      "Ubicación en directo durante la salida, para quien quiera compartirla: cada uno se mueve con su cara sobre la ruta y al tocarlo ves quién es y dónde está.",
      "Radio de la ruta: mantén pulsado, habla y a los que van les suena al momento (también con guantes, un toque para empezar y otro para mandar).",
      "Radio del grupo con una llamada de WhatsApp (o Zello): sigue con el móvil bloqueado y suena por el intercomunicador, gratis.",
      "Calendario del club, añadir a tu calendario y avisar por WhatsApp.",
      "Inscripciones a concentraciones y eventos (precio, plazas, camiseta y comida), también para gente de fuera, con los pagos a la vista.",
      "«Tengo un problema en ruta»: avisa con tu ubicación y deja a mano llamar a quien organiza y al 112.",
      "Rutas libres propuestas por los socios y rutas abiertas de todos los clubes en un mapa.",
    ],
  },
  {
    tema: "La gente del club",
    cosas: [
      "Invitaciones por enlace, WhatsApp o QR, y «Quiero unirme» desde la web.",
      "Entrada abierta: un solo enlace para el grupo de WhatsApp y cada uno se crea su cuenta, sin invitar uno a uno.",
      "Para grupos de amigos, sin cuotas ni junta: se habla de miembros y de quien lo lleva.",
      "Directorio con ficha de cada uno, foto, moto y mote; teléfono y contacto de emergencia reservados.",
      "Chat del club, chat de la junta y dudas de cada salida.",
      "Encuestas de hasta 12 opciones (se pueden añadir más mientras siga abierta), cuotas (el cuaderno del tesorero) y carné digital con QR.",
      "Denunciar, bloquear y retirar lo que no debe estar.",
      "Para clubes: comercios amigos con descuento enseñando el carné, documentos (estatutos, actas, seguro), socios y cuotas a Excel, y el resumen del año para la asamblea.",
    ],
  },
  {
    tema: "La Manada",
    cosas: [
      "Puntos por salir a rodar, rangos de Cachorro a Leyenda, insignias, retos del mes y liga de la temporada.",
      "Palmarés del club, Liga de clubes y «Presume de rango» para compartirlo.",
    ],
  },
  {
    tema: "En el móvil",
    cosas: [
      "Se instala como una app, con avisos de lo que hay sin ver y el número en el icono.",
      "Lo importante también por correo, con la cara de tu club: invitación, bienvenida, salidas nuevas y canceladas y un recordatorio la tarde antes. Tú eliges cuáles te llegan.",
      "Sin cobertura, la app enseña su propia pantalla con «Volver a intentarlo».",
      "Carné holográfico que brilla al mover el móvil.",
      "«Ayudar a mejorar Jauría»: la app apunta qué pantallas se usan y qué falla (nunca mensajes, fotos ni dónde estás). Se apaga en Perfil.",
      "Ligera: las fotos cargan en su tamaño justo y el chat y los avisos gastan poca batería.",
      "Ayuda con buscador y «Avisar de un problema».",
      "Gratis hasta el 30 de abril de 2027, con los precios a la vista desde el principio.",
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
