import { NextResponse } from "next/server";
import { crearCliente } from "@/lib/supabase/server";

// Lo que pide la pantalla del taller cada pocos segundos. Solo la administración (lo decide `admin_taller`).
export async function GET() {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("admin_taller");
  if (error || !data) return NextResponse.json({ error: "No disponible" }, { status: 404 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
