import { fechaLarga, hora } from "@/lib/formato";
import { leerRuta, type Punto } from "@/lib/gpx";
import { hojaSinCobertura, type Llamada } from "@/lib/hoja-sin-cobertura";
import { crearCliente } from "@/lib/supabase/server";
import { misAsistencias } from "@/lib/taller";
import { leerParadas } from "@/lib/tiempo-ruta";
import { ES_UUID, nombreVisible } from "@/lib/tipos";

const HORA = 60 * 60 * 1000;
const NO = (texto: string, status: number) => new Response(texto, { status, headers: { "Cache-Control": "private, no-store" } });

// La hoja de ruta para ir sin cobertura (lib/hoja-sin-cobertura.ts): solo para quien va a la salida, y lo que la base
// de datos le deja ver (los teléfonos, los que enseña cada ficha). El móvil la guarda (components/guardar-sin-cobertura)
// y el ayudante del navegador (public/sw.js) la enseña si no hay red. Lleva en cabeceras hasta cuándo vale y el título.
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  if (!ES_UUID.test(id)) return NO("No encontrada", 404);
  const supabase = await crearCliente();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NO("Hay que entrar", 401);

  const { data } = await supabase
    .from("salidas")
    .select(
      "id, club_id, titulo, fecha, estado, punto_encuentro, encuentro_lat, encuentro_lon, ruta, paradas, ruta_km, comida, repostaje, vuelta, llevar, creado_por, clubes!inner(slug, nombre), organizador:perfiles!salidas_creado_por_fkey(nombre, mote)",
    )
    .eq("id", id)
    .eq("clubes.slug", slug)
    .maybeSingle();
  const salida = data as unknown as {
    id: string;
    club_id: string;
    titulo: string;
    fecha: string;
    estado: string;
    punto_encuentro: string;
    encuentro_lat: number | null;
    encuentro_lon: number | null;
    ruta: unknown;
    paradas: unknown;
    ruta_km: number | null;
    comida: string | null;
    repostaje: string | null;
    vuelta: string | null;
    llevar: string | null;
    creado_por: string | null;
    clubes: { slug: string; nombre: string };
    organizador: { nombre: string; mote: string | null } | null;
  } | null;
  if (!salida || salida.estado === "cancelada") return NO("No encontrada", 404);

  const [{ data: mia }, { data: papelesData }] = await Promise.all([
    supabase.from("asistencias").select("usuario_id").eq("salida_id", id).eq("usuario_id", user.id).maybeSingle(),
    supabase.from("salida_papeles").select("papel, usuario_id, perfiles(nombre, mote)").eq("salida_id", id),
  ]);
  if (!mia) return NO("Solo para quien va a la salida", 403);

  // A quién llamar: quien organiza, quien abre, quien cierra (sin repetir y sin uno mismo), con el teléfono que deja ver su ficha.
  const papeles = (papelesData ?? []) as unknown as { papel: string; usuario_id: string; perfiles: { nombre: string; mote: string | null } | null }[];
  const candidatos: { quien: string; usuario: string; nombre: string }[] = [];
  if (salida.creado_por) candidatos.push({ quien: "Quien organiza", usuario: salida.creado_por, nombre: nombreVisible(salida.organizador) });
  for (const [papel, quien] of [
    ["guia", "Quien abre"],
    ["escoba", "Quien cierra"],
  ] as const) {
    const p = papeles.find((x) => x.papel === papel);
    if (p) candidatos.push({ quien, usuario: p.usuario_id, nombre: nombreVisible(p.perfiles) });
  }
  const vistos = new Set<string>([user.id]);
  const llamadas: Llamada[] = [];
  const aLlamar = candidatos.filter((c) => !vistos.has(c.usuario) && vistos.add(c.usuario));
  // Todo a la vez: esta hoja se guarda sola justo antes de salir, a veces con poca cobertura.
  const [asistencias, ...fichas] = await Promise.all([
    misAsistencias(supabase, user.id),
    ...aLlamar.map((c) => supabase.rpc("ficha_socio", { p_club: salida.club_id, p_usuario: c.usuario }).maybeSingle()),
  ]);
  for (const [i, c] of aLlamar.entries()) {
    const telefono = (fichas[i]?.data as { telefono: string | null } | null)?.telefono;
    if (telefono) llamadas.push({ quien: c.quien, nombre: c.nombre, telefono });
  }
  for (const a of asistencias) {
    llamadas.push({ quien: `Asistencia en carretera${a.moto ? ` (${a.moto})` : ""}`, nombre: a.compania ?? "Tu seguro", telefono: a.telefono });
  }

  const ahora = new Date().toISOString();
  const encuentro: Punto | null = salida.encuentro_lat !== null && salida.encuentro_lon !== null ? [salida.encuentro_lat, salida.encuentro_lon] : null;
  const html = hojaSinCobertura({
    titulo: salida.titulo,
    club: salida.clubes.nombre,
    cuando: `${fechaLarga(salida.fecha)} · ${hora(salida.fecha)}`,
    punto: salida.punto_encuentro,
    encuentro,
    ruta: leerRuta(salida.ruta),
    km: salida.ruta_km,
    paradas: leerParadas(salida.paradas),
    comida: salida.comida,
    repostaje: salida.repostaje,
    vuelta: salida.vuelta,
    llevar: salida.llevar,
    llamadas,
    guardadaEl: `${fechaLarga(ahora).toLowerCase()} a las ${hora(ahora)}`,
    ficha: `/c/${slug}/salidas/${id}`,
  });
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      // Hasta cuándo se guarda en el móvil (luego se borra sola) y qué título enseñar en «Sin cobertura».
      "X-Jauria-Hasta": new Date(new Date(salida.fecha).getTime() + 14 * HORA).toISOString(),
      "X-Jauria-Titulo": encodeURIComponent(`${salida.titulo} · ${fechaLarga(salida.fecha)}`),
    },
  });
}
