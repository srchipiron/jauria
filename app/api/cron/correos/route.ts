import { NextResponse, type NextRequest } from "next/server";
import { arranqueDeClubes, recordatoriosDePago, sinSalidaALaVista, recordatoriosDelTaller, recordatoriosDeManana, resumenesDelClub, avisarDeCorreosFallados } from "@/lib/correo/avisos";
import { repasarBajasEnBrevo } from "@/lib/correo/bajas-en-brevo";
import { esLaTareaDiaria, porSuCuenta } from "@/lib/tarea-diaria";
import { limpiarPeligrosCaducados } from "@/lib/peligros-servidor";

// El recordatorio del día antes: Vercel lo llama una vez al día (vercel.json, «crons») con la cabecera
// `Authorization: Bearer <CRON_SECRET>`. Sin CRON_SECRET puesto, no hace nada (así nadie de fuera lo dispara).

// Vercel deja 5 minutos: con 60 segundos, a 0,3 por correo, un día con muchos se quedaba a medias.
export const maxDuration = 300;

export async function GET(peticion: NextRequest) {
  if (!esLaTareaDiaria(peticion)) {
    return NextResponse.json({ error: "no" }, { status: 401 });
  }
  // Las salidas de mañana y, de «Mi taller», lo que vence en un mes o en una semana.
  // Y los recordatorios del plan a quien lleva cada club (vence, margen, corte).
  // Y a quien creó un club o grupo hace días y aún no ha arrancado, el siguiente paso.
  // Lo primero y solo, lo que no puede esperar a mañana. Cada tarea va por su cuenta: si una falla, las demás salen.
  const { fallos, probar } = porSuCuenta();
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
  // Lo que repite la repesca (recordatorios, taller y pagos) lo cuenta ella, si a la segunda tampoco sale.
  const sinRepesca = fallos.filter((f) => !["recordatorios", "taller", "pagos"].includes(f));
  if (sinRepesca.length) await probar("aviso de fallos", () => avisarDeCorreosFallados(sinRepesca, { soloTarea: true }));
  return NextResponse.json({ ...salidas, taller, pagos, arranque, resumen, sinSalida, bajas, peligros, fallos }, { status: fallos.length ? 500 : 200 });
}
