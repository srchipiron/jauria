import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { guardar, quitar } from "@/lib/almacen";
import { APK_CON_RADIO } from "@/lib/apk";
import { urlDeFoto } from "@/lib/fotos";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

// La radio de la ruta con el móvil bloqueado (v0.75.0, migración 131). La app de Android (RadioService, movil/android)
// llama aquí sin sesión, con el pase de la radio que le dio la web para esa salida:
//   · JSON {pase, ver: true}: para qué salida, de qué club y de quién es el pase (lo enseña antes de empezar).
//   · JSON {pase, parar: true}: el «Apagar» del aviso.
//   · JSON {pase, desde, app}: ¿hay voces nuevas? Contesta {sigue, desde, voces: [{id, quien, url, ms, en}]}.
//   · multipart (pase, ms, audio en audio/mp4): un mensaje tuyo, al chat de la salida a tu nombre.
const PASE = /^[0-9a-f]{64}$/;
const SIN_CACHE = { "Cache-Control": "no-store" };
const MAXIMO_BYTES = 600 * 1024;

type Voz = { id: string; quien: string; ruta: string; ms: number; en: string };

export async function POST(peticion: Request) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return NextResponse.json({ error: "Sin configurar." }, { status: 503 });
  if ((peticion.headers.get("content-type") ?? "").startsWith("multipart/form-data")) return hablar(peticion, servicio);

  let datos: { pase?: unknown; ver?: unknown; parar?: unknown; desde?: unknown; app?: unknown };
  try {
    datos = await peticion.json();
  } catch {
    return NextResponse.json({ error: "Petición mal hecha." }, { status: 400 });
  }
  const pase = typeof datos.pase === "string" ? datos.pase : "";
  if (!PASE.test(pase)) return NextResponse.json({ sigue: false, valido: false }, { headers: SIN_CACHE });

  if (datos.ver === true) {
    const { data, error } = await servicio.rpc("datos_de_pase", { p_pase: pase });
    if (error) return NextResponse.json({ error: "No se ha podido mirar." }, { status: 502 });
    const info = data as { salida?: string; club?: string; quien?: string; para?: string } | null;
    return NextResponse.json(
      info?.para === "radio" ? { valido: true, salida: info.salida, club: info.club, quien: info.quien } : { valido: false },
      { headers: SIN_CACHE },
    );
  }
  if (datos.parar === true) {
    const { error } = await servicio.rpc("parar_pase", { p_pase: pase });
    // La app ya se ha parado; con este error lo vuelve a pedir unas cuantas veces.
    if (error) return NextResponse.json({ error: "No se ha podido parar." }, { status: 502, headers: SIN_CACHE });
    return NextResponse.json({ sigue: false }, { headers: SIN_CACHE });
  }
  if (typeof datos.app !== "number" || datos.app < APK_CON_RADIO) return NextResponse.json({ sigue: false }, { headers: SIN_CACHE });
  const desde = typeof datos.desde === "string" && !Number.isNaN(Date.parse(datos.desde)) ? datos.desde : new Date().toISOString();
  const { data, error } = await servicio.rpc("radio_con_pase", { p_pase: pase, p_desde: desde });
  if (error) return NextResponse.json({ error: "No se ha podido mirar." }, { status: 502 });
  const respuesta = data as { sigue: boolean; desde: string; voces: Voz[] };
  return NextResponse.json(
    {
      sigue: respuesta.sigue,
      // Con la hora del servidor: la app pregunta la próxima vez desde aquí (su reloj puede ir mal).
      desde: respuesta.desde,
      voces: respuesta.voces.map((v) => ({ id: v.id, quien: v.quien, url: urlDeFoto(v.ruta), ms: v.ms, en: v.en })),
    },
    { headers: SIN_CACHE },
  );
}

async function hablar(peticion: Request, servicio: NonNullable<ReturnType<typeof crearClienteDeServicio>>) {
  const mal = (error: string, estado = 400) => NextResponse.json({ error }, { status: estado, headers: SIN_CACHE });
  const datos = await peticion.formData().catch(() => null);
  const pase = String(datos?.get("pase") ?? "");
  const audio = datos?.get("audio");
  const ms = Math.round(Number(datos?.get("ms")));
  if (!PASE.test(pase)) return NextResponse.json({ sigue: false }, { headers: SIN_CACHE });
  if (!(audio instanceof File) || audio.size === 0) return mal("No ha llegado el audio.");
  if (audio.size > MAXIMO_BYTES) return mal("El mensaje es demasiado largo: como mucho 30 segundos.");
  if (!Number.isFinite(ms) || ms < 300) return mal("Demasiado corto.");
  // La app graba en AAC dentro de un MP4: lleva «ftyp» en el byte 4.
  const bytes = new Uint8Array(await audio.arrayBuffer());
  if (![..."ftyp"].every((c, i) => bytes[4 + i] === c.charCodeAt(0))) return mal("Este audio no se ha podido leer.");

  const { data: club } = await servicio.rpc("club_de_pase", { p_pase: pase });
  if (!club) return NextResponse.json({ sigue: false }, { headers: SIN_CACHE });
  const ruta = `${club as string}/v.${randomUUID()}.mp4`;
  try {
    await guardar(ruta, bytes, "audio/mp4");
  } catch (e) {
    console.error("[radio] no se ha podido guardar el audio:", e instanceof Error ? e.message : e);
    return mal("No se ha podido guardar el audio.", 500);
  }
  const { data: id, error } = await servicio.rpc("voz_con_pase", { p_pase: pase, p_ruta: ruta, p_ms: Math.min(ms, 31000) });
  if (error || !id) {
    await quitar([ruta]);
    if (!error) return NextResponse.json({ sigue: false }, { headers: SIN_CACHE });
    // El freno del chat (muchos seguidos) u otra regla de la base de datos: se dice, y la app lo cuenta con un pitido.
    return mal(error.message, 429);
  }
  return NextResponse.json({ ok: true, sigue: true, id }, { headers: SIN_CACHE });
}
