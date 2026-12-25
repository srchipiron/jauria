import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/** ¿Llama Vercel, con la clave de las tareas (`Authorization: Bearer <CRON_SECRET>`)? Sin CRON_SECRET, no pasa nadie. */
export function esLaTareaDiaria(peticion: Request) {
  const secreto = process.env.CRON_SECRET;
  return Boolean(secreto) && igualesSinPistas(peticion.headers.get("authorization") ?? "", `Bearer ${secreto}`);
}

/** Cada parte de la tarea va por su cuenta: si una falla, las demás salen y queda apuntada en `fallos`. */
export function porSuCuenta() {
  const fallos: string[] = [];
  const probar = async <T>(que: string, tarea: () => Promise<T>): Promise<T | null> => {
    try {
      return await tarea();
    } catch (e) {
      console.error(`[cron] ${que}: ${e instanceof Error ? e.message : String(e)}`);
      fallos.push(que);
      return null;
    }
  };
  return { fallos, probar };
}

// Compara sin dar pistas por lo que tarda (con «!==» se tarda menos cuanto antes falla una letra). Se comparan las
// huellas, que siempre miden lo mismo.
function igualesSinPistas(a: string, b: string) {
  const huella = (t: string) => createHash("sha256").update(t).digest();
  return timingSafeEqual(huella(a), huella(b));
}
