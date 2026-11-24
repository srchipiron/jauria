import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID } from "@/lib/tipos";

// De aquí pide la pantalla del chat los mensajes (los últimos, o los nuevos desde una fecha). Sirve para el chat del
// club, el de la junta, las dudas de una salida y los comentarios de una noticia (`sobre`: la salida o la noticia).
// Qué canales puede leer cada uno lo decide la base de datos: sin permiso, la lista llega vacía.
// Como la pantalla solo pregunta mientras está a la vista, da la conversación por vista; pero solo al abrirla o cuando
// llega algo nuevo (si no hay nada nuevo, no hay nada sin ver: así no se escribe en la base de datos cada 4 segundos).
export async function GET(peticion: Request, { params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const url = new URL(peticion.url);
  const pedido = url.searchParams.get("canal");
  const canal = pedido === "junta" || pedido === "salida" || pedido === "noticia" ? pedido : "general";
  // `salida` se sigue admitiendo por si queda abierta una pantalla de antes.
  const sobre = url.searchParams.get("sobre") ?? url.searchParams.get("salida") ?? "";
  if ((canal === "salida" || canal === "noticia") && !ES_UUID.test(sobre)) return Response.json([]);
  const desde = url.searchParams.get("desde");

  const supabase = await crearCliente();
  let consulta = supabase
    .from("chat_mensajes")
    .select("id, texto, creado_en, autor_id, perfiles(nombre, mote, foto_ruta), clubes!inner(slug)")
    .eq("clubes.slug", slug)
    .eq("canal", canal)
    .order("creado_en", { ascending: false })
    .limit(60);
  if (canal === "salida") consulta = consulta.eq("salida_id", sobre);
  if (canal === "noticia") consulta = consulta.eq("noticia_id", sobre);
  if (desde && !Number.isNaN(Date.parse(desde))) consulta = consulta.gt("creado_en", desde);
  const deSalidaONoticia = canal === "salida" || canal === "noticia";
  const [{ data }, club] = await Promise.all([
    consulta,
    deSalidaONoticia ? Promise.resolve(null) : supabase.from("clubes").select("id").eq("slug", slug).maybeSingle().then((r) => r.data),
  ]);

  if (!desde || (data ?? []).length) {
    if (deSalidaONoticia) await supabase.rpc("marcar_visto", { p_canal: canal, p_ref: sobre });
    else if (club) await supabase.rpc("marcar_visto", { p_canal: canal, p_ref: club.id });
  }

  const mensajes = (data ?? []).reverse().map(({ id, texto, creado_en, autor_id, perfiles }) => ({ id, texto, creado_en, autor_id, perfiles }));
  return Response.json(mensajes, { headers: { "Cache-Control": "private, no-store" } });
}
