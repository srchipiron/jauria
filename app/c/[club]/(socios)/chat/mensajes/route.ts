import { crearCliente } from "@/lib/supabase/server";

// De aquí pide la pantalla del chat los mensajes (los últimos, o los nuevos desde una fecha).
// Qué canales puede leer cada uno lo decide la base de datos: sin permiso, la lista llega vacía.
export async function GET(peticion: Request, { params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const url = new URL(peticion.url);
  const canal = url.searchParams.get("canal") === "junta" ? "junta" : "general";
  const desde = url.searchParams.get("desde");

  const supabase = await crearCliente();
  let consulta = supabase
    .from("chat_mensajes")
    .select("id, texto, creado_en, autor_id, perfiles(nombre, mote, foto_ruta), clubes!inner(slug)")
    .eq("clubes.slug", slug)
    .eq("canal", canal)
    .order("creado_en", { ascending: false })
    .limit(60);
  if (desde && !Number.isNaN(Date.parse(desde))) consulta = consulta.gt("creado_en", desde);
  const { data } = await consulta;

  const mensajes = (data ?? []).reverse().map(({ id, texto, creado_en, autor_id, perfiles }) => ({ id, texto, creado_en, autor_id, perfiles }));
  return Response.json(mensajes, { headers: { "Cache-Control": "private, no-store" } });
}
