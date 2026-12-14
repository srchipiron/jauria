// Cuándo entra cada agente del taller de Jauría (`/admin/taller`). Si cambia el horario de un agente, cambiarlo aquí.

/** Hora peninsular; `dias`: 0 = domingo. Juanjo y la cuadrilla, cuando se les llama (`A_DEMANDA`). */
export const TURNOS: Record<string, { dias?: number[]; horas: string[] }> = {
  rompedor: { horas: ["1:47"] },
  nocturno: { dias: [1, 2, 3, 4, 5, 6], horas: ["3:17"] },
  domingo: { dias: [0], horas: ["3:17"] },
  metricas: { horas: ["7:35"] },
  mejora: { dias: [3, 6], horas: ["11:23"] },
  supervisor: { horas: ["8:43"] },
  personal: { dias: [1], horas: ["9:37"] },
  pregones: { dias: [3], horas: ["10:41"] },
  social: { horas: ["11:19", "19:19"] },
  publicador: { horas: ["9:07", "11:07", "13:07", "15:07", "17:07", "19:07", "21:07", "23:07"] },
  dia: { horas: ["10:13", "13:13", "16:13", "19:13", "22:13"] },
};
export const A_DEMANDA: Record<string, string> = { jefe: "Cuando le escribas", ayudantes: "Cuando Juanjo los llame" };
const DIAS_ES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIA_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** El próximo turno de alguien: «hoy a las 9:07» y cuántos minutos faltan. */
export function proximoTurno(id: string, ahora = new Date()): { largo: string; faltan: number } | null {
  const t = TURNOS[id];
  if (!t) return null;
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(ahora)
      .map((x) => [x.type, x.value]),
  );
  const dia = DIA_EN.indexOf(p.weekday ?? "Mon");
  const min = Number(p.hour) * 60 + Number(p.minute);
  for (let k = 0; k <= 7; k++) {
    const d = (dia + k) % 7;
    if (t.dias && !t.dias.includes(d)) continue;
    for (const h of t.horas) {
      const [hh, mm] = h.split(":").map(Number);
      const m = hh! * 60 + mm!;
      if (k === 0 && m <= min) continue;
      const cuando = k === 0 ? "hoy" : k === 1 ? "mañana" : `el ${DIAS_ES[d]}`;
      return { largo: `${cuando} a las ${h}`, faltan: k * 1440 + m - min };
    }
  }
  return null;
}
