import "server-only";
import { urlDeFoto } from "@/lib/fotos";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { pideSerSocio, type Genero, type Rol, type TipoClub } from "@/lib/tipos";
import * as C from "./contenidos";
import type { FilaFicha } from "./diseno";
import { enviarCorreo, sitioDeCorreos, type Resultado } from "./enviar";
import { firmaDelCorreo } from "@/lib/firma-correo";
import { fechaLocalAIso, isoAFechaLocal } from "@/lib/formato";
import { leerRuta } from "@/lib/gpx";
import { previsionDeSalida } from "@/lib/tiempo";
import { leerParadas, tiempoDeRuta, type AvisoDelTiempo } from "@/lib/tiempo-ruta";
import { diasHasta, DIAS_DE_AVISO, hoyPeninsular, nombreDeFecha, type TipoDeFecha } from "@/lib/taller";
import { DIAS_DE_MARGEN, diaDeJauria, euros, importeAnual, importeAPagar, telefonoLegible, type Plan } from "@/lib/planes";
import { datosDeCobro } from "@/lib/cobro";

// Quién recibe cada correo de Jauría y cuándo. Lo que dice cada uno está en `contenidos.ts`.
// Se llaman con `after()` desde las acciones (la persona no espera a que salga el correo) y desde el recordatorio
// diario (`/api/cron/correos`). Leen con la clave de servicio, pero solo mandan a quien le toca y quiere.

type TipoBaja = "salidas" | "recordatorios" | "club" | "todo";
type Destinatario = { usuario_id: string; email: string; nombre: string; salidas: boolean; recordatorios: boolean; club: boolean; todo: boolean; token: string };
type FilaClub = {
  id: string;
  slug: string;
  nombre: string;
  color: string | null;
  logo_ruta: string | null;
  portada_ruta: string | null;
  enlace_instagram: string | null;
  enlace_facebook: string | null;
  enlace_web: string | null;
  tipo: TipoClub;
};
type FilaSalida = C.SalidaEnCorreo & { club_id: string; oficial: boolean; estado: string; creado_por: string | null; cartel_ruta: string | null };

const COLUMNAS_SALIDA =
  "id, club_id, titulo, fecha, punto_encuentro, encuentro_lat, encuentro_lon, ruta_km, plazas, apuntados, oficial, estado, creado_por, cartel_ruta";

/** El cartel (en tamaño de correo) y quién va, con su nombre visible (mote si lo tiene). */
async function conCartelYGente(salida: FilaSalida): Promise<FilaSalida> {
  const servicio = crearClienteDeServicio();
  const cartel = urlDeFoto(salida.cartel_ruta, "pequena");
  if (!servicio) return { ...salida, cartel };
  const { data } = await servicio.from("asistencias").select("perfiles(nombre, mote)").eq("salida_id", salida.id).order("apuntado_en").limit(50);
  const nombres = ((data ?? []) as unknown as { perfiles: { nombre: string; mote: string | null } | null }[])
    .map((a) => a.perfiles?.mote?.trim() || a.perfiles?.nombre?.split(" ")[0] || "")
    .filter(Boolean);
  return { ...salida, cartel, gente: { nombres, total: Math.max(salida.apuntados, nombres.length) } };
}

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
  const { data, error } = await servicio.rpc("correo_destinatarios", { p_usuarios: [...new Set(ids)] });
  // Un fallo de la base no es «no hay nadie»: que se note (la tarea diaria lo recoge y lo da por fallado).
  if (error) throw new Error(`destinatarios: ${error.message}`);
  return (data ?? []) as Destinatario[];
}

async function elClub(id: string): Promise<(C.ClubEnCorreo & { id: string }) | null> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return null;
  const { data, error } = await servicio
    .from("clubes")
    .select("id, slug, nombre, color, logo_ruta, portada_ruta, enlace_instagram, enlace_facebook, enlace_web, tipo")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`club: ${error.message}`);
  if (!data) return null;
  const c = data as FilaClub;
  const redes = [
    c.enlace_instagram && { texto: "Instagram", url: c.enlace_instagram },
    c.enlace_facebook && { texto: "Facebook", url: c.enlace_facebook },
    c.enlace_web && { texto: "Web", url: c.enlace_web },
  ].filter((r): r is { texto: string; url: string } => Boolean(r) && /^https:\/\//.test((r as { url: string }).url));
  return {
    id: c.id,
    slug: c.slug,
    nombre: c.nombre,
    color: c.color,
    tipo: c.tipo,
    logo: urlDeFoto(c.logo_ruta, "pequena"),
    portada: urlDeFoto(c.portada_ruta, "pequena"),
    redes,
  };
}

async function laSalida(id: string) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return null;
  const { data } = await servicio.from("salidas").select(COLUMNAS_SALIDA).eq("id", id).maybeSingle();
  if (!data) return null;
  const [salida, club] = await Promise.all([conCartelYGente(data as FilaSalida), elClub((data as FilaSalida).club_id)]);
  return club ? { salida, club, servicio } : null;
}

// ---------------------------------------------------------------------------------------------
// Para la gente del club
// ---------------------------------------------------------------------------------------------

/** Invitación personal con email: le llega el enlace para crearse la cuenta. */
/** `reenvio`: la administración la vuelve a mandar (se anota aparte; si no, se tomaría por repetida y no saldría). */
export async function correoDeInvitacion(p: { sitio?: string; invitacionId: string; quienInvita?: string | null; para?: string | null; reenvio?: boolean }) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  const { data: inv } = await servicio.from("invitaciones").select("id, club_id, nombre, email, rol, token, caduca_en").eq("id", p.invitacionId).maybeSingle();
  // `para`: a quien se manda si la invitación no lleva email (la de presidente de quien pidió el club en «Crea tu club»).
  const para = (inv?.email as string | null) || p.para;
  if (!inv || !para) return;
  const club = await elClub(inv.club_id as string);
  if (!club) return;
  const sitio = sitioDeCorreos(p.sitio);
  const { asunto, correo } = C.invitacion({
    sitio,
    club,
    nombre: inv.nombre as string,
    rol: inv.rol as Rol,
    quienInvita: p.quienInvita ?? null,
    // Si la invitación no lleva email (la de quien pidió su club), el enlace lo lleva para dejarlo ya escrito al crear la
    // cuenta, sin atarla a él: puede usar otro.
    enlace: `${sitio}/c/${club.slug}/unirse/${inv.token as string}?${inv.email ? "" : `email=${encodeURIComponent(para)}&`}firma=${firmaDelCorreo(inv.token as string, para)}`,
    caduca: inv.caduca_en as string,
  });
  return enviarCorreo({ para, tipo: "invitacion", ref: p.reenvio ? `${inv.id as string}:${Date.now()}` : (inv.id as string), asunto, correo });
}

/** «Crea tu club o grupo»: el correo con el botón que lo crea (migración 142). */
export async function correoParaCrearClub(p: { sitio?: string; para: string; nombre: string; club: string; grupo: boolean; clave: string; reenvio?: boolean }) {
  const sitio = sitioDeCorreos(p.sitio);
  const { asunto, correo } = C.confirmarAlta({ sitio, nombre: p.nombre, club: p.club, grupo: p.grupo, enlace: `${sitio}/crear/confirmar/${p.clave}` });
  return enviarCorreo({ para: p.para, tipo: "confirmar_alta", ref: p.reenvio ? `${p.clave}:${Date.now()}` : p.clave, asunto, correo });
}

/** Bienvenida al entrar en un club o grupo. */
export async function correoDeBienvenida(p: { sitio?: string; clubId: string; usuarioId: string }) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  // Solo a quien de verdad está dentro de ese club.
  const { data: dentro } = await servicio.from("miembros").select("usuario_id, alta_en").eq("club_id", p.clubId).eq("usuario_id", p.usuarioId).eq("activo", true).maybeSingle();
  if (!dentro) return;
  // Quien vuelve conserva su alta de siempre: a esa persona no se le da la bienvenida otra vez.
  if (new Date(dentro.alta_en as string).getTime() < Date.now() - 24 * 3600_000) return;
  const [club, [d]] = await Promise.all([elClub(p.clubId), destinatarios([p.usuarioId])]);
  if (!club || !d || !quiere(d, "club")) return;
  const sitio = sitioDeCorreos(p.sitio);
  const bajas = enlacesDeBaja(sitio, d.token, "club");
  const { asunto, correo } = C.bienvenida({ sitio, club, nombre: d.nombre, baja: bajas.baja });
  await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "bienvenida", ref: club.id, asunto, correo, bajaDirecta: bajas.bajaDirecta });
}

/** Ya es de pleno derecho (era simpatizante o aspirante): lo mira la base de datos, no quien cambia el rol. */
export async function correoDePasoASocio(p: { sitio?: string; clubId: string; usuarioId: string }) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  const { data: m } = await servicio.from("miembros").select("pasa_a_socio_en").eq("club_id", p.clubId).eq("usuario_id", p.usuarioId).eq("activo", true).maybeSingle();
  // Solo si acaba de pasar (hace menos de 10 minutos): un cambio de rol cualquiera no manda nada.
  if (!m?.pasa_a_socio_en || new Date(m.pasa_a_socio_en as string).getTime() < Date.now() - 10 * 60_000) return;
  const [club, [d]] = await Promise.all([elClub(p.clubId), destinatarios([p.usuarioId])]);
  if (!club || !d || !quiere(d, "club")) return;
  const sitio = sitioDeCorreos(p.sitio);
  const bajas = enlacesDeBaja(sitio, d.token, "club");
  const { asunto, correo } = C.pasaASocio({ sitio, club, nombre: d.nombre, baja: bajas.baja });
  await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "pasa_a_socio", ref: `${club.id}:${m.pasa_a_socio_en as string}`, asunto, correo, bajaDirecta: bajas.bajaDirecta });
}

/** La administración ha dado por bueno un club o grupo nuevo: se lo cuenta a quien lo lleva. */
export async function correoDeClubRevisado(p: { sitio?: string; clubId: string }) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  const { data: jefes } = await servicio.from("miembros").select("usuario_id").eq("club_id", p.clubId).eq("rol", "presidente").eq("activo", true);
  const ids = ((jefes ?? []) as { usuario_id: string }[]).map((j) => j.usuario_id);
  const [club, gente] = await Promise.all([elClub(p.clubId), destinatarios(ids)]);
  if (!club) return;
  const sitio = sitioDeCorreos(p.sitio);
  for (const d of gente) {
    if (!quiere(d, "club")) continue;
    const bajas = enlacesDeBaja(sitio, d.token, "club");
    const { asunto, correo } = C.clubRevisado({ sitio, club, nombre: d.nombre, baja: bajas.baja });
    await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "club_revisado", ref: club.id, asunto, correo, bajaDirecta: bajas.bajaDirecta });
  }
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

/** Quién va a una salida y tiene cuenta: los apuntados y los inscritos (también quien viene de visita desde otro club). */
async function quienesVan(salidaId: string): Promise<string[]> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return [];
  const [a, i] = await Promise.all([
    servicio.from("asistencias").select("usuario_id").eq("salida_id", salidaId),
    servicio.from("inscripciones").select("usuario_id").eq("salida_id", salidaId).not("usuario_id", "is", null),
  ]);
  if (a.error || i.error) throw new Error(`quiénes van: ${(a.error ?? i.error)!.message}`);
  return [...new Set([...(a.data ?? []), ...(i.data ?? [])].map((x) => x.usuario_id as string))];
}

/** Los inscritos sin cuenta que dejaron su email (se apuntaron desde la web): también cuentan con la salida. */
async function inscritosDeFuera(salidaId: string): Promise<{ email: string; nombre: string }[]> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return [];
  const { data, error } = await servicio.from("inscripciones").select("email, nombre").eq("salida_id", salidaId).is("usuario_id", null).not("email", "is", null).limit(500);
  if (error) throw new Error(`inscritos: ${error.message}`);
  return ((data ?? []) as { email: string; nombre: string }[]).map((i) => ({ email: i.email, nombre: i.nombre.split(" ")[0] ?? "" }));
}

/** Quién es del club que organiza: a los demás (de visita o inscritos) el botón no les puede llevar a una pantalla de dentro. */
async function losDelClub(clubId: string, ids: string[]): Promise<Set<string>> {
  const servicio = crearClienteDeServicio();
  if (!servicio || !ids.length) return new Set();
  const { data, error } = await servicio.from("miembros").select("usuario_id").eq("club_id", clubId).eq("activo", true).in("usuario_id", ids);
  if (error) throw new Error(`los del club: ${error.message}`);
  return new Set(((data ?? []) as { usuario_id: string }[]).map((m) => m.usuario_id));
}

/** Salida cancelada: a quien estaba apuntado (menos a quien la cancela). */
export async function correoDeSalidaCancelada(p: { sitio?: string; salidaId: string; quien?: string | null }) {
  const datos = await laSalida(p.salidaId);
  if (!datos) return;
  const { salida, club, servicio } = datos;
  if (salida.estado !== "cancelada" || new Date(salida.fecha) < new Date()) return;
  // Una salida se puede cancelar, volver a poner en pie y cancelar otra vez: cada cancelación lleva su aviso.
  const { data: marca } = await servicio.from("salidas").select("cancelada_en").eq("id", salida.id).maybeSingle();
  const ref = `${salida.id}:${(marca?.cancelada_en as string | null) ?? ""}`;
  const ids = (await quienesVan(salida.id)).filter((u) => u !== p.quien);
  const sitio = sitioDeCorreos(p.sitio);
  const dentro = await losDelClub(club.id, ids);
  for (const i of await inscritosDeFuera(salida.id)) {
    const { asunto, correo } = C.salidaCancelada({ sitio, club, salida, nombre: i.nombre, deFuera: true });
    await enviarCorreo({ para: i.email, tipo: "salida_cancelada", ref, asunto, correo });
  }
  for (const d of await destinatarios(ids)) {
    // A quien iba se le avisa siempre (salvo que haya apagado todos los correos): no es una novedad, es que ya no hay salida.
    if (!d.todo) continue;
    const bajas = enlacesDeBaja(sitio, d.token, "todo");
    const { asunto, correo } = C.salidaCancelada({ sitio, club, salida, nombre: d.nombre, baja: bajas.baja, deFuera: !dentro.has(d.usuario_id) });
    await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "salida_cancelada", ref, asunto, correo, bajaDirecta: bajas.bajaDirecta });
  }
}

/** La salida ha cambiado de día, hora o punto, o vuelve tras cancelarla: a quien va (menos a quien la cambió). Lo que
 * ha cambiado lo apunta la base de datos (`salidas.cambiada_en`); si no hay cambio de verdad, no sale nada. */
export async function correoDeSalidaCambiada(p: { sitio?: string; salidaId: string; quien?: string | null; vuelve?: boolean }) {
  const datos = await laSalida(p.salidaId);
  if (!datos) return;
  const { salida, club, servicio } = datos;
  const { data: marca } = await servicio.from("salidas").select("cambiada_en").eq("id", salida.id).maybeSingle();
  const cambiada = (marca?.cambiada_en as string | null) ?? null;
  // Solo si el cambio es de ahora mismo (lo acaba de marcar la base de datos) y la salida sigue en pie y por venir.
  if (salida.estado !== "programada" || new Date(salida.fecha) < new Date() || !cambiada || Date.parse(cambiada) < Date.now() - 5 * 60_000) return;
  const ids = (await quienesVan(salida.id)).filter((u) => u !== p.quien);
  const sitio = sitioDeCorreos(p.sitio);
  const ref = `${salida.id}:${cambiada}`;
  const dentro = await losDelClub(club.id, ids);
  for (const i of await inscritosDeFuera(salida.id)) {
    const { asunto, correo } = C.salidaCambiada({ sitio, club, salida, nombre: i.nombre, vuelve: p.vuelve, deFuera: true });
    await enviarCorreo({ para: i.email, tipo: "salida_cambiada", ref, asunto, correo });
  }
  for (const d of await destinatarios(ids)) {
    // Como al cancelar: a quien va se le avisa siempre (salvo que haya apagado todos los correos).
    if (!d.todo) continue;
    const bajas = enlacesDeBaja(sitio, d.token, "todo");
    const { asunto, correo } = C.salidaCambiada({ sitio, club, salida, nombre: d.nombre, vuelve: p.vuelve, baja: bajas.baja, deFuera: !dentro.has(d.usuario_id) });
    await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "salida_cambiada", ref, asunto, correo, bajaDirecta: bajas.bajaDirecta });
  }
}

/** Apunta como «sin confirmar» el correo de una cuenta recién creada. Se espera a que quede hecho (no va en `after`). */
export async function apuntarSinConfirmar(usuarioId: string) {
  const { error } = (await crearClienteDeServicio()?.from("correo_verificado").upsert({ usuario_id: usuarioId }, { onConflict: "usuario_id", ignoreDuplicates: true })) ?? { error: null };
  if (error) console.error(`[correo] sin apuntar como «sin confirmar»: ${error.message}`);
}

/**
 * A una cuenta sin comprobar el correo (entró por el enlace abierto o con una invitación que no abrió desde él), el
 * enlace para confirmarlo. Hasta entonces, Jauría no le manda nada más.
 * También sirve para reenviarlo (como mucho uno cada 10 minutos).
 */
export async function correoParaConfirmar(p: { sitio?: string; usuarioId: string; clubId?: string | null}): Promise<Resultado | "confirmado" | "reciente"> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return "error";
  const { data: fila } = await servicio.from("correo_verificado").select("token, verificado_en, mandado_en").eq("usuario_id", p.usuarioId).maybeSingle();
  if (!fila || fila.verificado_en) return "confirmado";
  if (fila.mandado_en && new Date(fila.mandado_en as string).getTime() > Date.now() - 10 * 60_000) return "reciente";
  const [{ data: cuenta }, { data: perfil }, club] = await Promise.all([
    servicio.auth.admin.getUserById(p.usuarioId),
    servicio.from("perfiles").select("nombre, mote").eq("id", p.usuarioId).maybeSingle(),
    p.clubId ? elClub(p.clubId) : Promise.resolve(null),
  ]);
  const email = cuenta?.user?.email;
  if (!email) return "error";
  const sitio = sitioDeCorreos(p.sitio);
  const nombre = ((perfil?.mote as string | null)?.trim() || (perfil?.nombre as string | undefined) || "").split(" ")[0] || "";
  const { asunto, correo } = C.confirmarCorreo({ sitio, club, nombre, enlace: `${sitio}/correo/confirmar/${fila.token as string}` });
  await servicio.from("correo_verificado").update({ mandado_en: new Date().toISOString() }).eq("usuario_id", p.usuarioId);
  const r = await enviarCorreo({ para: email, usuarioId: p.usuarioId, tipo: "confirmar_correo", ref: `${fila.token as string}:${Date.now()}`, asunto, correo });
  // Si no ha salido, que se pueda volver a pedir ya (la hora se apunta antes para que dos toques no manden dos).
  if (r !== "enviado") await servicio.from("correo_verificado").update({ mandado_en: fila.mandado_en }).eq("usuario_id", p.usuarioId);
  return r;
}

/** Ha quedado sitio en una salida completa: a quien estaba en la lista de espera (una vez por salida y persona). */
export async function correoDeHueco(p: { sitio?: string; salidaId: string }) {
  const datos = await laSalida(p.salidaId);
  if (!datos) return;
  const { salida, club, servicio } = datos;
  if (salida.estado !== "programada" || new Date(salida.fecha) < new Date()) return;
  // La misma regla que la lista de espera (cuenta también la inscripción, que comparte cupo con la salida).
  const { data: completa } = await servicio.rpc("salida_completa", { p_salida: salida.id });
  if (completa !== false) return;
  const { data: esperan } = await servicio.from("salida_espera").select("usuario_id").eq("salida_id", salida.id).order("creado_en").limit(40);
  // Solo a quien sigue en el club (quien se fue o fue dado de baja no recibe los datos de la salida).
  const { data: siguen } = await servicio.from("miembros").select("usuario_id").eq("club_id", club.id).eq("activo", true)
    .in("usuario_id", ((esperan ?? []) as { usuario_id: string }[]).map((e) => e.usuario_id));
  const ids = ((siguen ?? []) as { usuario_id: string }[]).map((e) => e.usuario_id);
  const sitio = sitioDeCorreos(p.sitio);
  for (const d of await destinatarios(ids)) {
    if (!quiere(d, "salidas")) continue;
    const bajas = enlacesDeBaja(sitio, d.token, "salidas");
    const { asunto, correo } = C.hueco({ sitio, club, salida, nombre: d.nombre, baja: bajas.baja });
    await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "hueco", ref: salida.id, asunto, correo, bajaDirecta: bajas.bajaDirecta });
  }
}

/** Alguien ha pedido entrar desde la web: a quien lleva la gente del club (no a la administración de Jauría). */
export async function correoDeSolicitud(p: { sitio?: string; clubId: string; email: string }) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  // La solicitud de hace un momento (si era repetida, la base de datos no guardó otra y aquí sale la de antes, que ya avisó).
  // `ilike` para no distinguir mayúsculas, con los comodines escapados (un «_» del email no vale por cualquier letra).
  const email = p.email.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data: sol } = await servicio.from("solicitudes").select("id, nombre, moto, mensaje, creado_en, usuario_id").eq("club_id", p.clubId)
    .ilike("email", email).eq("estado", "pendiente").order("creado_en", { ascending: false }).limit(1).maybeSingle();
  if (!sol || new Date(sol.creado_en as string).getTime() < Date.now() - 10 * 60_000) return;
  const club = await elClub(p.clubId);
  if (!club) return;
  // Si ya está dentro (lo pide desde la app), el correo lo dice con su papel y en su género.
  let yaDentro: string | null = null;
  if (sol.usuario_id) {
    const { data: perfil } = await servicio.from("perfiles").select("genero").eq("id", sol.usuario_id as string).maybeSingle();
    yaDentro = pideSerSocio(club.tipo, (perfil?.genero as Genero | null) ?? null);
  }
  // Quien lleva la gente en ese club, por su papel o porque se le ha dado (o quitado) a mano.
  const sitio = sitioDeCorreos(p.sitio);
  for (const d of await destinatarios(await quienesTienen(p.clubId, "socios.gestionar"))) {
    if (!quiere(d, "club")) continue;
    const bajas = enlacesDeBaja(sitio, d.token, "club");
    const { asunto, correo } = C.solicitud({
      sitio,
      club,
      nombre: d.nombre,
      quien: sol.nombre as string,
      moto: sol.moto as string | null,
      mensaje: sol.mensaje as string | null,
      baja: bajas.baja,
      yaDentro,
    });
    // Como mucho uno por hora y club a cada persona: si llegan varias, el resto se ve en la campana y en el panel.
    const hora = new Date().toISOString().slice(0, 13);
    await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "solicitud", ref: `${p.clubId}:${hora}`, asunto, correo, bajaDirecta: bajas.bajaDirecta });
  }
}

/**
 * El mal tiempo de mañana para el recordatorio (v0.64.13, del compendio de los estudios: «aviso de la víspera si
 * cambia el tiempo»). Con trazado, los avisos de la ruta a la hora de paso; sin él, la lluvia en el punto de encuentro
 * desde la hora de salida. El calor no se cuenta aquí: no cambia el plan como la lluvia o el viento.
 */
async function malTiempoDeManana(id: string, fila: FilaSalida): Promise<AvisoDelTiempo[]> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return [];
  try {
    const { data } = await servicio.from("salidas").select("ruta, paradas, vuelta, comida").eq("id", id).maybeSingle();
    const ruta = leerRuta(data?.ruta);
    if (ruta) {
      const t = await tiempoDeRuta({ ruta, salidaIso: fila.fecha, paradas: leerParadas(data?.paradas), vuelta: data?.vuelta ?? null, comida: data?.comida ?? null });
      return (t?.avisos ?? []).filter((a) => a.tipo !== "calor");
    }
    const p = await previsionDeSalida(fila.encuentro_lat, fila.encuentro_lon, fila.fecha);
    const hora = Number(new Intl.DateTimeFormat("es-ES", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Madrid" }).format(new Date(fila.fecha)));
    const lluvia = (p?.horas ?? []).filter((h) => h.hora >= hora && (h.lluvia ?? 0) >= 40).sort((a, b) => (b.lluvia ?? 0) - (a.lluvia ?? 0))[0];
    return lluvia ? [{ tipo: "lluvia", texto: `Hasta un ${lluvia.lluvia} % de probabilidad de lluvia sobre las ${lluvia.hora}:00: lleva el traje de agua.` }] : [];
  } catch {
    // Sin previsión (Open-Meteo caído) el recordatorio sale igual, sin el tiempo.
    return [];
  }
}

/** El día de mañana en España, de 0:00 a 0:00. */
export function manana(ahora = new Date()) {
  const hoy = isoAFechaLocal(ahora.toISOString()).slice(0, 10);
  const dia = (n: number) => new Date(Date.parse(`${hoy}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  return { desde: fechaLocalAIso(`${dia(1)}T00:00`)!, hasta: fechaLocalAIso(`${dia(2)}T00:00`)! };
}

/** Recordatorio del día antes a quien va (lo lanza `/api/cron/correos` una vez al día por la tarde). */
export async function recordatoriosDeManana(sitioDado?: string) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return { salidas: 0, correos: 0 };
  const sitio = sitioDeCorreos(sitioDado);
  // «Mañana» es el día de mañana en España, entero (la hora a la que se lanza baila de un día a otro: contando horas
  // desde ahora quedaban huecos). Cada correo sale una sola vez por salida y persona.
  const { desde, hasta } = manana();
  const lasDeManana = () => servicio.from("salidas").select(`${COLUMNAS_SALIDA}, abrir_obligatorio, clubes!inner(activo)`).eq("clubes.activo", true)
    .eq("estado", "programada").gte("fecha", desde).lt("fecha", hasta);
  // Es una vez al día y mañana ya no valen: si la base falla, se prueba otra vez y, si no, que la tarea salga como fallada.
  let { data, error } = await lasDeManana();
  if (error) ({ data, error } = await lasDeManana());
  if (error) throw new Error(`salidas de mañana: ${error.message}`);
  let correos = 0;
  const salidas = (data ?? []) as FilaSalida[];
  // Quien ya tiene hoy el aviso de «sin punto» y lo pone después no recibe también el recordatorio en la repesca.
  const { data: avisados } = await servicio.from("correos_enviados").select("ref, usuario_id").eq("tipo", "sin_punto").eq("estado", "enviado")
    .in("ref", salidas.map((s) => `${s.id}:${s.fecha.slice(0, 10)}`));
  const conAviso = new Set(((avisados ?? []) as { ref: string; usuario_id: string | null }[]).map((a) => `${a.ref}:${a.usuario_id}`));
  for (const fila of salidas) {
    const [salida, club] = await Promise.all([conCartelYGente(fila), elClub(fila.club_id)]);
    if (!club) continue;
    const [{ data: apuntados, error: sinApuntados }, { data: inscritos, error: sinInscritos }, deFuera, { data: radio }] = await Promise.all([
      servicio.from("asistencias").select("usuario_id").eq("salida_id", salida.id).not("fue", "is", false),
      servicio.from("inscripciones").select("usuario_id").eq("salida_id", salida.id).not("usuario_id", "is", null),
      inscritosDeFuera(salida.id),
      servicio.from("radio_del_club").select("app").eq("club_id", club.id).maybeSingle(),
    ]);
    if (sinApuntados || sinInscritos) throw new Error(`apuntados: ${(sinApuntados ?? sinInscritos)!.message}`);
    // Con «Usamos nuestros intercomunicadores» no hay llamada a la que entrar: el recordatorio no la nombra.
    const conRadio = Boolean(radio) && (radio as { app: string }).app !== "intercom";
    // (Para abrirla solo cuentan los apuntados: los inscritos de fuera no pueden tocar «Estoy aquí».)
    // Los inscritos también van: con cuenta (de este club o de visita) o sin ella, con el email que dejaron.
    const ids = [...new Set(([...(apuntados ?? []), ...(inscritos ?? [])] as { usuario_id: string }[]).map((a) => a.usuario_id))];
    if (!ids.length && !deFuera.length) continue;
    const dentro = await losDelClub(club.id, ids);
    const tiempo = await malTiempoDeManana(salida.id, fila);
    // Quien lleva una salida que hay que abrir y sigue sin el punto en el mapa recibe, más abajo, el aviso de ponerlo: con ese ya basta, no se le manda además el recordatorio (eran dos correos la víspera).
    const hayQueAbrirla = Boolean((fila as FilaSalida & { abrir_obligatorio?: boolean }).abrir_obligatorio);
    const sinPunto = hayQueAbrirla && fila.encuentro_lat == null;
    const ref = `${salida.id}:${desde.slice(0, 10)}`;
    const conCuenta = await destinatarios(ids);
    for (const d of conCuenta) {
      if (!quiere(d, "recordatorios")) continue;
      if (sinPunto && d.usuario_id === fila.creado_por) continue;
      if (conAviso.has(`${fila.id}:${fila.fecha.slice(0, 10)}:${d.usuario_id}`)) continue;
      const bajas = enlacesDeBaja(sitio, d.token, "recordatorios");
      const { asunto, correo } = C.recordatorio({ sitio, club, salida, nombre: d.nombre, conRadio, tiempo, abre: hayQueAbrirla && d.usuario_id === fila.creado_por ? (apuntados ?? []).length : null, deFuera: !dentro.has(d.usuario_id), baja: bajas.baja });
      const r = await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "recordatorio", ref, asunto, correo, bajaDirecta: bajas.bajaDirecta });
      if (r === "enviado") correos++;
    }
    // Al final y sin quien ya va con su cuenta: si no, recibiría esta versión en vez de la suya (o sin quererla).
    const suyos = new Set(conCuenta.map((d) => d.email.toLowerCase()));
    for (const i of deFuera) {
      if (suyos.has(i.email.toLowerCase())) continue;
      const { asunto, correo } = C.recordatorio({ sitio, club, salida, nombre: i.nombre, conRadio: false, tiempo, deFuera: true });
      if ((await enviarCorreo({ para: i.email, tipo: "recordatorio", ref, asunto, correo })) === "enviado") correos++;
    }
  }
  // A quien lleva una salida que hay que abrir y sigue sin el punto en el mapa: con él los demás saben llegar.
  const { data: sinPunto, error: sinMirar } = await servicio.from("salidas").select(`${COLUMNAS_SALIDA}, abrir_obligatorio, clubes!inner(activo)`).eq("clubes.activo", true)
    .eq("estado", "programada").eq("abrir_obligatorio", true).is("encuentro_lat", null).not("creado_por", "is", null)
    .gt("fecha", new Date().toISOString()).lt("fecha", hasta);
  if (sinMirar) throw new Error(`salidas sin punto: ${sinMirar.message}`);
  for (const fila of (sinPunto ?? []) as FilaSalida[]) {
    const [club, [d]] = await Promise.all([elClub(fila.club_id), destinatarios([fila.creado_por!])]);
    if (!club || !d || !quiere(d, "recordatorios")) continue;
    const bajas = enlacesDeBaja(sitio, d.token, "recordatorios");
    const { asunto, correo } = C.salidaSinPunto({ sitio, club, salida: fila, nombre: d.nombre, van: fila.apuntados, baja: bajas.baja });
    const r = await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "sin_punto", ref: `${fila.id}:${fila.fecha.slice(0, 10)}`, asunto, correo, bajaDirecta: bajas.bajaDirecta });
    if (r === "enviado") correos++;
  }
  return { salidas: salidas.length, correos };
}

/**
 * «Lo que se mueve en tu club»: para que quien lleva un tiempo sin entrar vea que la app está viva, sin resultar pesado.
 * Reglas: solo los jueves (antes del fin de semana), solo clubes con algo que contar (salida a la vista o noticia
 * reciente), solo a quien lleva más de 10 días sin entrar, como mucho uno cada 28 días por persona y 60 por tanda.
 * Respeta «No quiero correos del club». `forzar` salta lo del jueves (para probarlo).
 */
export async function resumenesDelClub(opciones: { sitio?: string; forzar?: boolean } = {}) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return { clubes: 0, correos: 0 };
  const diaDeLaSemana = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Madrid", weekday: "short" }).format(new Date());
  if (!opciones.forzar && diaDeLaSemana !== "Thu") return { clubes: 0, correos: 0 };
  const sitio = sitioDeCorreos(opciones.sitio);
  const ahora = Date.now();
  const hace = (dias: number) => new Date(ahora - dias * 86400000).toISOString();
  const TOPE_POR_TANDA = 60;

  // A quién no: quien ya recibió uno hace poco y quien ha entrado estos días (abrió pantallas o miró el chat).
  const [{ data: yaMandados }, { data: vistas }, { data: chats }, { data: clubes }] = await Promise.all([
    servicio.from("correos_enviados").select("usuario_id").eq("tipo", "resumen").eq("estado", "enviado").gte("creado_en", hace(28)).limit(5000),
    servicio.from("metricas").select("usuario_id").not("usuario_id", "is", null).gte("creado_en", hace(10)).limit(20000),
    servicio.from("chat_vistos").select("usuario_id").gte("visto_en", hace(10)).limit(20000),
    servicio.from("clubes").select("id").eq("activo", true).limit(500),
  ]);
  const fuera = new Set<string>();
  for (const fila of [...(yaMandados ?? []), ...(vistas ?? []), ...(chats ?? [])] as { usuario_id: string | null }[]) if (fila.usuario_id) fuera.add(fila.usuario_id);

  let correos = 0;
  let conNovedades = 0;
  for (const { id: clubId } of (clubes ?? []) as { id: string }[]) {
    if (correos >= TOPE_POR_TANDA) break;
    const [{ data: salidas }, { data: noticias }, { count: mensajes }] = await Promise.all([
      servicio.from("salidas").select("id, titulo, fecha, apuntados").eq("club_id", clubId).eq("estado", "programada").eq("oficial", true)
        .gte("fecha", new Date(ahora).toISOString()).lte("fecha", new Date(ahora + 21 * 86400000).toISOString()).order("fecha").limit(3),
      servicio.from("noticias").select("titulo").eq("club_id", clubId).gte("publicada_en", hace(14)).order("publicada_en", { ascending: false }).limit(5),
      servicio.from("chat_mensajes").select("id", { count: "exact", head: true }).eq("club_id", clubId).eq("canal", "general").gte("creado_en", hace(14)),
    ]);
    const proximas = (salidas ?? []) as { id: string; titulo: string; fecha: string; apuntados: number }[];
    const nuevas = (noticias ?? []) as { titulo: string }[];
    // Sin salida a la vista ni noticia reciente no hay nada que contar: no se escribe.
    if (!proximas.length && !nuevas.length) continue;
    const club = await elClub(clubId);
    if (!club) continue;
    conNovedades++;
    // Ni a quien acaba de llegar al club (lleva menos de 10 días) ni a quien ha entrado estos días.
    const { data: miembros } = await servicio.from("miembros").select("usuario_id").eq("club_id", clubId).eq("activo", true).neq("rol", "simpatizante").lt("alta_en", hace(10)).limit(1000);
    const candidatos = ((miembros ?? []) as { usuario_id: string }[]).map((m) => m.usuario_id).filter((u) => !fuera.has(u));
    const { data: accesos, error: sinAccesos } = candidatos.length ? await servicio.rpc("correo_ultimos_accesos", { p_usuarios: candidatos }) : { data: [], error: null };
    // Si no se puede saber cuándo entraron, no se escribe a nadie: mejor callar que molestar.
    if (sinAccesos) continue;
    const recientes = new Set(((accesos ?? []) as { usuario_id: string; ultimo_acceso: string | null }[]).filter((a) => a.ultimo_acceso && a.ultimo_acceso >= hace(10)).map((a) => a.usuario_id));
    const ids = candidatos.filter((u) => !recientes.has(u));
    // Quién va ya a cada salida (quien la organiza va siempre): a esos no se les invita, se les recuerda.
    const { data: vanYa } = proximas.length && ids.length
      ? await servicio.from("asistencias").select("salida_id, usuario_id").in("salida_id", proximas.map((s) => s.id)).in("usuario_id", ids).limit(5000)
      : { data: [] };
    const va = new Set(((vanYa ?? []) as { salida_id: string; usuario_id: string }[]).map((a) => `${a.salida_id}:${a.usuario_id}`));
    for (const d of await destinatarios(ids)) {
      if (correos >= TOPE_POR_TANDA) break;
      if (!quiere(d, "club")) continue;
      const bajas = enlacesDeBaja(sitio, d.token, "club");
      const { asunto, correo } = C.resumenDelClub({ sitio, club, nombre: d.nombre, salidas: proximas.map((s) => ({ ...s, vas: va.has(`${s.id}:${d.usuario_id}`) })), noticias: { cuantas: nuevas.length, ultima: nuevas[0]?.titulo ?? null }, mensajes: mensajes ?? 0, baja: bajas.baja });
      const r = await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "resumen", ref: `${clubId}:${hoyPeninsular()}`, asunto, correo, bajaDirecta: bajas.bajaDirecta });
      if (r === "enviado") correos++;
      // Quien está en varios clubes recibe uno solo.
      fuera.add(d.usuario_id);
    }
  }
  return { clubes: conNovedades, correos };
}

/**
 * Puesta en marcha (lo lanza el recordatorio diario): a quien lleva un club o grupo creado hace 3 días (y otra vez a
 * los 10) que aún no ha arrancado (menos de 4 personas o ninguna salida), qué le falta y un botón al siguiente paso.
 * Solo si no ha entrado en la app estos dos últimos días (si entra, ya lo ve en «Pon en marcha tu club»). Cada vez,
 * una sola vez por club y persona. Para el plan de negocio: muchos clubes se crean y se quedan con una persona.
 */
export async function arranqueDeClubes(sitioDado?: string) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return { clubes: 0, correos: 0 };
  const sitio = sitioDeCorreos(sitioDado);
  const ahora = Date.now();
  const hace = (dias: number) => new Date(ahora - dias * 86400000).toISOString();
  // De 3 a 12 días: el primero entre el día 3 y el 9; el segundo desde el 10 (y hasta el 12, por si un día no se lanzó).
  const { data: clubes } = await servicio.from("clubes").select("id, creado_en").eq("activo", true).lte("creado_en", hace(3)).gte("creado_en", hace(12)).limit(200);
  let correos = 0;
  let parados = 0;
  for (const c of (clubes ?? []) as { id: string; creado_en: string }[]) {
    const vez: 1 | 2 = Date.parse(c.creado_en) <= Date.parse(hace(10)) ? 2 : 1;
    const [{ count: gente }, { count: salidas }] = await Promise.all([
      servicio.from("miembros").select("usuario_id", { count: "exact", head: true }).eq("club_id", c.id).eq("activo", true),
      servicio.from("salidas").select("id", { count: "exact", head: true }).eq("club_id", c.id),
    ]);
    if ((gente ?? 0) >= 4 && (salidas ?? 0) > 0) continue;
    parados++;
    const ids = await quienesAdministran(c.id);
    if (!ids.length) continue;
    const { data: accesos, error } = await servicio.rpc("correo_ultimos_accesos", { p_usuarios: ids });
    // Si no se puede saber cuándo entraron, no se escribe: mejor callar que molestar.
    if (error) continue;
    const recientes = new Set(((accesos ?? []) as { usuario_id: string; ultimo_acceso: string | null }[]).filter((a) => a.ultimo_acceso && a.ultimo_acceso >= hace(2)).map((a) => a.usuario_id));
    const club = await elClub(c.id);
    if (!club) continue;
    for (const d of await destinatarios(ids.filter((u) => !recientes.has(u)))) {
      if (!quiere(d, "club")) continue;
      const bajas = enlacesDeBaja(sitio, d.token, "club");
      const { asunto, correo } = C.arranqueDelClub({ sitio, club, nombre: d.nombre, vez, gente: gente ?? 0, salidas: salidas ?? 0, baja: bajas.baja });
      const r = await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "arranque", ref: `${c.id}:${vez}`, asunto, correo, bajaDirecta: bajas.bajaDirecta });
      if (r === "enviado") correos++;
    }
  }
  return { clubes: parados, correos };
}

/**
 * Sin salida a la vista (lo lanza el recordatorio diario, solo los martes, para que dé tiempo a quedar el finde): a quien
 * lleva un club o grupo que ya ha rodado con Jauría (alguna salida hecha) pero lleva 10 días o más sin ninguna y no tiene
 * ninguna por delante. Va a quien puede crear salidas oficiales y no ha entrado estos dos últimos días (si entra, ya ve
 * en el inicio el botón de crear la próxima). Como mucho una vez cada cuatro semanas por club y persona. El 14/12/2026
 * ninguno de los tres clubes de pruebas tenía salidas por delante y «Rutas abiertas» salía vacía.
 */
export async function sinSalidaALaVista(opciones: { forzar?: boolean; sitio?: string } = {}) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return { clubes: 0, correos: 0 };
  const diaDeLaSemana = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Madrid", weekday: "short" }).format(new Date());
  if (!opciones.forzar && diaDeLaSemana !== "Tue") return { clubes: 0, correos: 0 };
  const sitio = sitioDeCorreos(opciones.sitio);
  const ahora = Date.now();
  const hace = (dias: number) => new Date(ahora - dias * 86400000).toISOString();
  // Cuatro semanas por tanda: la referencia del correo cambia cada 28 días y cada correo sale una vez por referencia.
  const tanda = Math.floor(ahora / (28 * 86400000));
  const { data: clubes } = await servicio.from("clubes").select("id").eq("activo", true).lte("creado_en", hace(14)).limit(500);
  let quietos = 0;
  let correos = 0;
  for (const { id } of (clubes ?? []) as { id: string }[]) {
    const [{ count: porDelante }, { data: ultima }] = await Promise.all([
      servicio.from("salidas").select("id", { count: "exact", head: true }).eq("club_id", id).eq("estado", "programada").gt("fecha", new Date(ahora).toISOString()),
      servicio.from("salidas").select("titulo, fecha").eq("club_id", id).eq("estado", "programada").lte("fecha", new Date(ahora).toISOString()).order("fecha", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if ((porDelante ?? 0) > 0 || !ultima || (ultima as { fecha: string }).fecha > hace(10)) continue;
    quietos++;
    const ids = await quienesTienen(id, "salidas.organizar");
    if (!ids.length) continue;
    const { data: accesos, error } = await servicio.rpc("correo_ultimos_accesos", { p_usuarios: ids });
    // Si no se puede saber cuándo entraron, no se escribe: mejor callar que molestar.
    if (error) continue;
    const recientes = new Set(((accesos ?? []) as { usuario_id: string; ultimo_acceso: string | null }[]).filter((a) => a.ultimo_acceso && a.ultimo_acceso >= hace(2)).map((a) => a.usuario_id));
    const club = await elClub(id);
    if (!club) continue;
    const { titulo, fecha } = ultima as { titulo: string; fecha: string };
    const dias = Math.floor((ahora - Date.parse(fecha)) / 86400000);
    for (const d of await destinatarios(ids.filter((u) => !recientes.has(u)))) {
      if (!quiere(d, "club")) continue;
      const bajas = enlacesDeBaja(sitio, d.token, "club");
      const { asunto, correo } = C.sinSalidaALaVista({ sitio, club, nombre: d.nombre, ultima: titulo, dias, baja: bajas.baja });
      const r = await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "sin_salida", ref: `${id}:${tanda}`, asunto, correo, bajaDirecta: bajas.bajaDirecta });
      if (r === "enviado") correos++;
    }
  }
  return { clubes: quietos, correos };
}

/** «Mi taller»: recordatorio de lo que vence en un mes y en una semana, a su dueño (lo lanza el recordatorio diario). */
export async function recordatoriosDelTaller(sitioDado?: string) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return { fechas: 0, correos: 0 };
  const sitio = sitioDeCorreos(sitioDado);
  const hoy = hoyPeninsular();
  const dia = (n: number) => new Date(Date.parse(`${hoy}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  const { data, error } = await servicio.from("taller_fechas").select("id, usuario_id, tipo, titulo, vence, motos(nombre)").gte("vence", hoy).lte("vence", dia(DIAS_DE_AVISO)).order("vence").order("id").limit(1000);
  if (error) throw new Error(`fechas del taller: ${error.message}`);
  const fechas = (data ?? []) as unknown as { id: string; usuario_id: string; tipo: TipoDeFecha; titulo: string | null; vence: string; motos: { nombre: string | null } | null }[];
  if (!fechas.length) return { fechas: 0, correos: 0 };
  const ids = [...new Set(fechas.map((f) => f.usuario_id))];
  // Para el botón: uno de sus clubes o grupos (el taller es el mismo en todos).
  const [gente, { data: suyos }] = await Promise.all([destinatarios(ids), servicio.from("miembros").select("usuario_id, clubes(slug, activo)").in("usuario_id", ids).eq("activo", true)]);
  const slugDe = new Map<string, string>();
  for (const m of (suyos ?? []) as unknown as { usuario_id: string; clubes: { slug: string; activo: boolean } | null }[]) {
    if (m.clubes?.activo && !slugDe.has(m.usuario_id)) slugDe.set(m.usuario_id, m.clubes.slug);
  }
  const F = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  let correos = 0;
  for (const f of fechas) {
    const d = gente.find((g) => g.usuario_id === f.usuario_id);
    if (!d || !quiere(d, "recordatorios")) continue;
    const dias = diasHasta(f.vence, hoy);
    const slug = slugDe.get(f.usuario_id);
    const bajas = enlacesDeBaja(sitio, d.token, "recordatorios");
    const { asunto, correo } = C.vencimientoDelTaller({
      sitio,
      nombre: d.nombre,
      que: nombreDeFecha(f),
      moto: f.motos?.nombre ?? null,
      dia: F.format(new Date(`${f.vence}T00:00:00Z`)),
      dias,
      enlace: slug ? `${sitio}/c/${slug}/taller` : sitio,
      baja: bajas.baja,
    });
    // Uno al entrar en el último mes y otro en la última semana (cada uno, una sola vez por fecha).
    const r = await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: dias <= 7 ? "taller_semana" : "taller_mes", ref: `${f.id}:${f.vence}`, asunto, correo, bajaDirecta: bajas.bajaDirecta });
    if (r === "enviado") correos++;
  }
  return { fechas: fechas.length, correos };
}

/** Quién tiene un permiso en un club: por su rol, salvo que se le haya dado o quitado a mano. */
async function quienesTienen(clubId: string, permiso: string): Promise<string[]> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return [];
  const [{ data: miembros }, { data: roles }, { data: ajustes }] = await Promise.all([
    servicio.from("miembros").select("usuario_id, rol").eq("club_id", clubId).eq("activo", true).limit(2000),
    servicio.from("permisos_rol").select("rol").eq("club_id", clubId).eq("permiso", permiso),
    servicio.from("permisos_miembro").select("usuario_id, concedido").eq("club_id", clubId).eq("permiso", permiso),
  ]);
  const conRol = new Set(((roles ?? []) as { rol: string }[]).map((r) => r.rol));
  const ajuste = new Map(((ajustes ?? []) as { usuario_id: string; concedido: boolean }[]).map((a) => [a.usuario_id, a.concedido]));
  return ((miembros ?? []) as { usuario_id: string; rol: string }[])
    .filter((m) => ajuste.get(m.usuario_id) ?? conRol.has(m.rol))
    .map((m) => m.usuario_id);
}

/** Quién lleva un club: sus miembros activos con «club.administrar» (por su rol o dado a mano). */
async function quienesAdministran(clubId: string): Promise<string[]> {
  return quienesTienen(clubId, "club.administrar");
}

/** En qué momento del aviso de pago está un club, por los días que faltan para que venza (negativos: ya venció). */
export function etapaDePago(dias: number): C.EtapaDePago | null {
  if (dias > 31) return null;
  if (dias > 7) return "mes";
  if (dias >= 0) return "semana";
  if (dias > -(DIAS_DE_MARGEN - 7)) return "vencido";
  if (dias >= -DIAS_DE_MARGEN) return "corte_cerca";
  return "cortado";
}

/**
 * Recordatorios del plan (los lanza el recordatorio diario): a quien lleva cada club, un mes y una semana antes de que
 * venza, al vencer, una semana antes del corte y al cortar. Cada uno una sola vez por vencimiento. Al cortar, también
 * a la administración de Jauría. Nadie tiene que acordarse de nada.
 */
export async function recordatoriosDePago(sitioDado?: string) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return { clubes: 0, correos: 0 };
  const sitio = sitioDeCorreos(sitioDado);
  // El día de los planes (en local se puede fingir para ensayar mayo de 2027).
  const hoy = diaDeJauria();
  const { data, error } = await servicio.rpc("planes_para_recordar");
  if (error) throw new Error(`planes: ${error.message}`);
  const planes = (data ?? []) as { club_id: string; estado: string; vence: string; importe_anual: number | null; plan: Plan; fundador: boolean; descuento: number | null; en_prueba: boolean }[];
  const F = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const cobro = planes.length ? await datosDeCobro(true) : { bizum: null, revolut: null };
  const dia = (fecha: string) => F.format(new Date(`${fecha}T00:00:00Z`));
  const mas = (fecha: string, n: number) => new Date(Date.parse(`${fecha}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  let correos = 0;
  for (const p of planes) {
    if (p.estado === "gratis") continue;
    const etapa = etapaDePago(diasHasta(p.vence, hoy));
    // En el mes de prueba no se escribe al entrar (sería el primer día): solo a una semana de acabarla y después.
    if (!etapa || (p.en_prueba && etapa === "mes")) continue;
    const club = await elClub(p.club_id);
    if (!club) continue;
    const anual = importeAnual(p.plan, p.fundador, p.importe_anual === null ? null : Number(p.importe_anual));
    const toca = importeAPagar(anual, p.descuento === null ? null : Number(p.descuento));
    const { count: pagados } = await servicio.from("pagos").select("id", { count: "exact", head: true }).eq("club_id", p.club_id).gt("importe", 0);
    const ref = `${p.club_id}:${p.vence}:${etapa}`;
    const textos = {
      sitio,
      club,
      etapa,
      vence: dia(p.vence),
      corte: dia(mas(p.vence, DIAS_DE_MARGEN)),
      importe: toca === null ? "lo acordado" : euros(toca),
      primero: !pagados,
      prueba: p.en_prueba,
      bizum: cobro.bizum ? telefonoLegible(cobro.bizum) : null,
      enlace: `${sitio}/c/${club.slug}/junta/plan`,
    };
    for (const d of await destinatarios(await quienesAdministran(p.club_id))) {
      const { asunto, correo } = C.pagoDelPlan({ ...textos, nombre: d.nombre });
      const r = await enviarCorreo({ para: d.email, usuarioId: d.usuario_id, tipo: "plan_pago", ref, asunto, correo });
      if (r === "enviado") correos++;
    }
    if (etapa === "cortado") {
      await correoParaLaAdministracion({
        sitio,
        tipo: "pago",
        ref,
        asunto: `${club.nombre} se ha quedado sin plan`,
        titulo: `${club.nombre}: lo del plan se ha parado`,
        parrafos: [`Venció el ${textos.vence} y en el mes de margen no ha llegado el pago. Lo gratis le sigue funcionando. Si paga, apúntalo en su ficha y vuelve todo.`],
        ficha: [{ icono: "💶", titulo: "Le toca pagar", valor: textos.importe }],
        ruta: `/admin/clubes/${p.club_id}`,
        club: { nombre: club.nombre, color: club.color },
      });
    }
  }
  return { clubes: planes.length, correos };
}

/**
 * Si algo no ha salido en el último día (un correo, el tope o una parte de la tarea diaria), un correo a la
 * administración: hasta ahora solo se veía entrando en «Correos». Lo llama la repesca, cuando ya se ha intentado todo;
 * la tarea diaria, solo por sus partes que la repesca no repite (`soloTarea`). Como mucho uno de cada al día.
 */
export async function avisarDeCorreosFallados(fallos: string[], opciones: { soloTarea?: boolean; sitio?: string } = {}) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  const cuenta = new Map<string, number>();
  if (!opciones.soloTarea) {
    const desde = new Date(Date.now() - 24 * 3600_000).toISOString();
    const delDia = () => servicio.from("correos_enviados").select("tipo, ref, email").neq("tipo", "prueba").not("tipo", "like", "admin%").gte("creado_en", desde);
    const [malos, buenos] = await Promise.all([
      delDia().in("estado", ["error", "omitido"]).limit(1000),
      delDia().eq("estado", "enviado").limit(1000),
    ]);
    if (malos.error || buenos.error) throw new Error(`correos fallados: ${(malos.error ?? buenos.error)!.message}`);
    type Fila = { tipo: string; ref: string | null; email: string };
    const cual = (f: Fila) => `${f.tipo} ${f.ref} ${f.email}`;
    // Lo que falló y luego salió ya está arreglado; y lo que falló dos veces cuenta como uno.
    const llegaron = new Set(((buenos.data ?? []) as Fila[]).map(cual));
    const vistos = new Set<string>();
    for (const f of (malos.data ?? []) as Fila[]) {
      if (llegaron.has(cual(f)) || vistos.has(cual(f))) continue;
      vistos.add(cual(f));
      cuenta.set(f.tipo, (cuenta.get(f.tipo) ?? 0) + 1);
    }
  }
  if (!cuenta.size && !fallos.length) return;
  await correoParaLaAdministracion({
    sitio: opciones.sitio,
    tipo: "correo",
    ref: opciones.soloTarea ? `tarea:${hoyPeninsular()}` : hoyPeninsular(),
    asunto: "Hay correos que no han salido",
    titulo: "Hay correos que no han salido",
    parrafos: ["Esto es lo que ha fallado en las últimas 24 horas. Ya se ha reintentado lo que se podía. Mira en «Correos» qué ha pasado."],
    ficha: [
      ...[...cuenta].map(([tipo, n]) => ({ icono: "✉️", titulo: tipo.replaceAll("_", " "), valor: n === 1 ? "1 sin salir" : `${n} sin salir` })),
      ...fallos.map((f) => ({ icono: "⚙️", titulo: "Tarea diaria", valor: `Ha fallado: ${f}` })),
    ],
    ruta: "/admin/correos",
  });
}

/** La administración ha contestado a un aviso de problema. */
export async function correoDeRespuesta(p: { sitio?: string; incidenciaId: string }) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  const { data: inc } = await servicio.from("incidencias").select("id, usuario_id, club_id, respuesta, respondida_en").eq("id", p.incidenciaId).maybeSingle();
  if (!inc?.respuesta) return;
  const [[d], club] = await Promise.all([destinatarios([inc.usuario_id as string]), inc.club_id ? elClub(inc.club_id as string) : Promise.resolve(null)]);
  // Es la contestación a algo que pidió la persona: sale siempre, no depende de sus preferencias (ni lleva baja).
  if (!d) return;
  const sitio = sitioDeCorreos(p.sitio);
  const { asunto, correo } = C.respuesta({
    sitio,
    nombre: d.nombre,
    respuesta: inc.respuesta as string,
    enlace: club ? `${sitio}/c/${club.slug}/avisar` : sitio,
  });
  await enviarCorreo({
    para: d.email,
    usuarioId: d.usuario_id,
    tipo: "respuesta",
    ref: `${inc.id as string}:${(inc.respondida_en as string | null) ?? ""}`,
    asunto,
    correo,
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
  const ficha = [...(p.ficha ?? []), ...(p.tipo === "incidencia" ? await quienAvisa(p.ref) : [])];
  const { asunto, correo } = C.paraLaAdministracion({ ...p, ficha: ficha.length ? ficha : undefined, sitio: sitioDeCorreos(p.sitio) });
  for (const email of para) await enviarCorreo({ para: email, tipo: `admin_${p.tipo}`, ref: p.ref, asunto, correo });
}

/** Quién ha mandado un aviso de problema (`ref` = id de la incidencia): su nombre y su email, para poder contestarle. */
async function quienAvisa(incidenciaId: string): Promise<FilaFicha[]> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return [];
  const { data: inc } = await servicio.from("incidencias").select("usuario_id").eq("id", incidenciaId).maybeSingle();
  if (!inc?.usuario_id) return [];
  const [{ data: perfil }, { data: cuenta }] = await Promise.all([
    servicio.from("perfiles").select("nombre, mote").eq("id", inc.usuario_id as string).maybeSingle(),
    servicio.auth.admin.getUserById(inc.usuario_id as string),
  ]);
  const nombre = [perfil?.nombre as string | undefined, perfil?.mote ? `«${perfil.mote as string}»` : null].filter(Boolean).join(" ");
  const filas: FilaFicha[] = [];
  if (nombre) filas.push({ icono: "👤", titulo: "Lo manda", valor: nombre });
  if (cuenta?.user?.email) filas.push({ icono: "✉️", titulo: "Su email", valor: cuenta.user.email });
  return filas;
}
