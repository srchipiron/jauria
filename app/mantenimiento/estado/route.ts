import { VERSION } from "@/lib/novedades";
import { crearCliente } from "@/lib/supabase/server";

// La pantalla «En boxes» pregunta aquí si la app ya ha vuelto. Dice también qué versión está publicada: así
// `npm run publicar` sabe cuándo ha terminado de publicarse la nueva aunque la app esté en boxes (esto sigue abierto).
export async function GET() {
  const supabase = await crearCliente();
  const { data } = await supabase.from("estado_sitio").select("mantenimiento").maybeSingle();
  return Response.json({ mantenimiento: Boolean(data?.mantenimiento), version: VERSION }, { headers: { "Cache-Control": "no-store" } });
}
