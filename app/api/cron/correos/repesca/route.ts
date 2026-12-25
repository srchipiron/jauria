import { NextResponse, type NextRequest } from "next/server";
import { avisarDeCorreosFallados, recordatoriosDeManana, recordatoriosDelTaller, recordatoriosDePago } from "@/lib/correo/avisos";
import { esLaTareaDiaria, porSuCuenta } from "@/lib/tarea-diaria";

// La repesca (vercel.json, dos horas después de la tarea diaria): otra vez lo que mañana ya no vale, por si la primera no
// se lanzó, se cortó o el servicio de correo falló. A quien ya le llegó no se le repite (`correos_enviados`), y de paso
// reciben el recordatorio quienes se han apuntado entre medias.

export const maxDuration = 300;

export async function GET(peticion: NextRequest) {
  if (!esLaTareaDiaria(peticion)) return NextResponse.json({ error: "no" }, { status: 401 });
  const { fallos, probar } = porSuCuenta();
  const salidas = await probar("recordatorios", () => recordatoriosDeManana());
  const taller = await probar("taller", () => recordatoriosDelTaller());
  const pagos = await probar("pagos", () => recordatoriosDePago());
  await probar("aviso de fallos", () => avisarDeCorreosFallados([...fallos]));
  return NextResponse.json({ ...salidas, taller, pagos, fallos }, { status: fallos.length ? 500 : 200 });
}
