// Planes y precios de Jauría (plan de negocio del 25/11/2026; precios rebajados el 8/12/2026 tras el estudio de precios). Una sola fuente para la portada, «Crea tu club»,
// «Plan del club» y la administración. La base de datos guarda el plan de cada club en `suscripciones`.
//
// - Todo es gratis hasta el 30/04/2027 (año de pruebas). Se cobra desde el 1/05/2027.
// - Se cobra al club, al año, por Bizum o con un enlace de Revolut (sin tarjeta todavía).
// - Precio de fundador: quien entra antes del 1/05/2027 paga la mitad mientras siga.
// - Unos 2 € por persona y año o menos: un club de 50 paga 99 €, menos de la mitad que la competencia (Berrly, Clupik o
//   Playoff, unos 420 €; Two Wheels Collective, desde unos 200 €). Los gastos de Jauría (servidor, base de datos y
//   dominio) rondan 650-750 € al año: con unos 15 clubes pagando, aunque sean fundadores, se cubren.
// - De momento no se corta nada a nadie por pasarse de socios: los topes se enseñan, no se aplican.

export type Plan = "gratis" | "grupo" | "club" | "grande" | "medida";

export type DatosPlan = {
  nombre: string;
  /** Hasta cuántas personas (null = sin tope). */
  hasta: number | null;
  /** Euros al año (null = presupuesto). Se cobra al año: no hay precio al mes. */
  anio: number | null;
  para: string;
  incluye: string[];
};

export const PLANES: Record<Plan, DatosPlan> = {
  gratis: {
    nombre: "Gratis",
    hasta: 15,
    anio: 0,
    para: "Grupos y clubes de hasta 15",
    incluye: ["Salidas, mapa y ruta", "Chat y fotos", "Ranking"],
  },
  grupo: {
    nombre: "Grupo",
    hasta: 50,
    anio: 39,
    para: "Grupos de amigos de hasta 50, sin cuotas ni junta",
    incluye: ["Todo lo del gratis", "Web pública del grupo", "Directo, radio y «Modo en ruta»", "Inscripciones a salidas"],
  },
  club: {
    nombre: "Club",
    hasta: 50,
    anio: 99,
    para: "Clubes de hasta 50 socios",
    incluye: ["Todo lo del gratis", "Web pública del club", "Cuotas, carné y encuestas", "Inscripciones a eventos y documentos", "Descuentos y resumen del año"],
  },
  grande: {
    nombre: "Club grande",
    hasta: 150,
    anio: 199,
    para: "Clubes y grupos de 51 a 150",
    incluye: ["Todo lo del plan Club", "Hasta 150 personas", "Ayuda directa para empezar"],
  },
  medida: {
    nombre: "A medida",
    hasta: null,
    anio: null,
    para: "Más de 150, varias sedes o dominio propio",
    incluye: ["Lo que necesitéis", "Presupuesto"],
  },
};

/**
 * Qué es gratis para siempre y qué va con un plan de pago (decidido el 8/12/2026). Hasta el 30/04/2027 todo el mundo
 * lo tiene todo; desde el 1/05/2027, un club o grupo sin plan pagado se queda con lo gratis (lo que le gana a WhatsApp)
 * y lo de pago se queda quieto, sin borrar nada, hasta que pague. `soloClub`: no sale a un grupo (no lo usa).
 * Se aplica en la base de datos (migración 133, `private.club_de_pago`) y en la web pública, el carné y el resumen.
 */
export const GRATIS_SIEMPRE: string[] = [
  "Salidas con mapa, ruta y «Me apunto»",
  "Chat, fotos y avisos al móvil",
  "«Modo en ruta», «Estoy aquí» y «Ya estoy en casa»",
  "Ranking y Mi taller",
];
export const CON_PLAN: { que: string; soloClub?: boolean }[] = [
  { que: "Más de 15 personas" },
  { que: "La web pública, con «Quiero unirme»" },
  { que: "Ubicación en directo y radio de la ruta" },
  { que: "Inscripciones a salidas y eventos" },
  { que: "Cuotas, carné, encuestas y documentos", soloClub: true },
  { que: "Descuentos y resumen del año", soloClub: true },
];

export const ORDEN_PLANES: Plan[] = ["gratis", "grupo", "club", "grande", "medida"];

/** Primer día en que se cobra. Antes, todo gratis. */
export const INICIO_COBRO = "2027-05-01";
/** Lo que paga un fundador: la mitad. */
export const PARTE_FUNDADOR = 0.5;

/**
 * Hoy para los planes (AAAA-MM-DD, hora peninsular). Para ensayar cómo queda la app desde mayo de 2027, en local se
 * puede fingir otro día con `JAURIA_HOY=2027-06-01` (y `jauria.hoy` en la base de datos: `scripts/ensayo-mayo.sh`).
 * En el sitio real no vale nunca.
 */
export function diaDeJauria(): string {
  const fingido = typeof process === "undefined" ? undefined : process.env.JAURIA_HOY;
  if (fingido && /^\d{4}-\d{2}-\d{2}$/.test(fingido) && process.env.NEXT_PUBLIC_ENTORNO !== "real") return fingido;
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
}

/** ¿Seguimos en el año gratis? (hora peninsular, día entero). */
export function enAnioGratis(dia = diaDeJauria()) {
  return dia < INICIO_COBRO;
}

/** Días de prueba de un club que entra desde mayo de 2027 (luego, el mes de margen). */
export const DIAS_DE_PRUEBA = 30;

/** El plan que le toca a un club o grupo por su número de personas (un grupo de hasta 50, el plan Grupo). */
export function planPorTamano(personas: number, tipo: "club" | "grupo" | null = "club"): Plan {
  if (personas <= 15) return "gratis";
  if (personas <= 50) return tipo === "grupo" ? "grupo" : "club";
  if (personas <= 150) return "grande";
  return "medida";
}

/**
 * El plan con el que va de verdad (lo mismo que `private.plan_que_toca` en la base): uno «gratis» con más de 15 personas,
 * o que ya ha pagado, va con el de su tamaño.
 */
export function planQueToca(plan: Plan, personas: number, tipo: "club" | "grupo" | null, pagadoHasta: string | null, hoy = diaDeJauria()): Plan {
  if (plan !== "gratis") return plan;
  const cubierto = pagadoHasta !== null && Date.parse(pagadoHasta) + DIAS_DE_MARGEN * 86_400_000 >= Date.parse(hoy);
  return personas > 15 || cubierto ? planPorTamano(Math.max(16, personas), tipo) : "gratis";
}

/**
 * Lo que paga al año un club: el precio pactado si lo hay; si no, el de su plan, a mitad si es fundador.
 * null = a medida sin precio pactado.
 */
export function importeAnual(plan: Plan, fundador: boolean, pactado: number | null = null): number | null {
  if (pactado !== null) return pactado;
  const anio = PLANES[plan].anio;
  if (anio === null) return null;
  // Hacia abajo: los fundadores pagan 19, 49 y 99 €, no 20, 50 y 100.
  return Math.floor(anio * (fundador ? PARTE_FUNDADOR : 1));
}

export function euros(n: number) {
  return `${n.toLocaleString("es-ES", { maximumFractionDigits: 2 })} €`;
}

/** A qué Bizum (y WhatsApp) y a qué enlace de Revolut se paga. Los pone la administración en la app (tabla `cobro`). */
export type DatosDeCobro = { bizum: string | null; revolut: string | null };

/** Sin datos en la base de datos, los de la configuración del servidor (si los hay). */
export function cobroDeRespaldo(): DatosDeCobro {
  const e = (process.env.REVOLUT_ENLACE ?? "").trim();
  const t = (process.env.BIZUM_TELEFONO ?? "").replace(/[^\d+]/g, "");
  return { revolut: /^https:\/\/revolut\.me\/[A-Za-z0-9_.-]+\/?$/.test(e) ? e : null, bizum: t || null };
}

/** El teléfono, para leerlo: «659 31 01 44». */
export function telefonoLegible(t: string) {
  const solo = t.replace(/^\+34/, "").replace(/\D/g, "");
  return solo.length === 9 ? `${solo.slice(0, 3)} ${solo.slice(3, 5)} ${solo.slice(5, 7)} ${solo.slice(7)}` : t;
}

/** Enlace de WhatsApp a ese teléfono (España si no lleva prefijo), con el mensaje ya escrito. */
export function enlaceDeWhatsApp(telefono: string, mensaje: string) {
  const solo = telefono.replace(/\D/g, "");
  const conPrefijo = solo.length === 9 ? `34${solo}` : solo;
  return `https://wa.me/${conPrefijo}?text=${encodeURIComponent(mensaje)}`;
}

/** Cómo está el plan de un club (lo calcula la base de datos: `private.estado_del_plan`). */
export type EstadoPlan = "anio_gratis" | "gratis" | "al_dia" | "por_vencer" | "en_margen" | "cortado";

export const METODOS_DE_PAGO = { bizum: "Bizum", revolut: "Revolut", transferencia: "Transferencia", otro: "Otro" } as const;
export type MetodoDePago = keyof typeof METODOS_DE_PAGO;

/** Días de margen tras vencer antes de que lo de pago se quede quieto. */
export const DIAS_DE_MARGEN = 30;

/**
 * Club padrino (decidido el 8/12/2026): quien trae a otro club se lleva un descuento en su siguiente pago, de la mitad
 * de su precio como mucho y nunca más de lo que pagó el club que trajo. Así el descuento siempre lo paga dinero que ya
 * ha entrado y nunca se regala un año entero. No se acumulan: cuenta el mayor.
 */
export const PARTE_PADRINO = 0.5;

/** Lo que toca pagar ahora: el precio del año menos el descuento de padrino que tenga. */
export function importeAPagar(importe: number | null, descuento: number | null): number | null {
  if (importe === null) return null;
  const quita = Math.min(importe * PARTE_PADRINO, descuento ?? 0);
  return Math.round((importe - quita) * 100) / 100;
}
