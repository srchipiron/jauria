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
    version: "0.46.2",
    fecha: "2026-11-28",
    titulo: "Menos sustos y textos más cuidados",
    cambios: [
      "Antes de cancelar una salida, borrar una encuesta, quitar la radio, cambiar entre club y grupo o nombrar a otra persona al frente, la app pregunta si estás seguro.",
      "Si abres un enlace de la app sin haber entrado, después de entrar te lleva a esa pantalla y no al inicio.",
      "Los teléfonos se comprueban al escribirlos, para que los botones de llamar y de WhatsApp funcionen siempre.",
      "Si un fichero pesa demasiado, se avisa antes de enviarlo. Y ya no se puede invitar por correo a quien ya está dentro.",
      "Textos corregidos: «1 punto», «1 mes seguido», distancias en kilómetros.",
    ],
  },
  {
    version: "0.46.1",
    fecha: "2026-11-28",
    titulo: "Puntos más justos en los grupos",
    cambios: [
      "En un grupo, una salida propuesta por un miembro da puntos si se propone con al menos un día de antelación. Las de última hora se pueden hacer igual, pero no puntúan.",
      "Al pasar lista, solo quien organiza las salidas añade a quien vino sin apuntarse.",
      "En «Web del club», Instagram y Facebook se pueden escribir solo con el nombre (por ejemplo, @miclub).",
      "Un texto larguísimo sin espacios ya no descoloca ninguna pantalla.",
    ],
  },
  {
    version: "0.46.0",
    fecha: "2026-11-27",
    titulo: "Fotos más nítidas y a pantalla completa",
    cambios: [
      "Toca cualquier foto (galería de una salida, noticias, carteles, la web del club, la moto de un compañero) y se abre a pantalla completa. Pasa de una a otra con el dedo; desde ahí puedes compartirla o guardarla.",
      "Las fotos que subas a partir de ahora se guardan con más calidad: se ven nítidas también en tabletas y ordenadores.",
      "Si algo falla al cargar una pantalla, sale un aviso en español con «Reintentar».",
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
      "Radio del grupo con una llamada de WhatsApp (o Zello) o un grupo de BT Talk: sigue con el móvil bloqueado y suena por el intercomunicador.",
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
      "En el ordenador, a lo grande: dos columnas, rejillas y el menú a la izquierda con el color de tu club.",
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
