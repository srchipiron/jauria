import { NextResponse, type NextRequest } from "next/server";
import { recordatoriosDeManana } from "@/lib/correo/avisos";

// El recordatorio del día antes: Vercel lo llama una vez al día (vercel.json, «crons») con la cabecera
// `Authorization: Bearer <CRON_SECRET>`. Sin CRON_SECRET puesto, no hace nada (así nadie de fuera lo dispara).

export const maxDuration = 60;

export async function GET(peticion: NextRequest) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || peticion.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "no" }, { status: 401 });
  }
  const resultado = await recordatoriosDeManana();
  return NextResponse.json(resultado);
}
