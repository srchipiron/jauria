// «Antes de salir» (v0.64.12, del compendio de los estudios de lo que necesitan los moteros, punto 2): la lista para
// repasar la moto y lo que llevar, hecha con lo que ya sabe Jauría de esa salida y de Mi taller.
import type { CosaDeLaLista } from "@/components/antes-de-salir";
import { hoyPeninsular, type TipoDeFecha } from "@/lib/taller";
import type { AvisoDelTiempo } from "@/lib/tiempo-ruta";
import type { Prevision } from "@/lib/tiempo";

/** Desde cuántas horas antes sale la lista (el día antes por la tarde ya se puede ir mirando). */
export const HORAS_ANTES_DE_SALIR = 36;

const F_DIA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "UTC" });

export type PapelDelTaller = { tipo: TipoDeFecha; vence: string; motos: { nombre: string | null } | null };

export function cosasAntesDeSalir(p: {
  /** El día de la salida, AAAA-MM-DD (hora peninsular). */
  dia: string;
  /** ITV, seguro y carné de quien mira (Mi taller). */
  papeles: PapelDelTaller[];
  avisos: AvisoDelTiempo[];
  prevision: Prevision | null;
  horaDeSalida: number;
  kmTotales: number | null;
  /** «Qué llevar» de la salida, si lo ha puesto quien organiza. */
  llevar: string | null;
}): CosaDeLaLista[] {
  const cosas: CosaDeLaLista[] = [
    { id: "ruedas", texto: "Ruedas", detalle: "La presión en frío y que no estén gastadas ni con cortes." },
    { id: "luces", texto: "Luces, intermitentes y freno", detalle: "Que se encienden todas, también la del freno." },
    {
      id: "gasolina",
      texto: "Depósito lleno",
      detalle: p.kmTotales ? `La ruta tiene unos ${Math.round(p.kmTotales)} km: mira dónde repostáis.` : "Si no, mira dónde repostáis la primera vez.",
    },
    { id: "cadena", texto: "Cadena o correa, y aceite", detalle: "Engrasada y tensa; el aceite, entre las marcas." },
  ];

  // Los papeles: si algo de Mi taller vence antes de la salida, se dice en rojo; si no hay nada apuntado, se recuerda.
  const vencidos = p.papeles.filter((x) => ["itv", "seguro", "carne"].includes(x.tipo) && x.vence < p.dia);
  if (vencidos.length) {
    const hoy = hoyPeninsular();
    const lista = vencidos.map((x) => {
      const que = x.tipo === "carne" ? "el carné" : `${x.tipo === "itv" ? "la ITV" : "el seguro"}${x.motos?.nombre ? ` de tu ${x.motos.nombre}` : ""}`;
      return `${que} (${x.vence < hoy ? "venció" : "vence"} el ${F_DIA.format(new Date(`${x.vence}T00:00:00Z`))})`;
    });
    cosas.push({ id: "papeles", texto: "Carné, seguro e ITV", detalle: `Según Mi taller, ojo con ${lista.join(", ")}.`, mal: true });
  } else {
    cosas.push({
      id: "papeles",
      texto: "Carné, seguro e ITV",
      detalle: p.papeles.length ? "Al día según Mi taller. Lleva el carné encima." : "Lleva el carné encima. Apunta en Mi taller cuándo vencen y te avisamos.",
    });
  }

  // El tiempo: con trazado, los avisos de la ruta; sin él, la lluvia en el punto de encuentro desde la hora de salida.
  const lluvia =
    p.avisos.find((a) => a.tipo === "lluvia" || a.tipo === "tormenta")?.texto ??
    (() => {
      const max = Math.max(0, ...(p.prevision?.horas ?? []).filter((h) => h.hora >= p.horaDeSalida).map((h) => h.lluvia ?? 0));
      return max >= 40 ? `Hasta un ${max} % de probabilidad de lluvia.` : null;
    })();
  if (lluvia) cosas.push({ id: "lluvia", texto: "Traje de agua", detalle: lluvia });
  const frio = p.avisos.find((a) => a.tipo === "frio" || a.tipo === "nieve")?.texto;
  if (frio) cosas.push({ id: "frio", texto: "Ropa de abrigo y guantes de invierno", detalle: frio });
  const calor = p.avisos.find((a) => a.tipo === "calor")?.texto;
  if (calor) cosas.push({ id: "calor", texto: "Agua para beber", detalle: calor });

  cosas.push({ id: "equipo", texto: "Casco, guantes y chaqueta", detalle: "Y el chaleco reflectante, por si hay que parar en el arcén." });
  cosas.push({ id: "movil", texto: "Móvil cargado", detalle: "Y el cargador: el directo y el modo en ruta gastan batería." });
  if (p.llevar?.trim()) cosas.push({ id: "llevar", texto: "Lo que pide quien organiza", detalle: p.llevar.trim() });
  return cosas;
}
