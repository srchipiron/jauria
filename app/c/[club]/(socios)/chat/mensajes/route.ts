import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_MENSAJE, ES_UUID } from "@/lib/tipos";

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
  // «Ver mensajes anteriores»: los 60 de antes de esa fecha (sin marcar nada como visto ni mirar borrados).
  const antes = url.searchParams.get("antes");

  // Al ponerse al día, los 60 siguientes a lo que ya tiene (los más antiguos primero): si han llegado más, vienen en la
  // vuelta siguiente. Pidiendo los últimos 60, los de en medio no salían nunca.
  const alDia = Boolean(desde && !antes && !Number.isNaN(Date.parse(desde)));

  const supabase = await crearCliente();
  let consulta = supabase
    .from("chat_mensajes")
    .select(`${COLUMNAS_MENSAJE}, clubes!inner(slug)`)
    .eq("clubes.slug", slug)
    .eq("canal", canal)
    .order("creado_en", { ascending: alDia })
    .limit(60);
  if (canal === "salida") consulta = consulta.eq("salida_id", sobre);
  if (canal === "noticia") consulta = consulta.eq("noticia_id", sobre);
  if (desde && !Number.isNaN(Date.parse(desde))) consulta = consulta.gt("creado_en", desde);
  if (antes && !Number.isNaN(Date.parse(antes))) {
    const { data: viejos } = await consulta.lt("creado_en", antes);
    const lista = (viejos ?? []).reverse().map(({ clubes: _c, ...m }) => m);
    return Response.json({ mensajes: lista, vivos: null, desdeVivos: null, hastaVivos: null, hayMas: (viejos ?? []).length === 60 }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const deSalidaONoticia = canal === "salida" || canal === "noticia";
  // Con `vivos=1`, también los mensajes que siguen existiendo entre los últimos 60: así la pantalla quita los que
  // alguien ha borrado mientras la tenía abierta. La pantalla lo pide una vuelta de cada dos.
  const conVivos = url.searchParams.get("vivos") === "1";
  // Con ellos van sus reacciones, para que las que pongan o quiten los demás se vean sin recargar.
  let vivos = supabase.from("chat_mensajes").select("id, creado_en, reacciones:chat_reacciones(emoji, usuario_id), clubes!inner(slug)").eq("clubes.slug", slug).eq("canal", canal).order("creado_en", { ascending: false }).limit(60);
  if (canal === "salida") vivos = vivos.eq("salida_id", sobre);
  if (canal === "noticia") vivos = vivos.eq("noticia_id", sobre);
  const comprobado = new Date().toISOString();
  const [{ data }, siguen] = await Promise.all([
    consulta,
    conVivos ? vivos.then((r) => (r.error ? null : (r.data ?? []))) : Promise.resolve(null),
  ]);

  // El id del club solo hace falta para marcar visto, y eso solo pasa al abrir o cuando llega algo: así la vuelta
  // normal (nada nuevo) es una sola consulta.
  if (!desde || (data ?? []).length) {
    if (deSalidaONoticia) await supabase.rpc("marcar_visto", { p_canal: canal, p_ref: sobre });
    else {
      const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
      if (club) await supabase.rpc("marcar_visto", { p_canal: canal, p_ref: club.id });
    }
  }

  const mensajes = (alDia ? (data ?? []) : (data ?? []).reverse()).map(({ clubes: _c, ...m }) => m);
  const cabeceras = { headers: { "Cache-Control": "private, no-store" } };
  // Sin `vivos=1`, o si no se ha podido mirar qué sigue, `vivos` va vacío de verdad (null) y la pantalla no quita nada.
  // `hastaVivos` es la hora de la comprobación (no la del último que queda): si alguien borra el mensaje más reciente,
  // también se tiene que ir de las pantallas abiertas; solo se respeta lo escrito después de mirar.
  return Response.json(
    {
      mensajes,
      vivos: siguen ? siguen.map((m) => m.id) : null,
      reacciones: siguen ? Object.fromEntries(siguen.map((m) => [m.id, m.reacciones ?? []])) : null,
      desdeVivos: siguen?.at(-1)?.creado_en ?? null, hastaVivos: siguen ? comprobado : null,
    },
    cabeceras,
  );
}
