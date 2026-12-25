import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { arranqueDeClubes, recordatoriosDePago, sinSalidaALaVista, recordatoriosDelTaller, recordatoriosDeManana, resumenesDelClub } from "@/lib/correo/avisos";
import { repasarBajasEnBrevo } from "@/lib/correo/bajas-en-brevo";
import { limpiarPeligrosCaducados } from "@/lib/peligros-servidor";

// El recordatorio del día antes: Vercel lo llama una vez al día (vercel.json, «crons») con la cabecera
// `Authorization: Bearer <CRON_SECRET>`. Sin CRON_SECRET puesto, no hace nada (así nadie de fuera lo dispara).

export const maxDuration = 60;

export async function GET(peticion: NextRequest) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || !igualesSinPistas(peticion.headers.get("authorization") ?? "", `Bearer ${secreto}`)) {
    return NextResponse.json({ error: "no" }, { status: 401 });
  }
  // Las salidas de mañana y, de «Mi taller», lo que vence en un mes o en una semana.
  // Y los recordatorios del plan a quien lleva cada club (vence, margen, corte).
  // Y a quien creó un club o grupo hace días y aún no ha arrancado, el siguiente paso.
  // Lo primero y solo, lo que no puede esperar a mañana. Cada tarea va por su cuenta: si una falla, las demás salen.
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
  const salidas = await probar("recordatorios", () => recordatoriosDeManana());
  const [taller, pagos, arranque] = await Promise.all([
    probar("taller", () => recordatoriosDelTaller()),
    probar("pagos", () => recordatoriosDePago()),
    probar("arranque", () => arranqueDeClubes()),
  ]);
  // Y, solo los jueves, «lo que se mueve en tu club» para quien lleva días sin entrar (`?resumen=1` lo fuerza, para probar).
  const resumen = await probar("resumen", () => resumenesDelClub({ forzar: peticion.nextUrl.searchParams.get("resumen") === "1" }));
  // Y, solo los martes, a quien puede crear salidas en un club que lleva días sin ninguna por delante (`?quietos=1` lo fuerza).
  const sinSalida = await probar("sin salida", () => sinSalidaALaVista({ forzar: peticion.nextUrl.searchParams.get("quietos") === "1" }));
  // Y quien apagó sus correos, apuntado también en Brevo (por si al darse de baja no se pudo).
  const bajas = await probar("bajas en Brevo", () => repasarBajasEnBrevo());
  // De paso, los avisos de peligro caducados que llevan foto (con su fichero).
  const peligros = await limpiarPeligrosCaducados().catch(() => 0);
  return NextResponse.json({ ...salidas, taller, pagos, arranque, resumen, sinSalida, bajas, peligros, fallos }, { status: fallos.length ? 500 : 200 });
}

// Compara sin dar pistas por lo que tarda (con «!==» se tarda menos cuanto antes falla una letra). Se comparan las
// huellas, que siempre miden lo mismo.
function igualesSinPistas(a: string, b: string) {
  const huella = (t: string) => createHash("sha256").update(t).digest();
  return timingSafeEqual(huella(a), huella(b));
}
