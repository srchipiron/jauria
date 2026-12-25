// Mandar un correo con un segundo intento. Aparte de `enviar.ts` y sin «@/» para poder probarlo solo.
import type { Transporter } from "nodemailer";

/**
 * ¿Falló antes de aceptar el correo y puede ir bien a la segunda? No se pudo conectar, o el servidor dijo «ahora no»
 * (4xx). Si se cortó a mitad no se repite: pudo salir, y sería mandarlo dos veces.
 */
export function valeOtroIntento(error: unknown) {
  const e = error as { code?: string; originalCode?: string; timeoutType?: string; responseCode?: number };
  if (e?.responseCode) return e.responseCode >= 400 && e.responseCode < 500;
  // Ojo: `command: "CONN"` no vale para saberlo, nodemailer lo pone también a lo que se corta con el correo ya mandado.
  return (
    e?.code === "EDNS" ||
    ["ECONNREFUSED", "EHOSTUNREACH", "ENETUNREACH"].includes(e?.originalCode ?? "") ||
    ["CONNECT_TIMEOUT", "GREETING_TIMEOUT"].includes(e?.timeoutType ?? "")
  );
}

export async function mandar(t: Pick<Transporter, "sendMail">, mensaje: Parameters<Transporter["sendMail"]>[0]) {
  try {
    await t.sendMail(mensaje);
  } catch (error) {
    if (!valeOtroIntento(error)) throw error;
    await new Promise((r) => setTimeout(r, 1500));
    await t.sendMail(mensaje);
  }
}
