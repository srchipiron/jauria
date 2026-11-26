import { NextResponse, type NextRequest } from "next/server";
import { crearCliente } from "@/lib/supabase/server";

// Recibe las métricas de uso que manda `components/medidor.tsx` ({ eventos: [...] }) y las guarda con la sesión de
// quien las manda (o sin ella). Las reglas y los topes los pone la base de datos (`registrar_metricas`).
// Siempre contesta 204 y nunca falla: las métricas no pueden romper nada.

const TOPE_CUERPO = 32_000;

export async function POST(peticion: NextRequest) {
  try {
    const texto = await peticion.text();
    if (texto.length > 0 && texto.length <= TOPE_CUERPO) {
      const datos = JSON.parse(texto) as unknown;
      const eventos = Array.isArray(datos) ? datos : (datos as { eventos?: unknown } | null)?.eventos;
      if (Array.isArray(eventos) && eventos.length) {
        const supabase = await crearCliente();
        await supabase.rpc("registrar_metricas", { p_eventos: eventos.slice(0, 20) });
      }
    }
  } catch {
    // Nada: se pierde esa tanda.
  }
  return new NextResponse(null, { status: 204 });
}
