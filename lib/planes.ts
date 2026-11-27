// Planes y precios de Jauría (plan de negocio del 25/11/2026). Una sola fuente para la portada, «Crea tu club»,
// «Plan del club» y la administración. La base de datos guarda el plan de cada club en `suscripciones`.
//
// - Todo es gratis hasta el 30/04/2027 (año de pruebas). Se cobra desde el 1/05/2027.
// - Se cobra al club, al año, por Bizum o con un enlace de Revolut (sin tarjeta todavía).
// - Precio de fundador: quien entra antes del 1/05/2027 paga la mitad los dos primeros años de cobro
//   (mayo 2027 - abril 2029). Desde el 1/05/2029, el precio normal.
// - De momento no se corta nada a nadie por pasarse de socios: los topes se enseñan, no se aplican.

export type Plan = "gratis" | "club" | "grande" | "medida";

export type DatosPlan = {
  nombre: string;
  /** Hasta cuántas personas (null = sin tope). */
  hasta: number | null;
  /** Euros al mes y al año, sin IVA (null = presupuesto). */
  mes: number | null;
  anio: number | null;
  para: string;
  incluye: string[];
};

export const PLANES: Record<Plan, DatosPlan> = {
  gratis: {
    nombre: "Gratis",
    hasta: 15,
    mes: 0,
    anio: 0,
    para: "Grupos de amigos de hasta 15",
    incluye: ["Salidas, mapa y ruta", "Chat y fotos", "La Manada"],
  },
  club: {
    nombre: "Club",
    hasta: 50,
    mes: 19,
    anio: 190,
    para: "Clubes de hasta 50 socios",
    incluye: ["Todo lo del gratis", "Web pública del club", "Cuotas, carné y encuestas", "Inscripciones a eventos y documentos", "Comercios amigos y resumen del año"],
  },
  grande: {
    nombre: "Club grande",
    hasta: 150,
    mes: 39,
    anio: 390,
    para: "Clubes de hasta 150 socios",
    incluye: ["Todo lo del plan Club", "Hasta 150 socios", "Ayuda directa para empezar"],
  },
  medida: {
    nombre: "A medida",
    hasta: null,
    mes: null,
    anio: null,
    para: "Más de 150, varias sedes o dominio propio",
    incluye: ["Lo que necesitéis", "Presupuesto"],
  },
};

export const ORDEN_PLANES: Plan[] = ["gratis", "club", "grande", "medida"];

/** Primer día en que se cobra. Antes, todo gratis. */
export const INICIO_COBRO = "2027-05-01";
/** Lo que paga un fundador: la mitad. */
export const PARTE_FUNDADOR = 0.5;
/** Primer día en que el fundador ya paga el precio normal (dos años después de empezar a cobrar). */
export const FIN_FUNDADOR = "2029-05-01";

/** El día de hoy en hora peninsular, AAAA-MM-DD. */
export function diaDeHoy(hoy = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(hoy);
}

/** ¿Seguimos en el año gratis? (hora peninsular, día entero). */
export function enAnioGratis(hoy = new Date()) {
  return diaDeHoy(hoy) < INICIO_COBRO;
}

/** ¿Un fundador sigue pagando la mitad? (los dos primeros años de cobro). */
export function descuentoDeFundador(fundador: boolean, hoy = new Date()) {
  return fundador && diaDeHoy(hoy) < FIN_FUNDADOR;
}

/** El plan que le toca a un club por su número de personas. */
export function planPorTamano(personas: number): Plan {
  if (personas <= 15) return "gratis";
  if (personas <= 50) return "club";
  if (personas <= 150) return "grande";
  return "medida";
}

/**
 * Lo que paga al año un club: el precio pactado si lo hay; si no, el de su plan, a mitad si es fundador y aún
 * está en sus dos primeros años de cobro. null = a medida sin precio pactado.
 */
export function importeAnual(plan: Plan, fundador: boolean, pactado: number | null = null, hoy = new Date()): number | null {
  if (pactado !== null) return pactado;
  const anio = PLANES[plan].anio;
  if (anio === null) return null;
  return Math.round(anio * (descuentoDeFundador(fundador, hoy) ? PARTE_FUNDADOR : 1));
}

export function euros(n: number) {
  return `${n.toLocaleString("es-ES", { maximumFractionDigits: 2 })} €`;
}

/** Enlace de pago de Revolut (solo servidor; tiene que ser https://revolut.me/…). Sin él, no se enseña. */
export function enlaceRevolut() {
  const e = (process.env.REVOLUT_ENLACE ?? "").trim();
  return /^https:\/\/revolut\.me\/[A-Za-z0-9_.-]+\/?$/.test(e) ? e : null;
}

/** Teléfono de Bizum para pagar (solo servidor). Sin él, se dice que se avisará de cómo pagar. */
export function telefonoBizum() {
  const t = (process.env.BIZUM_TELEFONO ?? "").replace(/[^\d+ ]/g, "").trim();
  return t || null;
}
