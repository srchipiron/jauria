import { crearCliente } from "@/lib/supabase/server";

// La pantalla «En boxes» pregunta aquí si la app ya ha vuelto.
export async function GET() {
  const supabase = await crearCliente();
  const { data } = await supabase.from("estado_sitio").select("mantenimiento").maybeSingle();
  return Response.json({ mantenimiento: Boolean(data?.mantenimiento) }, { headers: { "Cache-Control": "no-store" } });
}
