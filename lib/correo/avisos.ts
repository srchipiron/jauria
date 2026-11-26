import "server-only";
import { urlDeFoto } from "@/lib/fotos";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import type { Rol, TipoClub } from "@/lib/tipos";
import * as C from "./contenidos";
import type { FilaFicha } from "./diseno";
import { enviarCorreo, sitioDeCorreos } from "./enviar";

// Quién recibe cada correo de Jauría y cuándo. Lo que dice cada uno está en `contenidos.ts`.
// Se llaman con `after()` desde las acciones (la persona no espera a que salga el correo) y desde el recordatorio
// diario (`/api/cron/correos`). Leen con la clave de servicio, pero solo mandan a quien le toca y quiere.

type TipoBaja = "salidas" | "recordatorios" | "club" | "todo";
type Destinatario = { usuario_id: string; email: string; nombre: string; salidas: boolean; recordatorios: boolean; club: boolean; todo: boolean; token: string };
type FilaClub = { id: string; slug: string; nombre: string; color: string | null; logo_ruta: string | null; tipo: TipoClub };
type FilaSalida = C.SalidaEnCorreo & { club_id: string; oficial: boolean; estado: string; creado_por: string | null };

const COLUMNAS_SALIDA = "id, club_id, titulo, fecha, punto_encuentro, encuentro_lat, encuentro_lon, ruta_km, plazas, apuntados, oficial, estado, creado_por";

function enlacesDeBaja(sitio: string, token: string, tipo: TipoBaja) {
  return {
    baja: `${sitio}/correo/baja/${token}?tipo=${tipo}`,
    bajaDirecta: `${sitio}/api/correo/baja?t=${token}&tipo=${tipo}`,
  };
}

const quiere = (d: Destinatario, tipo: Exclude<TipoBaja, "todo">) => d.todo && d[tipo];

async function destinatarios(ids: string[]): Promise<Destinatario[]> {
  const servicio = crearClienteDeServicio();
  if (!servicio || !ids.length) return [];
  const { data } = await servicio.rpc("correo_destinatarios", { p_usuarios: [...new Set(ids)] });
  return (data ?? []) as Destinatario[];
}

async function elClub(id: string): Promise<(C.ClubEnCorreo & { id: string }) | null> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return null;
  const { data } = await servicio.from("clubes").select("id, slug, nombre, color, logo_ruta, tipo").eq("id", id).maybeSingle();
  if (!data) return null;
  const c = data as FilaClub;
  return { id: c.id, slug: c.slug, nombre: c.nombre, color: c.color, tipo: c.tipo, logo: urlDeFoto(c.logo_ruta, "pequena") };
}

async function laSalida(id: string) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return null;
  const { data } = await servicio.from("salidas").select(COLUMNAS_SALIDA).eq("id", id).maybeSingle();
  if (!data) return null;
  const salida = data as FilaSalida;
  const club = await elClub(salida.club_id);
  return club ? { salida, club, servicio } : null;
}

// ---------------------------------------------------------------------------------------------
// Para la gente del club
// ---------------------------------------------------------------------------------------------

/** Invitación personal con email: le llega el enlace para crearse la cuenta. */
export async function correoDeInvitacion(p: { sitio?: string; invitacionId: string; quienInvita?: string | null }) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  const { data: inv } = await servicio.from("invitaciones").select("id, club_id, nombre, email, rol, token, caduca_en").eq("id", p.invitacionId).maybeSingle();
  if (!inv?.email) return;
  const club = await elClub(inv.club_id as string);
  if (!club) return;
  const sitio = sitioDeCorreos(p.sitio);
  const { asunto, correo } = C.invitacion({
    sitio,
    club,
    nombre: inv.nombre as string,
    rol: inv.rol as Rol,
    quienInvita: p.quienInvita ?? null,
    enlace: `${sitio}/c/${club.slug}/unirse/${inv.token as string}`,
    caduca: inv.caduca_en as string,
  });
  await enviarCorreo({ para: inv.email as string, tipo: "invitacion", ref: inv.id as string, asunto, correo });
}

/** Bienvenida al entrar en un club o grupo. */
export async function correoDeBienvenida(p: { sitio?: string; clubId: string; usuarioId: string }) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  // Solo a quien de verdad está dentro de ese club.
  const { data: dentro } = await servicio.from("miembros").select("usuario_id").eq("club_id", p.clubId).eq("usuario_id", p.usuarioId).eq("activo", true).maybeSingle();
  if (!dentro) return;
  const [club, [d]] = await Promise.all([elClub(p.clubId), destinatarios([p.usuarioId])]);
  if (!club || !d || !quiere(d, "club")) return;
  const sitio = sitioDeCorreos(p.sitio);
  const bajas = enlacesDeBaja(sitio, d.token, "club");
  const { asunto, correo } = C.bienvenida({ sitio, club, nombre: d.nombre, baja: bajas.baja });
  await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "bienvenida", ref: club.id, asunto, correo, bajaDirecta: bajas.bajaDirecta });
}

/** Salida oficial nueva: a la gente del club que quiere estos correos (menos a quien la ha creado). */
export async function correoDeSalidaNueva(p: { sitio?: string; salidaId: string }) {
  const datos = await laSalida(p.salidaId);
  if (!datos) return;
  const { salida, club, servicio } = datos;
  if (!salida.oficial || salida.estado !== "programada" || new Date(salida.fecha) < new Date()) return;
  const { data: gente } = await servicio.from("miembros").select("usuario_id").eq("club_id", club.id).eq("activo", true).neq("rol", "simpatizante");
  const ids = ((gente ?? []) as { usuario_id: string }[]).map((g) => g.usuario_id).filter((u) => u !== salida.creado_por);
  const sitio = sitioDeCorreos(p.sitio);
  for (const d of await destinatarios(ids)) {
    if (!quiere(d, "salidas")) continue;
    const bajas = enlacesDeBaja(sitio, d.token, "salidas");
    const { asunto, correo } = C.salidaNueva({ sitio, club, salida, nombre: d.nombre, baja: bajas.baja });
    await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "salida_nueva", ref: salida.id, asunto, correo, bajaDirecta: bajas.bajaDirecta });
  }
}

/** Salida cancelada: a quien estaba apuntado (menos a quien la cancela). */
export async function correoDeSalidaCancelada(p: { sitio?: string; salidaId: string; quien?: string | null }) {
  const datos = await laSalida(p.salidaId);
  if (!datos) return;
  const { salida, club, servicio } = datos;
  if (salida.estado !== "cancelada" || new Date(salida.fecha) < new Date()) return;
  const { data: apuntados } = await servicio.from("asistencias").select("usuario_id").eq("salida_id", salida.id);
  const ids = ((apuntados ?? []) as { usuario_id: string }[]).map((a) => a.usuario_id).filter((u) => u !== p.quien);
  const sitio = sitioDeCorreos(p.sitio);
  for (const d of await destinatarios(ids)) {
    if (!quiere(d, "salidas")) continue;
    const bajas = enlacesDeBaja(sitio, d.token, "salidas");
    const { asunto, correo } = C.salidaCancelada({ sitio, club, salida, nombre: d.nombre, baja: bajas.baja });
    await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "salida_cancelada", ref: salida.id, asunto, correo, bajaDirecta: bajas.bajaDirecta });
  }
}

/** Recordatorio del día antes a quien va (lo lanza `/api/cron/correos` una vez al día por la tarde). */
export async function recordatoriosDeManana(sitioDado?: string) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return { salidas: 0, correos: 0 };
  const sitio = sitioDeCorreos(sitioDado);
  // «Mañana»: de 12 a 36 horas desde ahora (se lanza por la tarde). Cada correo sale una sola vez por salida y persona.
  const desde = new Date(Date.now() + 12 * 3600_000).toISOString();
  const hasta = new Date(Date.now() + 36 * 3600_000).toISOString();
  const { data } = await servicio.from("salidas").select(COLUMNAS_SALIDA).eq("estado", "programada").gte("fecha", desde).lt("fecha", hasta);
  let correos = 0;
  const salidas = (data ?? []) as FilaSalida[];
  for (const salida of salidas) {
    const club = await elClub(salida.club_id);
    if (!club) continue;
    const [{ data: apuntados }, { data: radio }] = await Promise.all([
      servicio.from("asistencias").select("usuario_id").eq("salida_id", salida.id),
      servicio.from("radio_del_club").select("enlace").eq("club_id", club.id).maybeSingle(),
    ]);
    const ids = ((apuntados ?? []) as { usuario_id: string }[]).map((a) => a.usuario_id);
    for (const d of await destinatarios(ids)) {
      if (!quiere(d, "recordatorios")) continue;
      const bajas = enlacesDeBaja(sitio, d.token, "recordatorios");
      const { asunto, correo } = C.recordatorio({ sitio, club, salida, nombre: d.nombre, conRadio: Boolean(radio?.enlace), baja: bajas.baja });
      const r = await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "recordatorio", ref: salida.id, asunto, correo, bajaDirecta: bajas.bajaDirecta });
      if (r === "enviado") correos++;
    }
  }
  return { salidas: salidas.length, correos };
}

/** La administración ha contestado a un aviso de problema. */
export async function correoDeRespuesta(p: { sitio?: string; incidenciaId: string }) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  const { data: inc } = await servicio.from("incidencias").select("id, usuario_id, club_id, respuesta, respondida_en").eq("id", p.incidenciaId).maybeSingle();
  if (!inc?.respuesta) return;
  const [[d], club] = await Promise.all([destinatarios([inc.usuario_id as string]), inc.club_id ? elClub(inc.club_id as string) : Promise.resolve(null)]);
  if (!d || !quiere(d, "club")) return;
  const sitio = sitioDeCorreos(p.sitio);
  const bajas = enlacesDeBaja(sitio, d.token, "club");
  const { asunto, correo } = C.respuesta({
    sitio,
    nombre: d.nombre,
    respuesta: inc.respuesta as string,
    enlace: club ? `${sitio}/c/${club.slug}/avisar` : sitio,
    baja: bajas.baja,
  });
  await enviarCorreo({
    para: d.email,
    usuarioId: d.usuario_id,
    tipo: "respuesta",
    ref: `${inc.id as string}:${(inc.respondida_en as string | null) ?? ""}`,
    asunto,
    correo,
    bajaDirecta: bajas.bajaDirecta,
  });
}

// ---------------------------------------------------------------------------------------------
// Para la administración de Jauría (el dueño): ADMIN_CORREO, uno o varios separados por comas
// ---------------------------------------------------------------------------------------------

export async function correoParaLaAdministracion(p: {
  sitio?: string;
  tipo: C.TipoAdmin;
  ref: string;
  asunto: string;
  titulo: string;
  parrafos: string[];
  ficha?: FilaFicha[];
  ruta: string;
  club?: { nombre: string; color?: string | null } | null;
}) {
  const para = (process.env.ADMIN_CORREO ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!para.length) return;
  const { asunto, correo } = C.paraLaAdministracion({ ...p, sitio: sitioDeCorreos(p.sitio) });
  for (const email of para) await enviarCorreo({ para: email, tipo: `admin_${p.tipo}`, ref: p.ref, asunto, correo });
}
