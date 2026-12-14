import { COMMIT, VERSION } from "@/lib/novedades";
import { crearCliente } from "@/lib/supabase/server";

// La pantalla «Al ralentí» pregunta aquí si la app ya ha vuelto. Dice también qué versión está publicada: así
// `npm run publicar` sabe cuándo ha terminado de publicarse la nueva aunque la app esté parada (esto sigue abierto).
export async function GET() {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("estado_sitio").select("mantenimiento").maybeSingle();
  // `bd`: la app ha llegado a la base de datos (con unas claves equivocadas o la base parada, sale false). `commit`: el
  // código exacto que está en el aire. Lo miran la publicación (para saber si la nueva ha salido bien) y el vigía.
  return Response.json(
    { mantenimiento: Boolean(data?.mantenimiento), version: VERSION, commit: COMMIT, bd: !error && data !== null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
