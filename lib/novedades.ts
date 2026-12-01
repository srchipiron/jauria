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
    version: "0.60.6",
    fecha: "2026-12-01",
    titulo: "Más justo y más claro",
    cambios: [
      "Salidas con inscripción: un solo cupo. Si la salida tiene 30 plazas, no se inscriben 31, contando a quien ya va y a los acompañantes.",
      "A la junta solo la nombra la presidencia: así decide quién ve los teléfonos y los contactos de emergencia.",
      "La Liga de clubes y grupos cuenta solo las salidas creadas por quien organiza, y «Tengo un problema en ruta» avisa de que tu ubicación la verá todo el club.",
    ],
  },
  {
    version: "0.60.5",
    fecha: "2026-12-01",
    titulo: "Repaso completo de la app",
    cambios: [
      "Las cuotas entienden los importes como se escriben aquí: «1.200» son mil doscientos euros y «40,50 €», cuarenta con cincuenta.",
      "En un club sin cuotas, el carné que se comprueba con el QR ya no habla de cuotas pendientes.",
      "Textos más claros: los logros valen igual para un grupo, y el aviso de quien no está en un club ya no da por hecho que lo dejó.",
    ],
  },
  {
    version: "0.60.4",
    fecha: "2026-12-01",
    titulo: "La sede, en su sitio",
    cambios: [
      "En la web del club, el mapa de «Dónde estamos» marca la sede como «Sede» (y no como punto de encuentro).",
      "«Dónde estamos» es opcional: si el club no tiene sede, se deja vacío y no sale.",
    ],
  },
];

/** Lo que ya trae Jauría, por temas. Sin fechas ni versiones. */
export const RESUMEN: { tema: string; cosas: string[] }[] = [
  {
    tema: "El club, a la vista",
    cosas: [
      "Tu garaje: hasta 6 motos por persona, cada una con su nombre, su tipo y su foto, y una principal que sale junto a tu nombre.",
      "La matrícula de cada moto, opcional y privada: solo la ves tú y quien organiza las salidas a las que vas.",
      "«Corregir» los apuntes de «Mi taller», el simpatizante se inscribe en las salidas abiertas y los grupos con papeles claros («Lo lleva», «Ayuda a llevarlo», «Guía de ruta»).",
      "Lista de espera en las salidas completas, avisos de gente nueva para quien lleva el club y, en «Mi taller», «Hecha: renovar» y «Corregir».",
      "«Mi taller»: el cuaderno de cada moto (lo que le haces, cuánto cuesta) y las fechas que vencen, con aviso un mes antes. Privado: solo lo ves tú.",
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
      "«Me apunto», «Me interesa», plazas, quién va y quién organiza; al apuntarte ves con quién vas y los puntos que te llevarás.",
      "Punto de encuentro y ruta en el mapa, GPX para el GPS y botones para llegar con Google Maps, Waze o Apple Maps.",
      "Mapas oscuros a juego con la app y a pantalla completa, con la salida, la llegada y los kilómetros de la ruta, cada persona con su cara en el directo y cada club con su logo.",
      "Datos prácticos: dónde se come, qué cuesta, dónde se reposta, dificultad y qué llevar.",
      "Cartel, galería de fotos, la moto del día, pasar lista y «Estoy aquí» al llegar.",
      "El día de la salida se elige en un calendario, con «Este sábado» y «Este domingo» a un toque.",
      "Quien crea una salida queda apuntado aunque sea solo para otros tipos de moto, y las salidas pasadas ya no dicen cuántas plazas quedan.",
      "En la ficha de cada compañero, cuántas veces habéis rodado juntos; La Manada en pestañas; caras de quién va en las salidas y celebraciones al conseguir algo.",
      "Si te pasan el enlace de una salida solo para socios y no lo eres, la app te lo explica; textos que valen para todo el mundo y «Hoy» y «Mañana» en el calendario de la salida.",
      "La Manada te dice qué puedes hacer ya para ganar puntos, con insignias que llevan su barra, el podio de la temporada y aviso cuando adelantas a alguien en la liga.",
      "Chat con respuestas a un mensaje concreto, envío al momento y «↓ mensajes nuevos» si lees más arriba; y «En boxes», con cuentavueltas y sonido de motor, mientras actualizamos.",
      "Ubicación en directo durante la salida, para quien quiera compartirla: cada uno se mueve con su cara sobre la ruta y al tocarlo ves quién es y dónde está.",
      "Radio de la ruta: mantén pulsado, habla y a los que van les suena al momento (también con guantes, un toque para empezar y otro para mandar).",
      "Radio del grupo con una llamada de WhatsApp (o Zello) o un grupo de BT Talk: sigue con el móvil bloqueado y suena por el intercomunicador.",
      "Calendario del club, añadir a tu calendario y avisar por WhatsApp; al crear una salida, el día se elige en un calendario con «Hoy», «Mañana» y el fin de semana a un toque.",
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
      "Más de 40 logros como en un videojuego (bronce, plata, oro, diamante, secretos, exclusivos y únicos) y tu vitrina de 3 en la ficha.",
      "La Manada en pestañas, celebraciones al conseguir algo y, en la ficha de cada compañero, su rango y cuántas veces habéis rodado juntos.",
      "«Gana puntos ahora» te dice qué puedes hacer ya y cuánto te da; insignias con su barra, podio de la temporada y aviso cuando adelantas a alguien (o te adelantan).",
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
