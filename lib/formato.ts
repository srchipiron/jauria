// Fechas siempre en hora peninsular, se abra desde donde se abra.
export const ZONA = "Europe/Madrid";

const formato = (opciones: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-ES", { timeZone: ZONA, ...opciones });

const F_LARGA = formato({ weekday: "long", day: "numeric", month: "long" });
const F_HORA = formato({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const F_CORTA = formato({ day: "numeric", month: "short" });
const F_DIA = formato({ day: "numeric" });
const F_MES = formato({ month: "short" });
const F_SEMANA = formato({ weekday: "short" });

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
const sinPunto = (texto: string) => texto.replace(".", "");

/** «Domingo, 29 de noviembre» */
export const fechaLarga = (iso: string) => mayuscula(F_LARGA.format(new Date(iso)));
/** «09:00» */
export const hora = (iso: string) => F_HORA.format(new Date(iso));
/** «21 nov» */
export const fechaCorta = (iso: string) => sinPunto(F_CORTA.format(new Date(iso)));
const F_CON_ANIO = formato({ day: "numeric", month: "short", year: "numeric" });
/** «21 nov 2026»: con año, para lo que dura (el alta en el club, el carné). */
export const fechaConAnio = (iso: string) => sinPunto(F_CON_ANIO.format(new Date(iso))).replaceAll(" de ", " ");
const F_CLAVE_DIA = formato({ year: "numeric", month: "2-digit", day: "2-digit" });
const F_LARGA_CON_ANIO = formato({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
/** El día de una fecha en la península, para comparar («2026-12-05»). */
const textoClave = (iso: string | Date) => {
  const p = Object.fromEntries(F_CLAVE_DIA.formatToParts(new Date(iso)).map((t) => [t.type, t.value]));
  return `${p.year}-${p.month}-${p.day}`;
};
/** El separador de días del chat: «Hoy», «Ayer», «Sábado, 28 de noviembre» (con año si no es este). */
export function diaDeChat(iso: string, ahora: Date = new Date()): string {
  const suyo = textoClave(iso);
  if (suyo === textoClave(ahora)) return "Hoy";
  if (suyo === textoClave(new Date(ahora.getTime() - 86_400_000))) return "Ayer";
  return mayuscula((suyo.slice(0, 4) === textoClave(ahora).slice(0, 4) ? F_LARGA : F_LARGA_CON_ANIO).format(new Date(iso)));
}
/** Mismo día peninsular. */
export const mismoDia = (a: string, b: string) => textoClave(a) === textoClave(b);

/** Trozos para el recuadro de fecha de una salida: «dom», «29», «nov». */
export const trozosFecha = (iso: string) => {
  const fecha = new Date(iso);
  return { semana: sinPunto(F_SEMANA.format(fecha)), dia: F_DIA.format(fecha), mes: sinPunto(F_MES.format(fecha)) };
};

/** «6 apuntados · quedan 14 plazas», «Completa», «6 apuntados». Si la salida ya pasó, solo los apuntados. */
export function textoPlazas(apuntados: number, plazas: number | null, pasada = false) {
  const van = apuntados === 1 ? "1 apuntado" : `${apuntados} apuntados`;
  if (plazas === null || pasada) return van;
  const quedan = plazas - apuntados;
  if (quedan <= 0) return `${van} · completa`;
  return `${van} · ${quedan === 1 ? "queda 1 plaza" : `quedan ${quedan} plazas`}`;
}

/**
 * Convierte lo que da un campo de fecha y hora del formulario («2026-12-06T09:00», sin zona)
 * en el instante real, entendiéndolo como hora peninsular.
 */
export function fechaLocalAIso(valor: string, zona = ZONA): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valor);
  if (!m) return null;
  const [anio, mes, dia, h, min] = m.slice(1).map(Number) as [number, number, number, number, number];
  const comoUtc = Date.UTC(anio, mes - 1, dia, h, min);
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: zona, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const desfase = (instante: number) => {
    const p = partes.formatToParts(new Date(instante));
    const n = (tipo: string) => Number(p.find((x) => x.type === tipo)?.value);
    return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")) - instante;
  };
  // Dos pasadas: la segunda afina alrededor del cambio de hora.
  const instante = comoUtc - desfase(comoUtc - desfase(comoUtc));
  return Number.isNaN(instante) ? null : new Date(instante).toISOString();
}

/** Lo contrario de `fechaLocalAIso`: de un instante a lo que espera un campo de fecha y hora («2026-12-06T09:00»). */
export function isoAFechaLocal(iso: string, zona = ZONA): string {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: zona, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(iso));
  const n = (tipo: string) => p.find((x) => x.type === tipo)?.value ?? "";
  return `${n("year")}-${n("month")}-${n("day")}T${n("hour")}:${n("minute")}`;
}

const F_MES_ANIO = formato({ month: "long", year: "numeric" });
/** «noviembre de 2023» */
export const mesYAnio = (iso: string) => F_MES_ANIO.format(new Date(iso));

/** «Hoy», «Mañana», «Faltan 6 días»: lo que queda para una fecha, contando días de calendario en hora peninsular. */
export function cuantoFalta(iso: string): string {
  const dia = (fecha: Date) => Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(fecha));
  const dias = Math.round((dia(new Date(iso)) - dia(new Date())) / 86_400_000);
  if (dias < 0) return "Ya ha pasado";
  if (dias === 0) return new Date(iso) <= new Date() ? "En marcha" : "Hoy";
  if (dias === 1) return "Mañana";
  return `Faltan ${dias} días`;
}

/** «1 punto», «2 puntos»: el número (con puntos de millar) y la palabra que toca. */
export const cuantos = (n: number, uno: string, varios: string) => `${n.toLocaleString("es-ES")} ${n === 1 ? uno : varios}`;

/** ¿Parece un teléfono? De 9 a 15 cifras, con espacios, guiones, paréntesis o un + delante. Vacío no lo es. */
export function esTelefono(texto: string | null | undefined): boolean {
  const t = (texto ?? "").trim();
  if (!/^\+?\(?\d[\d\s().-]*$/.test(t) || /[().-]{2}/.test(t)) return false;
  const cifras = t.replace(/\D/g, "");
  if (/^(\d)\1+$/.test(cifras)) return false;
  return cifras.length >= 9 && cifras.length <= 15;
}
export const TELEFONO_MAL = "Ese teléfono no parece correcto: escribe solo el número, como 600 123 456.";

/** Teléfono para un enlace de WhatsApp (`wa.me/…`): solo cifras, con el 34 delante si es un número español de 9. */
export function telefonoWhatsApp(telefono: string | null | undefined): string {
  // «0034 600…» es lo mismo que «+34 600…»: los dos ceros de delante no van en el enlace.
  const cifras = (telefono ?? "").replace(/\D/g, "").replace(/^00/, "");
  return cifras.length === 9 ? `34${cifras}` : cifras.length >= 10 ? cifras : "";
}

/** Enlace para abrir WhatsApp con un mensaje ya escrito. Sin teléfono, WhatsApp deja elegir a quién. */
export const enlaceWhatsApp = (telefono: string | null | undefined, texto: string) =>
  `https://wa.me/${telefonoWhatsApp(telefono)}?text=${encodeURIComponent(texto)}`;

/**
 * Recordatorio de una cuota para pegar en el grupo de WhatsApp del club. No nombra a nadie: quien lleva las cuentas
 * no tiene por qué dejar a nadie en evidencia delante de todos. Solo dice cuántos faltan.
 */
export function recordatorioDeCuotaParaElGrupo(datos: {
  club: string;
  cuota: string;
  importe: string;
  vence: string | null;
  faltan: number;
  total: number;
}): string {
  const { club, cuota, importe, vence, faltan, total } = datos;
  const quienes = faltan === 1 ? "Falta 1 por pagar" : `Faltan ${faltan} por pagar`;
  return `Hola a todos. Os recuerdo que sigue abierta «${cuota}» del club ${club}: ${importe}${vence ? `, antes del ${vence}` : ""}. ${quienes} (de ${total}). Si ya la habéis pagado, ¡gracias! Si no, decídmelo y lo vemos.`;
}

/**
 * Euros escritos a mano: «1.200» y «1.200,50» son mil doscientos (el punto separa los miles); «89,50», «89.5» y
 * «40,50 €» son ochenta y nueve y pico / cuarenta y pico. Vacío = null; lo que no sea un número da NaN.
 */
export function leerEuros(escrito: string): number | null {
  const limpio = escrito.replace(/[€\s]/g, "");
  if (!limpio) return null;
  const numero = limpio.includes(",")
    ? limpio.replace(/\./g, "").replace(",", ".")
    : /^\d{1,3}(\.\d{3})+$/.test(limpio)
      ? limpio.replace(/\./g, "")
      : limpio;
  return /^\d+(\.\d+)?$/.test(numero) ? Number(numero) : Number.NaN;
}

/**
 * Tamaño de letra del nombre de un club en las cabeceras, según lo largo que sea: los cortos, grandes; los largos,
 * más pequeños, para que quepan en dos o tres líneas sin partirse letra a letra.
 */
export function letraDelNombre(nombre: string, sitio: "lateral" | "movil"): string {
  const n = nombre.trim().length;
  const palabraMasLarga = Math.max(0, ...nombre.split(/\s+/).map((p) => p.length));
  const largo: 0 | 1 | 2 = n > 32 || palabraMasLarga > 14 ? 2 : n > 16 || palabraMasLarga > 10 ? 1 : 0;
  if (sitio === "lateral") return (["text-2xl", "text-xl", "text-base"] as const)[largo];
  return (["text-xl", "text-lg", "text-base"] as const)[largo];
}

/** Céntimos a euros con sus dos decimales: 150 → «1,50 €». */
export function centimosEnEuros(centimos: number): string {
  return `${(centimos / 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

/** La primera letra de un nombre, entera aunque sea un emoji («🏍️ Paco» → «🏍️»; con `charAt(0)` salía medio emoji,
 * «�», y el servidor y el móvil pintaban cosas distintas). En mayúscula; «?» si no hay nada. */
export function inicial(nombre: string | null | undefined) {
  const t = (nombre ?? "").trim();
  if (!t) return "?";
  const primera =
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? (new Intl.Segmenter("es", { granularity: "grapheme" }).segment(t)[Symbol.iterator]().next().value?.segment ?? "")
      : (Array.from(t)[0] ?? "");
  return primera.toUpperCase() || "?";
}
