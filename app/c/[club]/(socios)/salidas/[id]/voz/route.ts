import { randomUUID } from "node:crypto";
import { guardar, quitar } from "@/lib/almacen";
import { mensajeDeError } from "@/lib/errores";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID } from "@/lib/tipos";

// Mensajes de voz de la ruta (migración 49): la pantalla manda aquí lo grabado. Primero se guarda el mensaje con la
// sesión de quien habla (la base de datos decide si puede: es del chat de dudas de la salida, con su freno de mensajes
// seguidos) y después el audio va al almacén. Si el audio no se puede guardar, el mensaje se borra.

const MAXIMO_BYTES = 600 * 1024; // unos 30 segundos de voz, de sobra
const EXTENSION: Record<string, "webm" | "mp4" | "ogg"> = { "audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg" };

/** ¿Es de verdad un audio de ese tipo? WebM empieza por 1A 45 DF A3, Ogg por «OggS» y MP4 lleva «ftyp» en el byte 4. */
function esAudio(b: Uint8Array, extension: "webm" | "mp4" | "ogg") {
  const ascii = (desde: number, texto: string) => [...texto].every((c, i) => b[desde + i] === c.charCodeAt(0));
  if (extension === "webm") return b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
  if (extension === "ogg") return ascii(0, "OggS");
  return ascii(4, "ftyp");
}

export async function POST(peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const mal = (error: string, estado = 400) => Response.json({ error }, { status: estado });
  if (!ES_UUID.test(id)) return mal("No se encuentra la salida.", 404);

  const datos = await peticion.formData().catch(() => null);
  const audio = datos?.get("audio");
  const ms = Math.round(Number(datos?.get("ms")));
  if (!(audio instanceof File) || audio.size === 0) return mal("No ha llegado el audio.");
  if (audio.size > MAXIMO_BYTES) return mal("El mensaje es demasiado largo: como mucho 30 segundos.");
  // El tipo puede venir con el códec («audio/webm;codecs=opus»): vale lo de antes del punto y coma.
  const tipo = audio.type.split(";")[0]!.trim().toLowerCase();
  const extension = EXTENSION[tipo];
  if (!extension) return mal("Este móvil graba en un formato que todavía no admitimos.");
  if (!Number.isFinite(ms) || ms < 300) return mal("Mantén pulsado el botón mientras hablas.");
  // El tipo lo dice el móvil: se comprueba también por los primeros bytes que de verdad es ese audio.
  const bytes = new Uint8Array(await audio.arrayBuffer());
  if (!esAudio(bytes, extension)) return mal("Este audio no se ha podido leer. Inténtalo otra vez.");

  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return mal("No se encuentra el grupo.", 404);
  const ruta = `${club.id as string}/v.${randomUUID()}.${extension}`;

  const { data: mensaje, error } = await supabase
    .from("chat_mensajes")
    .insert({ club_id: club.id, canal: "salida", salida_id: id, texto: "🎙️ Mensaje de voz", audio_ruta: ruta, audio_ms: Math.min(ms, 31000) })
    .select("id")
    .single();
  if (error || !mensaje) return mal(error ? mensajeDeError(error) : "No se ha podido mandar.", 403);

  try {
    await guardar(ruta, bytes, tipo);
  } catch (e) {
    console.error("[voz] no se ha podido guardar el audio:", e instanceof Error ? e.message : e);
    await supabase.from("chat_mensajes").delete().eq("id", mensaje.id);
    await quitar([ruta]);
    return mal("No se ha podido guardar el audio. Inténtalo otra vez.", 500);
  }
  return Response.json({ ok: true, id: mensaje.id }, { headers: { "Cache-Control": "no-store" } });
}
