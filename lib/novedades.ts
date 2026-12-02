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
    version: "0.61.1",
    fecha: "2026-12-02",
    titulo: "Pedir parada",
    cambios: [
      "En la salida, mientras rodáis, hay un botón nuevo: «Pedir parada». Tocas el motivo (gasolina, descansar, baño, beber o comer) y les llega el aviso a los que vais, en las dudas de la salida.",
      "Para la junta: el Excel de cuotas ya no mete a los simpatizantes, que no pagan, igual que la pantalla de cuotas.",
      "En las noticias, «La han leído 5 de 12» ya no te cuenta a ti si la has escrito tú.",
      "Anular una invitación ahora pregunta antes, para que no se te vaya el dedo.",
    ],
    nota: "Lo de pedir parada viene de las veces que he ido en reserva detrás del grupo sin manera de decirlo. No es una emergencia, así que no pide tu ubicación ni asusta a nadie: solo avisa.",
  },
  {
    version: "0.61.0",
    fecha: "2026-12-02",
    titulo: "Menos adorno, más carretera",
    cambios: [
      "La portada, la web de cada club, el inicio y la salida tienen otra cara: menos cajitas, menos brillos y menos iconos, y lo importante más grande y primero.",
      "Los datos de una salida se leen ahora como una hoja de ruta: cuándo, dónde, plazas y quién organiza, cada cosa en su renglón.",
      "Las tarjetas de las salidas dicen la hora y el sitio de corrido, como lo dirías tú, y debajo cuántos vais y los kilómetros.",
      "En el inicio, lo de abajo (encuestas, carné, taller, calendario…) es una lista corta en dos columnas en vez de nueve botones gordos.",
    ],
    nota: "Quería que Jauría se pareciera más a nosotros y menos a una plantilla: asfalto, el dorsal con el día y las fotos de las rutas delante. Le he quitado purpurina. Si echáis algo de menos, me lo decís.",
  },
  {
    version: "0.60.7",
    fecha: "2026-12-01",
    titulo: "Que nadie se cuele",
    cambios: [
      "En las salidas con inscripción ya hay un solo cupo. Si caben 30, entran 30, contando a los que ya iban y a sus acompañantes. Antes se podía colar alguno de más.",
      "A la junta solo la nombra quien preside. La junta ve teléfonos y contactos de emergencia, y eso lo tiene que decidir alguien.",
      "La Liga entre clubes solo cuenta las salidas que monta quien organiza. Así nadie sube puestos desde el sofá.",
      "Al pulsar «Tengo un problema en ruta» la app te avisa de que tu ubicación la va a ver todo el club. Si te quedas tirado es justo lo que quieres, pero mejor saberlo.",
    ],
    nota: "Lo del cupo lo dejé listo pensando en las comidas de Navidad que se vienen: a 40 € el cubierto, no es plan de que aparezcan dos de más.",
  },
];

/** Lo que ya trae Jauría, por temas. Sin fechas ni versiones. */
export const RESUMEN: { tema: string; cosas: string[] }[] = [
  {
    tema: "Tu club, a la vista",
    cosas: [
      "Una web para el club, con su logo, su foto, su color, sus textos y sus redes. Cada club elige qué secciones salen y en qué orden, y puede añadir galería, apartados propios y «Dónde estamos» con mapa.",
      "Noticias con fotos, para todo el mundo o solo para socios, con «Lo he leído» y comentarios.",
      "Vale para motoclubes con junta y cargos y para grupos de amigos que salen juntos, sin papeleo.",
      "«Pon en marcha tu club»: los primeros pasos, cada uno con su botón, para arrancar en un rato.",
      "El lobo es nuestro. Estamos en Instagram como @jauriamoto.",
    ],
  },
  {
    tema: "Salidas",
    cosas: [
      "«Me apunto», «Me interesa», plazas, lista de espera, quién va y quién organiza. Al apuntarte ves con quién vas.",
      "El día se elige en un calendario, con «Hoy», «Mañana» y el fin de semana a un toque.",
      "Punto de encuentro y ruta en el mapa, GPX para el GPS y botones para llegar con Google Maps, Waze o Apple Maps.",
      "Datos prácticos: dónde se come, qué cuesta, dónde se reposta, dificultad y qué llevar.",
      "Cartel, galería de fotos, la moto del día, «Estoy aquí» al llegar y «Ya estoy en casa» al volver.",
      "Ubicación en directo durante la ruta, para quien quiera compartirla: cada uno con su cara sobre el mapa.",
      "Radio de la ruta (mantén pulsado y habla, también con guantes) y radio del grupo por WhatsApp, Zello o BT Talk, que sigue con el móvil bloqueado.",
      "«Tengo un problema en ruta»: avisa con tu ubicación y deja a mano la llamada a quien organiza y al 112.",
      "Inscripciones para concentraciones y comidas, con precio, plazas, camiseta y pagos a la vista. Puede apuntarse gente de fuera.",
      "Rutas libres que proponen los socios y un mapa con las rutas abiertas de todos los clubes.",
    ],
  },
  {
    tema: "La gente",
    cosas: [
      "Invitaciones por enlace, WhatsApp o QR, o un solo enlace para el grupo de WhatsApp y cada uno se hace su cuenta.",
      "Ficha de cada uno con foto, mote y su garaje (hasta 6 motos). El teléfono, el contacto de emergencia y la matrícula, reservados.",
      "Chat del club, chat de la junta y dudas de cada salida, con respuestas a un mensaje concreto.",
      "Encuestas, cuotas (el cuaderno del tesorero, o sin cuotas si no se cobran) y carné digital con QR.",
      "«Mi taller»: el cuaderno de cada moto y las fechas que vencen (ITV, seguro, revisión), con aviso. Solo lo ves tú.",
      "Para clubes: comercios amigos con descuento, documentos (estatutos, actas, seguro), listados a Excel y el resumen del año para la asamblea.",
      "Denunciar, bloquear y retirar lo que no debe estar.",
    ],
  },
  {
    tema: "La Manada",
    cosas: [
      "Puntos por salir a rodar, rangos de Cachorro a Leyenda, retos del mes y la liga de la temporada.",
      "Más de 40 logros como en un videojuego, algunos secretos y otros que ya no se podrán conseguir más adelante. Eliges 3 para tu vitrina.",
      "«Gana puntos ahora» te dice qué puedes hacer ya, y la app te avisa cuando adelantas a alguien (o te adelantan).",
      "Palmarés del club, Liga de clubes y «Presume de rango» para enseñarlo por ahí.",
    ],
  },
  {
    tema: "En el móvil y en el ordenador",
    cosas: [
      "Se instala como una app, con avisos de lo que tienes sin ver y el número en el icono.",
      "En el ordenador se ve a lo grande, con el menú a la izquierda y el color de tu club.",
      "Lo importante también llega por correo: invitación, bienvenida, salidas nuevas y un recordatorio la tarde antes. Tú eliges cuáles.",
      "Carné holográfico que brilla al mover el móvil, y una pantalla de «En boxes» con motor que suena mientras actualizo.",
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
