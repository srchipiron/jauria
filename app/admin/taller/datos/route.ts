import { NextResponse } from "next/server";
import { NOVEDADES } from "@/lib/novedades";
import { crearCliente } from "@/lib/supabase/server";

// Lo que pide la pantalla del taller cada pocos segundos. Solo la administración (lo decide `admin_taller`).
export async function GET() {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("admin_taller");
  if (error || !data) return NextResponse.json({ error: "No disponible" }, { status: 404 });
  // La pizarra dice siempre lo que está publicado de verdad (esta misma app), no lo último que apuntó un agente.
  const pizarra = { version: NOVEDADES[0]!.version, texto: NOVEDADES[0]!.titulo };
  return NextResponse.json({ ...data, pizarra }, { headers: { "Cache-Control": "no-store" } });
}
