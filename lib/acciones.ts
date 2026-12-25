"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  correoDeBienvenida,
  correoDePasoASocio,
  apuntarSinConfirmar,
  correoParaConfirmar,
  correoDeHueco,
  correoDeSolicitud,
  correoDeInvitacion,
  correoDeSalidaCancelada,
  correoDeSalidaCambiada,
  correoDeSalidaNueva,
  correoParaLaAdministracion,
  correoParaCrearClub,
} from "@/lib/correo/avisos";
import { mandarRecuperacion } from "@/lib/correo/recuperar";
import { olvidarEnBrevo } from "@/lib/correo/bajas-en-brevo";
import { localidadEscrita, localidadReal } from "@/lib/localidades";
import { normalizar } from "@/lib/provincias";
import { crearCliente } from "@/lib/supabase/server";
import { contrasenaCorrecta, crearClienteDeServicio, huellaDeEntrada, formaDeLaClaveDeServicio } from "@/lib/supabase/servicio";
import { ipDeConexion } from "@/lib/conexion";
import { contrasenaFloja } from "@/lib/contrasenas";
import { COOKIE_CLUB } from "@/lib/club-de-arranque";
import { trasEntrar } from "@/lib/enlace-de-entrada";
import { mensajeDeError } from "@/lib/errores";
import { esTelefono, fechaLocalAIso, leerEuros, TELEFONO_MAL } from "@/lib/formato";
import { firmaDelCorreo, firmaDelCorreoVale } from "@/lib/firma-correo";
import { ficherosDe, MAXIMO_DE_FOTOS } from "@/lib/fotos";
import { borrarFicherosDeCuenta, borrarFotos, carpetaDeUsuario, quitarFicheros, quitarPapeles, rutasDe, rutasDePapeles, subirFotos } from "@/lib/fotos-servidor";
import { leerRuta, type Punto } from "@/lib/gpx";
import { leerParadas, type Parada } from "@/lib/tiempo-ruta";
import { DIFICULTADES, MAXIMO_DE_OPCIONES, TIPOS_DE_MOTO, type EstadoAccion, type MiClub } from "@/lib/tipos";
import { ES_RUTA_DEL_CLUB, ES_UUID, ORDEN_ROL, REACCIONES } from "@/lib/tipos";
import { canalDeAviso, type Aviso } from "@/lib/avisos";
import { direccionDelSitio } from "@/lib/sesion";
import { correoSinConfirmar, GALLETA_GOOGLE, quienDiceGoogle } from "@/lib/google";
import { titularCompleto } from "@/lib/legal";
import { entorno } from "@/lib/novedades";
import { METODOS_DE_PAGO, type MetodoDePago } from "@/lib/planes";
import { esUnaPersona, MENSAJE_ANTIRROBOTS } from "@/lib/antirrobots";

// La interfaz solo avisa rápido de lo evidente; quien manda es la base de datos (RLS y disparadores).

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();
const textoONada = (datos: FormData, campo: string) => texto(datos, campo) || null;

async function idDelClub(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  return { supabase, clubId: (data?.id as string | undefined) ?? null };
}

/** Quién tiene la sesión abierta (sin preguntar al servidor de cuentas). */
async function miId(supabase: Awaited<ReturnType<typeof crearCliente>>) {
  const { data } = await supabase.auth.getClaims();
  return (data?.claims.sub as string | undefined) ?? null;
}

/** Correo de bienvenida a quien acaba de entrar en un club (sale después de contestar: no hace esperar). */
async function programarBienvenida(slug: string, quien?: string) {
  const { supabase, clubId } = await idDelClub(slug);
  // Recién creada la cuenta, la sesión nueva aún no se lee en esta misma petición: se pasa quién es.
  const usuarioId = quien ?? (await miId(supabase));
  const sitio = await direccionDelSitio();
  if (clubId && usuarioId) after(() => correoDeBienvenida({ sitio, clubId, usuarioId }));
}

/** Huella (sha256) de un email o una conexión para el freno de «Entrar»: nunca se guardan en claro. */
const huella = huellaDeEntrada;

const DEMASIADOS_INTENTOS = "Demasiados intentos fallidos. Espera unos 15 minutos y vuelve a probar, o usa «¿Se te ha olvidado la contraseña?».";

export async function entrar(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const email = texto(datos, "email");
  const contrasena = String(datos.get("contrasena") ?? "");
  if (!email || !contrasena) return { error: "Escribe tu email y tu contraseña." };

  // Freno propio (además del de Supabase): 5 fallos con la misma cuenta o 20 desde la misma conexión en 15 minutos.
  // Se guardan huellas, nunca el email ni la conexión en claro.
  const servicio = crearClienteDeServicio();
  const cabeceras = await headers();
  const ip = ipDeConexion(cabeceras);
  const huellaEmail = huella(email.toLowerCase());
  const huellaIp = ip ? huella(ip) : null;
  if (servicio) {
    const { data: permitida } = await servicio.rpc("entrada_permitida", { p_email: huellaEmail, p_ip: huellaIp });
    if (permitida === false) return { error: DEMASIADOS_INTENTOS };
  }

  const supabase = await crearCliente();
  const { error } = await supabase.auth.signInWithPassword({ email, password: contrasena });
  if (servicio) {
    // Solo cuenta como intento fallido una contraseña que no es (no un corte del servicio de cuentas).
    if (error?.code === "invalid_credentials") await servicio.rpc("entrada_fallida", { p_email: huellaEmail, p_ip: huellaIp });
    else if (!error) await servicio.rpc("entrada_correcta", { p_email: huellaEmail });
  }
  if (error) {
    // Demasiados intentos seguidos (el límite de Supabase): que no parezca que la contraseña está mal.
    if (error.status === 429) return { error: "Demasiados intentos seguidos. Espera un minuto y vuelve a probar." };
    // Una cuenta suspendida por la administración: decirlo, en vez de hacerle creer que ha escrito mal la contraseña.
    if (error.code === "user_banned") return { error: "Esta cuenta está suspendida. Si crees que es un error, escribe a hola@jauria.club." };
    if (!error.status || error.status >= 500) return { error: "Ahora mismo no se puede comprobar. Prueba otra vez en un momento." };
    return { error: "Email o contraseña incorrectos." };
  }

  // Venía de una invitación (por ejemplo, quien vuelve a un club tras darse de baja): vuelve a ella.
  const siguiente = texto(datos, "siguiente");
  // Con la verificación en dos pasos activada, antes de nada el código del móvil.
  const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (nivel?.nextLevel === "aal2" && nivel.currentLevel !== "aal2") {
    redirect(`/entrar/codigo${siguiente ? `?siguiente=${encodeURIComponent(siguiente)}` : ""}`);
  }

  if (ES_ENLACE_DE_INVITACION.test(siguiente)) redirect(siguiente);
  // Venía de un enlace a una pantalla de su club (una salida que le pasaron por WhatsApp): vuelve a ella.
  // El inicio a secas no es un enlace que le hayan pasado: es donde se abre la app en este móvil. Se va si es de los suyos.
  const alInicioDe = /^\/c\/([a-z0-9-]+)\/inicio\/?$/.exec(siguiente)?.[1] ?? null;
  if (!alInicioDe && ES_RUTA_DEL_CLUB.test(siguiente)) redirect(siguiente);
  // Venía de compartir una ruta desde otra app (Kurviger…) sin tener la sesión abierta.
  if (siguiente === "/compartir-ruta" || siguiente === "/mi-cuenta") redirect(siguiente);

  const { data } = await supabase.rpc("mis_clubes");
  const clubes = (data ?? []) as MiClub[];
  const pedido = alInicioDe ?? texto(datos, "club");
  const destino = clubes.find((c) => c.slug === pedido) ?? clubes[0];
  if (!destino) {
    // Quien administra Jauría puede no ser de ningún club.
    const { data: admin } = await supabase.rpc("estado_admin");
    if (admin) redirect("/admin");
    // Sin club (todavía o ya no): la sesión se queda abierta para que pueda aceptar una invitación, y va a «Tu cuenta»
    // sin club, donde también puede llevarse sus datos o borrar la cuenta (auditoría completa del 17/12/2026).
    redirect("/mi-cuenta");
  }
  redirect(`/c/${destino.slug}/inicio`);
}

/** Un enlace de invitación de la propia app (`/c/<club>/unirse/<secreto>`). Solo a esos se vuelve tras entrar o salir. */
// Invitación personal (`/unirse/`) o enlace abierto del club o grupo (`/entra/`).
const ES_ENLACE_DE_INVITACION = /^\/c\/[a-z0-9-]{2,60}\/(unirse|entra)\/[0-9a-f]{64}$/;

/** «¿No eres tú?» en una invitación: cierra la sesión y vuelve a la invitación para crear la cuenta propia. */
export async function salirYVolver(destino: string) {
  const supabase = await crearCliente();
  await supabase.auth.signOut({ scope: "local" });
  redirect(ES_ENLACE_DE_INVITACION.test(destino) ? destino : "/");
}

/**
 * Tras escribir el código del móvil: a donde iba (si es una pantalla de la app) o a su club. La administración, a la suya.
 */
export async function trasElCodigo(siguiente: string) {
  const supabase = await crearCliente();
  const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (nivel?.currentLevel !== "aal2") redirect("/entrar/codigo");
  if (/^\/(?![\/\\])[^\s]*$/.test(siguiente) && !siguiente.startsWith("/entrar")) redirect(siguiente);
  const { data } = await supabase.rpc("mis_clubes");
  const clubes = (data ?? []) as MiClub[];
  if (clubes[0]) redirect(`/c/${clubes[0].slug}/inicio`);
  const { data: admin } = await supabase.rpc("estado_admin");
  redirect(admin ? "/admin" : "/");
}

/**
 * «Entrar con Google». Solo para quien ya tiene cuenta en Jauría con ese correo (el registro libre sigue cerrado: si no
 * la hay, Supabase no la crea y se vuelve a «Entrar» con un aviso). A la vuelta, `/auth/confirmar` abre la sesión.
 */
export async function entrarConGoogle(siguiente: string) {
  const supabase = await crearCliente();
  const sitio = await direccionDelSitio();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${sitio}/auth/confirmar`, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) redirect("/entrar?google=error");
  const galletas = await cookies();
  // A dónde volver: solo pantallas de la propia app.
  const destino = /^\/(?![\/\\])[^\s]*$/.test(siguiente) ? siguiente : "";
  galletas.set(GALLETA_GOOGLE, destino || "-", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 10 * 60 });
  redirect(data.url);
}

/** A qué se va con Google: a entrar, o a unirse con una invitación personal o con el enlace abierto de un club. */
export type DestinoGoogle = { a: "entrar"; siguiente: string } | { a: "invitacion"; token: string } | { a: "enlace"; token: string; salida?: string | null };

/**
 * «Continuar con Google» con el botón propio de Google: Google da al navegador una prueba firmada de quién es (y su
 * ventana sale a nombre de Jauría, no de la dirección de Supabase) y aquí se abre la sesión con ella.
 * - Para entrar: solo cuentas que ya existen con ese correo (el registro libre sigue cerrado).
 * - Con una invitación o el enlace abierto de un club: si no tiene cuenta, se le crea con su nombre y su correo de
 *   Google (que Google ya ha comprobado, así que no hay que confirmarlo) y entra; si la tiene, entra con ella.
 * Una cuenta del enlace abierto con el correo sin confirmar no deja entrar con Google (la pudo crear otro).
 * Devuelve el error para enseñarlo junto al botón; si va bien, lleva a donde toque.
 */
export async function continuarConGoogle(destino: DestinoGoogle, prueba: string, nonce: string): Promise<EstadoAccion> {
  if (typeof prueba !== "string" || typeof nonce !== "string" || prueba.length > 8000 || nonce.length > 200) return { error: "No se ha podido entrar con Google. Prueba otra vez." };
  if (destino.a !== "entrar" && !/^[0-9a-f]{64}$/.test(destino.token)) return { error: "Este enlace no es válido." };
  const persona = await quienDiceGoogle(prueba, nonce);
  if (!persona) return { error: "No se ha podido entrar con Google. Prueba otra vez o usa tu email." };

  const supabase = await crearCliente();
  // Antes de nada, que la invitación o el enlace sigan valiendo (y, si la invitación es para un correo, que sea ese).
  if (destino.a === "invitacion") {
    const { data } = await supabase.rpc("invitacion_ver", { p_token: destino.token });
    const inv = (data as { valida: boolean; email: string | null }[] | null)?.[0];
    if (!inv?.valida) return { error: "La invitación ya no es válida: está usada, anulada o caducada. Pide otra a quien te invitó." };
    if (inv.email && inv.email.toLowerCase() !== persona.email) {
      return { error: `Esta invitación es para ${inv.email}, y tu Google es ${persona.email}. Elige en Google la cuenta de ese correo o crea la cuenta con tu email.` };
    }
  } else if (destino.a === "enlace") {
    const { data } = await supabase.rpc("enlace_entrada_ver", { p_token: destino.token });
    if (!(data as { valida: boolean }[] | null)?.[0]?.valida) return { error: "Este enlace ya no sirve: lo han cerrado o cambiado. Pide el nuevo a quien te lo pasó." };
  }

  let { data, error } = await supabase.auth.signInWithIdToken({ provider: "google", token: prueba, nonce });
  const sinCuenta = (e: typeof error) => e?.code === "signup_disabled" || /signups not allowed/i.test(e?.message ?? "");
  let creadaId: string | null = null;
  const servicio = crearClienteDeServicio();
  if (sinCuenta(error) && destino.a !== "entrar") {
    // El registro libre está apagado: la cuenta la crea el servidor, y solo con una invitación o un enlace válidos.
    if (!servicio) return { error: "Este sitio todavía no está preparado para dar de alta. Avisa a quien te invitó." };
    const { data: creada, error: alCrear } = await servicio.auth.admin.createUser({
      email: persona.email,
      email_confirm: true,
      user_metadata: { nombre: persona.nombre },
    });
    if (alCrear || !creada.user) {
      console.error(`[alta con Google] ${alCrear?.status ?? "?"} ${alCrear?.code ?? ""} ${alCrear?.message ?? ""}`);
      return { error: "No se ha podido crear tu cuenta. Inténtalo de nuevo o créala con tu email." };
    }
    creadaId = creada.user.id;
    // Supabase le pone una contraseña al azar que nadie sabe: se quita, para que «Tu cuenta» le deje poner la suya y
    // borrar la cuenta sin pedirle una contraseña que no tiene (migración 167).
    const { error: sinQuitar } = await servicio.rpc("quitar_contrasena_de_alta", { p_usuario: creadaId });
    if (sinQuitar) console.error(`[alta con Google] sin quitar la contraseña al azar: ${sinQuitar.code ?? ""} ${sinQuitar.message}`);
    // Ya existe la cuenta con ese correo: Supabase le engancha Google y abre la sesión.
    ({ data, error } = await supabase.auth.signInWithIdToken({ provider: "google", token: prueba, nonce }));
  }
  // Si al final no entra, la cuenta recién creada se borra: no quedan cuentas sueltas.
  const deshacer = async () => {
    if (creadaId && servicio) await servicio.auth.admin.deleteUser(creadaId);
  };
  if (error || !data.user) {
    await deshacer();
    if (sinCuenta(error)) return { error: "No hay ninguna cuenta de Jauría con ese correo de Google. Para la primera vez hace falta la invitación o el enlace de tu club o grupo." };
    return { error: "No se ha podido entrar con Google. Prueba otra vez o usa tu email." };
  }
  if (!creadaId && (await correoSinConfirmar(data.user.id))) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "Tu cuenta aún no ha confirmado el correo. Entra con tu email y tu contraseña y toca el enlace del correo que te mandamos; después ya podrás usar Google." };
  }

  if (destino.a === "entrar") {
    // Con la sesión abierta, «Entrar» lleva a su club (o pide antes el código del móvil, si lo tiene activado).
    redirect(/^\/(?![\/\\])[^\s]*$/.test(destino.siguiente) ? destino.siguiente : "/entrar");
  }

  const { data: slug, error: alAceptar } =
    destino.a === "invitacion"
      ? await supabase.rpc("invitacion_aceptar", { p_token: destino.token })
      : await supabase.rpc("enlace_entrada_aceptar", { p_token: destino.token });
  if (alAceptar) {
    // Una cuenta que ya existía se queda con la sesión abierta (la pantalla se pone al día y le ofrece lo que toque);
    // la recién creada se borra.
    if (creadaId) {
      await supabase.auth.signOut({ scope: "local" });
      await deshacer();
    }
    return { error: mensajeDeError(alAceptar) };
  }
  // El correo lo ha comprobado Google: la bienvenida sale ya, sin pedir que lo confirme.
  await programarBienvenida(slug as string, data.user.id);
  if (destino.a === "invitacion") await avisarSiEntraQuienPreside(destino.token);
  revalidatePath(`/c/${slug as string}`, "layout");
  redirect(await trasEntrar(supabase, slug as string, destino.a === "enlace" ? destino.salida : null, true));
}

/** Salir en este aparato (los demás móviles y ordenadores de la persona siguen como estaban). */
export async function salir() {
  const supabase = await crearCliente();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}

export async function apuntarse(slug: string, salidaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.from("asistencias").insert({ salida_id: salidaId });
  // Ya estaba apuntado (doble toque): se da por bueno.
  if (error && error.code !== "23505") return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Apuntado. ¡Nos vemos en la salida!" };
}

export async function desapuntarse(slug: string, salidaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  // Si además estaba inscrito, la inscripción se va con él (si no, seguiría ocupando plaza). Pagada no se quita sola.
  const { data: inscripcion } = await supabase.from("inscripciones").select("id, pagada").eq("salida_id", salidaId).eq("usuario_id", sesion.user.id).maybeSingle();
  if (inscripcion?.pagada) return { error: "Tu inscripción ya está pagada: para darte de baja, habla con quien organiza la salida." };
  if (inscripcion) {
    const { error: alQuitar } = await supabase.from("inscripciones").delete().eq("id", inscripcion.id as string);
    if (alQuitar) return { error: mensajeDeError(alQuitar) };
  }
  const { error } = await supabase.from("asistencias").delete().eq("salida_id", salidaId).eq("usuario_id", sesion.user.id);
  if (error) return { error: mensajeDeError(error) };
  // Ha quedado sitio: a quien estaba en la lista de espera le llega un correo (en la campana ya lo ve solo).
  const sitio = await direccionDelSitio();
  after(() => correoDeHueco({ sitio, salidaId }));
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Hecho: ya no estás en la lista." };
}

/** Quitar de la lista de una salida ya celebrada a quien se añadió por error (quien organiza salidas). */
export async function quitarDeLaLista(slug: string, salidaId: string, usuarioId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId) || !ES_UUID.test(usuarioId)) return { error: "No se encuentra." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("quitar_de_la_lista", { p_salida: salidaId, p_usuario: usuarioId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  // La fila con el botón desaparece al quitarlo, y con ella su mensaje: el «hecho» se enseña arriba de la salida.
  (await cookies()).set(`hecho-${salidaId}`, "Quitado de la lista.", { maxAge: 30, httpOnly: true, sameSite: "lax", path: `/c/${slug}/salidas/${salidaId}` });
  redirect(`/c/${slug}/salidas/${salidaId}`);
}

/** «Avísame si queda sitio» en una salida completa (o salir de esa lista). */
export async function esperarSitio(slug: string, salidaId: string, quiero: boolean, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const { error } = quiero
    ? await supabase.from("salida_espera").insert({ salida_id: salidaId })
    : await supabase.from("salida_espera").delete().eq("salida_id", salidaId).eq("usuario_id", sesion.user.id);
  if (error && error.code !== "23505") return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: quiero ? "Hecho: si queda sitio, te avisamos." : "Ya no estás en la lista de espera." };
}

export async function publicarNoticia(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const titulo = texto(datos, "titulo");
  const cuerpo = texto(datos, "cuerpo");
  const visibilidad = texto(datos, "visibilidad") === "publica" ? "publica" : "socios";
  if (!titulo || !cuerpo) return { error: "Pon un título y el texto de la noticia." };

  const ficheros = ficherosDe(datos, "fotos");
  if (ficheros.length > MAXIMO_DE_FOTOS) return { error: `Como mucho, ${MAXIMO_DE_FOTOS} fotos por noticia.` };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const subidas = await subirFotos(supabase, clubId, ficheros);
  if ("error" in subidas) return { error: subidas.error };
  const { error } = await supabase
    .from("noticias")
    .insert({ club_id: clubId, titulo, cuerpo, visibilidad, fotos: subidas.rutas, fijada: datos.get("fijada") === "on" });
  if (error) {
    await borrarFotos(supabase, subidas.rutas);
    return { error: mensajeDeError(error) };
  }
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: visibilidad === "publica" ? "Noticia publicada. Ya sale en la web pública." : "Noticia publicada. Solo la ve la gente de dentro." };
}

/** «Lo he leído»: el socio deja constancia de que ha visto la noticia. */
export async function marcarLeida(slug: string, noticiaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.from("noticias_leidas").insert({ noticia_id: noticiaId });
  // Ya estaba marcada (doble toque): se da por bueno.
  if (error && error.code !== "23505") return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Marcada como leída." };
}

export async function guardarNoticia(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const titulo = texto(datos, "titulo");
  const cuerpo = texto(datos, "cuerpo");
  const visibilidad = texto(datos, "visibilidad") === "publica" ? "publica" : "socios";
  if (!titulo || !cuerpo) return { error: "Pon un título y el texto de la noticia." };

  const supabase = await crearCliente();
  const { data: actual } = await supabase.from("noticias").select("club_id, fotos").eq("id", id).maybeSingle();
  if (!actual) return { error: "No se encuentra la noticia." };
  const antes = (actual.fotos as string[]) ?? [];

  // Se quedan las que no se han quitado en el formulario (solo valen las que ya eran de esta noticia) y se añaden las nuevas.
  const pedidas = datos.getAll("fotos_conservar").map(String);
  const conservadas = antes.filter((ruta) => pedidas.includes(ruta));
  const ficheros = ficherosDe(datos, "fotos");
  if (conservadas.length + ficheros.length > MAXIMO_DE_FOTOS) return { error: `Como mucho, ${MAXIMO_DE_FOTOS} fotos por noticia.` };
  const subidas = await subirFotos(supabase, actual.club_id as string, ficheros);
  if ("error" in subidas) return { error: subidas.error };

  const { data, error } = await supabase
    .from("noticias")
    .update({ titulo, cuerpo, visibilidad, fijada: datos.get("fijada") === "on", fotos: [...conservadas, ...subidas.rutas] })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) {
    await borrarFotos(supabase, subidas.rutas);
    return { error: error ? mensajeDeError(error) : "No tienes permiso para cambiar esta noticia." };
  }
  await borrarFotos(supabase, antes.filter((ruta) => !conservadas.includes(ruta)));
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/noticias/${id}`);
}

export async function borrarNoticia(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("noticias").delete().eq("id", id).select("fotos");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para borrar esta noticia." };
  await borrarFotos(supabase, (data[0]!.fotos as string[]) ?? []);
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/junta#noticias`);
}

// ---------------------------------------------------------------------------------------------
// Web del club
// ---------------------------------------------------------------------------------------------

const ES_COLOR = /^#[0-9a-fA-F]{6}$/;
const ES_HTTPS = /^https:\/\/\S+$/;

/** Quien administra el club personaliza su portada: textos, color, logo, foto grande y contacto. */
export async function guardarWebDelClub(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  if (!nombre) return { error: "Ponle un nombre." };
  const elegido = texto(datos, "color");
  const color = elegido === "otro" ? texto(datos, "color_otro") : elegido;
  if (!ES_COLOR.test(color)) return { error: "Elige un color." };
  const fundado = texto(datos, "fundado_en");
  if (fundado && !/^(19|20)\d\d$/.test(fundado)) return { error: "El año de fundación tiene que ser un año, como 2009." };
  if (fundado && Number(fundado) > new Date().getFullYear()) return { error: "El año de fundación no puede ser de un año que aún no ha llegado." };

  const enlaces: Record<string, string | null> = {};
  for (const [campo, etiqueta] of [["enlace_instagram", "Instagram"], ["enlace_facebook", "Facebook"], ["enlace_web", "la web"]] as const) {
    let valor = texto(datos, campo);
    // En Instagram y Facebook lo normal es escribir solo el nombre («@miclub» o «miclub»): se completa la dirección.
    const soloNombre = /^@?[\w.]{1,60}$/.test(valor) && !valor.includes("..");
    if (valor && soloNombre && campo !== "enlace_web") {
      valor = `https://www.${campo === "enlace_instagram" ? "instagram" : "facebook"}.com/${valor.replace(/^@/, "")}`;
    }
    // Lo normal es pegarlo sin el «https://»: se lo ponemos.
    if (valor && !/^https?:\/\//i.test(valor)) valor = `https://${valor}`;
    valor = valor.replace(/^http:\/\//i, "https://");
    // Tiene que ser una dirección de verdad: con su punto y sin cosas raras delante.
    const direccion = (() => {
      try {
        return new URL(valor);
      } catch {
        return null;
      }
    })();
    if (valor && (!ES_HTTPS.test(valor) || !direccion || direccion.username || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(direccion.hostname))) {
      return { error: `El enlace de ${etiqueta} no parece correcto. Pega la dirección entera, como ${campo === "enlace_instagram" ? "https://www.instagram.com/vuestronombre" : campo === "enlace_facebook" ? "https://www.facebook.com/vuestronombre" : "https://www.vuestraweb.es"}` };
    }
    enlaces[campo] = valor || null;
  }
  const meta = texto(datos, "meta_km").replace(/[.\s]/g, "");
  if (meta && (!/^\d+$/.test(meta) || Number(meta) < 100 || Number(meta) > 10_000_000)) return { error: "La meta de km tiene que ser un número, de 100 para arriba." };
  if (textoONada(datos, "telefono_contacto") && !esTelefono(texto(datos, "telefono_contacto"))) return { error: TELEFONO_MAL };
  const email = texto(datos, "email_contacto").toLowerCase();
  if (email && !ES_EMAIL.test(email)) return { error: "El email de contacto no parece correcto." };
  const boton = texto(datos, "web_boton");
  if (boton.length > 40) return { error: "El texto del botón grande no puede pasar de 40 letras." };
  // La sede: un nombre o dirección y su punto en el mapa (los dos números van juntos).
  const sedeLat = Number(texto(datos, "sede_lat"));
  const sedeLon = Number(texto(datos, "sede_lon"));
  const conPunto = texto(datos, "sede_lat") !== "" && texto(datos, "sede_lon") !== "" && Math.abs(sedeLat) <= 90 && Math.abs(sedeLon) <= 180;
  // Si se escribió algo y no es un punto válido, se dice (antes se ignoraba sin avisar).
  if ((texto(datos, "sede_lat") !== "" || texto(datos, "sede_lon") !== "") && (!conPunto || Number.isNaN(sedeLat) || Number.isNaN(sedeLon))) {
    return { error: "El punto del sitio en el mapa no es válido. Márcalo tocando el mapa o pega las coordenadas como 36.84, -2.95." };
  }

  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id, logo_ruta, portada_ruta").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No se encuentra el club." };

  // Logo y foto de portada: una nueva sustituye a la anterior; si se ha quitado en el formulario, se queda sin ella.
  const imagenes: Record<string, string | null> = {};
  const sobran: string[] = [];
  const nuevas: string[] = [];
  for (const campo of ["logo", "portada"] as const) {
    const anterior = club[`${campo}_ruta`] as string | null;
    const [fichero] = ficherosDe(datos, campo);
    if (fichero) {
      const subida = await subirFotos(supabase, club.id as string, [fichero], campo);
      if ("error" in subida) {
        await borrarFotos(supabase, nuevas);
        return { error: subida.error };
      }
      imagenes[`${campo}_ruta`] = subida.rutas[0]!;
      nuevas.push(subida.rutas[0]!);
      if (anterior) sobran.push(anterior);
    } else if (anterior && !datos.getAll(`${campo}_conservar`).includes(anterior)) {
      imagenes[`${campo}_ruta`] = null;
      sobran.push(anterior);
    }
  }

  const { data, error } = await supabase
    .from("clubes")
    .update({
      nombre,
      lema: textoONada(datos, "lema"),
      descripcion: textoONada(datos, "descripcion"),
      localidad: textoONada(datos, "localidad"),
      provincia: textoONada(datos, "provincia"),
      fundado_en: fundado ? Number(fundado) : null,
      // Club con junta o grupo de amigos: cambia los nombres de los roles y quién propone salidas.
      tipo: datos.get("tipo") === "grupo" ? "grupo" : "club",
      color,
      email_contacto: email || null,
      telefono_contacto: textoONada(datos, "telefono_contacto"),
      // Meta de km entre todos para la temporada (vacía: sin meta) y si sale en la Liga de clubes.
      meta_km: meta ? Number(meta) : null,
      en_liga: datos.get("en_liga") === "on",
      // Si lleva cuotas (solo se toca si la casilla estaba en el formulario: en un grupo no sale).
      ...(datos.get("cuotas_en_formulario") ? { sin_cuotas: datos.get("lleva_cuotas") !== "on" } : {}),
      // Privado: solo lo ven quienes son de él (la base de datos lo saca además de la Liga).
      privado: datos.get("privado") === "on",
      // El botón grande de la portada (vacío: «Quiero unirme») y dónde está la sede.
      web_boton: boton || null,
      sede_nombre: textoONada(datos, "sede_nombre")?.slice(0, 120) ?? null,
      sede_lat: conPunto ? sedeLat : null,
      sede_lon: conPunto ? sedeLon : null,
      ...enlaces,
      ...imagenes,
    })
    .eq("id", club.id)
    .select("id");
  if (error || !data?.length) {
    await borrarFotos(supabase, nuevas);
    return { error: error ? mensajeDeError(error) : "Solo quien lo administra puede cambiar su web." };
  }
  await borrarFotos(supabase, sobran);
  revalidatePath(`/c/${slug}`, "layout");
  revalidatePath("/portada");
  // El mapa del sitio se guarda una hora: si el club se hace privado (o deja de serlo), que Google lo sepa ya
  // (auditoría del 12/12/2026).
  revalidatePath("/sitemap.xml");
  return { ok: "Guardado. Ya se ve en la web pública." };
}

/** Lee y repasa los campos del formulario de una salida (el de crear y el de editar son el mismo). */
function leerSalida(datos: FormData) {
  const titulo = texto(datos, "titulo");
  const punto = texto(datos, "punto_encuentro");
  const fecha = fechaLocalAIso(texto(datos, "fecha"));
  const plazasTexto = texto(datos, "plazas");
  const plazas = plazasTexto ? Number(plazasTexto) : null;
  if (!titulo || !punto) return { error: "Pon un título y el punto de encuentro." };
  if (!fecha) return { error: "Elige el día y la hora de la salida." };
  // Un año mal escrito (2206, 9999) deja la salida perdida en el calendario.
  if (new Date(fecha).getTime() > Date.now() + 3 * 365 * 86400000) return { error: "Esa fecha queda a más de tres años. Revisa el año." };
  if (plazas !== null && (!Number.isInteger(plazas) || plazas < 1)) return { error: "Las plazas tienen que ser un número (o déjalo vacío si no hay límite)." };
  const tipos_moto = datos.getAll("tipos_moto").map(String).filter((t) => TIPOS_DE_MOTO.some((x) => x.tipo === t));
  const campos = { titulo, punto_encuentro: punto, fecha, plazas, descripcion: textoONada(datos, "descripcion"), abierta: datos.get("abierta") === "on", tipos_moto };
  // El bloque del mapa solo va en el formulario de editar.
  if (!datos.has("con_mapa")) return { campos };

  const lat = texto(datos, "encuentro_lat");
  const lon = texto(datos, "encuentro_lon");
  const enlace = texto(datos, "ruta_enlace");
  const rutaTexto = texto(datos, "ruta");
  let ruta: Punto[] | null = null;
  if (rutaTexto) {
    try {
      ruta = leerRuta(JSON.parse(rutaTexto));
    } catch {
      ruta = null;
    }
    if (!ruta) return { error: "La ruta no se ha leído bien. Vuelve a importar el GPX." };
  }
  if (enlace && !/^https:\/\/\S+$/.test(enlace)) return { error: "El enlace a la ruta tiene que empezar por https://" };
  // Las paradas (desayuno, café, repostaje, comida): llegan en JSON; lo que no tenga forma se queda fuera y la base de
  // datos lo vuelve a comprobar (JAU116).
  let paradas: Parada[] = [];
  try {
    paradas = leerParadas(JSON.parse(texto(datos, "paradas") || "[]")).map((p) => ({ ...p, km: Math.round(p.km), sitio: p.sitio ? p.sitio.slice(0, 120) : null }));
  } catch {
    return { error: "Las paradas no se han leído bien. Vuelve a ponerlas." };
  }
  return {
    campos: {
      ...campos,
      encuentro_lat: lat && lon ? Number(lat) : null,
      encuentro_lon: lat && lon ? Number(lon) : null,
      ruta,
      ruta_nombre: ruta ? textoONada(datos, "ruta_nombre") : null,
      ruta_enlace: enlace || null,
      comida: textoONada(datos, "comida"),
      precio: textoONada(datos, "precio"),
      repostaje: textoONada(datos, "repostaje"),
      vuelta: textoONada(datos, "vuelta"),
      paradas,
      llevar: textoONada(datos, "llevar"),
      dificultad: DIFICULTADES.find((d) => d.valor === texto(datos, "dificultad"))?.valor ?? null,
    },
  };
}

export async function crearSalida(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const leido = leerSalida(datos);
  if ("error" in leido) return { error: leido.error };
  if (new Date(leido.campos.fecha) < new Date()) return { error: "Esa fecha ya ha pasado. Revisa el día y el año." };

  // Con una ruta compartida desde otra app (Kurviger…): el trazado, su nombre y, de punto de encuentro en el mapa, el
  // comienzo de la ruta (se puede mover al editar).
  let conRuta = {};
  if (datos.has("ruta_compartida")) {
    let ruta: Punto[] | null = null;
    try {
      ruta = leerRuta(JSON.parse(texto(datos, "ruta_compartida")));
    } catch {
      ruta = null;
    }
    const enlace = texto(datos, "ruta_enlace");
    if (!ruta && !enlace) return { error: "La ruta no se ha leído bien. Vuelve a compartirla." };
    conRuta = {
      ...(ruta ? { ruta, ruta_nombre: textoONada(datos, "ruta_nombre"), encuentro_lat: ruta[0]![0], encuentro_lon: ruta[0]![1] } : {}),
      ...(/^https:\/\/\S+$/.test(enlace) ? { ruta_enlace: enlace.slice(0, 500) } : {}),
    };
  }

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data, error } = await supabase.from("salidas").insert({ club_id: clubId, ...leido.campos, ...conRuta }).select("id").single();
  if (error) return { error: mensajeDeError(error) };
  // Correo a la gente del club (solo si es oficial; lo decide el aviso).
  const sitio = await direccionDelSitio();
  after(() => correoDeSalidaNueva({ sitio, salidaId: data.id as string }));
  revalidatePath(`/c/${slug}`, "layout");
  // A la salida: arriba sale «Prepara la salida», con el punto en el mapa, la ruta y lo demás, paso a paso.
  (await cookies()).set(`hecho-${data.id as string}`, "Salida creada: ya se pueden apuntar.", {
    maxAge: 30,
    httpOnly: true,
    sameSite: "lax",
    path: `/c/${slug}/salidas/${data.id as string}`,
  });
  redirect(`/c/${slug}/salidas/${data.id as string}`);
}

/**
 * «Queda con tu gente», en el inicio de un club o grupo sin estrenar: con el día y el sitio se crea la primera salida y
 * se saca el enlace de entrada, para avisar a todos con un mensaje. Eran dos caminos separados y casi nadie hacía los
 * dos (23/12/2026: ocho grupos creados en dos semanas, ninguno con una salida).
 */
export async function quedarConMiGente(slug: string, previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!texto(datos, "punto_encuentro")) return { error: "Escribe dónde quedáis, por ejemplo «Gasolinera de la entrada del pueblo»." };
  if (!texto(datos, "titulo")) datos.set("titulo", "Primera salida");
  const leido = leerSalida(datos);
  if ("error" in leido) return { error: leido.error };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  // Si no se puede sacar el enlace, la salida se crea igual: se saca luego desde ella.
  const { error } = await supabase.rpc("enlace_entrada_abrir", { p_club: clubId, p_nuevo: false });
  if (error) console.error(`[quedar] ${error.message}`);
  return crearSalida(slug, previo, datos);
}

/** «Crear salida con esta ruta» (lo compartido desde otra app): el club o grupo va en el formulario. */
export async function crearSalidaConRuta(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const slug = texto(datos, "club");
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return { error: "Elige en qué club o grupo la creas." };
  return crearSalida(slug, _previo, datos);
}

/** Quién abre la ruta, quién cierra (escoba), quién lleva el botiquín y quién sabe de mecánica (vacío = nadie). */
export async function repartirPapeles(slug: string, salidaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const quien = (campo: string) => {
    const v = texto(datos, campo);
    return ES_UUID.test(v) ? v : null;
  };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("repartir_papeles", {
    p_salida: salidaId,
    p_guia: quien("guia"),
    p_escoba: quien("escoba"),
    p_botiquin: quien("botiquin"),
    p_mecanico: quien("mecanico"),
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
  return { ok: "Guardado: ya sale en la salida." };
}

/**
 * «Prepara la salida»: guarda solo lo que llega del mapa (el punto de encuentro, o la ruta y su enlace), sin tocar el
 * resto de la salida. Cada paso manda lo suyo; lo que no viene en el formulario se queda como estaba.
 */
export async function guardarMapaDeSalida(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra la salida." };
  const cambios: Record<string, unknown> = {};
  if (datos.has("encuentro_lat")) {
    const lat = Number(texto(datos, "encuentro_lat"));
    const lon = Number(texto(datos, "encuentro_lon"));
    if (!texto(datos, "encuentro_lat") || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      return { error: "Toca el mapa donde quedáis." };
    }
    cambios.encuentro_lat = lat;
    cambios.encuentro_lon = lon;
  }
  if (datos.has("ruta")) {
    let ruta: Punto[] | null = null;
    const rutaTexto = texto(datos, "ruta");
    if (rutaTexto) {
      try {
        ruta = leerRuta(JSON.parse(rutaTexto));
      } catch {
        ruta = null;
      }
      if (!ruta) return { error: "La ruta no se ha leído bien. Vuelve a elegir el GPX." };
    }
    const enlace = texto(datos, "ruta_enlace");
    if (enlace && !/^https:\/\/\S+$/.test(enlace)) return { error: "El enlace a la ruta tiene que empezar por https://" };
    if (!ruta && !enlace) return { error: "Elige el GPX o pega el enlace de la ruta." };
    if (ruta) {
      cambios.ruta = ruta;
      cambios.ruta_nombre = textoONada(datos, "ruta_nombre");
    }
    if (enlace) cambios.ruta_enlace = enlace.slice(0, 500);
  }
  if (!Object.keys(cambios).length) return { error: "No hay nada que guardar." };
  const supabase = await crearCliente();
  // Ponerlo por primera vez no es un cambio; moverlo, sí: a quien va le llega el correo, como al editar la salida.
  const { data: antes } = "encuentro_lat" in cambios
    ? await supabase.from("salidas").select("encuentro_lat, encuentro_lon").eq("id", id).maybeSingle()
    : { data: null };
  const { data, error } = await supabase.from("salidas").update(cambios).eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para cambiar esta salida." };
  if (antes?.encuentro_lat != null && (antes.encuentro_lat !== cambios.encuentro_lat || antes.encuentro_lon !== cambios.encuentro_lon)) {
    const [sitio, quien] = await Promise.all([direccionDelSitio(), miId(supabase)]);
    after(() => correoDeSalidaCambiada({ sitio, salidaId: id, quien }));
  }
  revalidatePath(`/c/${slug}/salidas/${id}`);
  return { ok: "Guardado." };
}

export async function guardarSalida(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const leido = leerSalida(datos);
  if ("error" in leido) return { error: leido.error };

  const supabase = await crearCliente();
  const { data: actual } = await supabase.from("salidas").select("club_id, cartel_ruta").eq("id", id).maybeSingle();
  if (!actual) return { error: "No se encuentra la salida." };

  // Cartel: uno nuevo sustituye al anterior; si se ha quitado en el formulario, la salida se queda sin él.
  const anterior = (actual.cartel_ruta as string | null) ?? null;
  const cartel: { cartel_ruta?: string | null } = {};
  let nuevo: string | null = null;
  const [fichero] = ficherosDe(datos, "cartel");
  if (fichero) {
    const subida = await subirFotos(supabase, actual.club_id as string, [fichero], "cartel", "cartel.");
    if ("error" in subida) return { error: subida.error };
    nuevo = subida.rutas[0]!;
    cartel.cartel_ruta = nuevo;
  } else if (anterior && !datos.getAll("cartel_conservar").includes(anterior)) {
    cartel.cartel_ruta = null;
  }

  const { data, error } = await supabase.from("salidas").update({ ...leido.campos, ...cartel }).eq("id", id).select("id");
  if (error || !data?.length) {
    await borrarFotos(supabase, [nuevo]);
    return { error: error ? mensajeDeError(error) : "No tienes permiso para cambiar esta salida." };
  }
  if (anterior && "cartel_ruta" in cartel) await borrarFotos(supabase, [anterior]);
  // Si se han subido las plazas, a quien estaba en la lista de espera le llega el aviso (solo si de verdad hay sitio).
  const [sitioDeCorreo, quien] = await Promise.all([direccionDelSitio(), miId(supabase)]);
  after(() => correoDeHueco({ sitio: sitioDeCorreo, salidaId: id }));
  // Si ha cambiado el día, la hora o el punto de encuentro (lo marca la base de datos), a quien va le llega el aviso.
  after(() => correoDeSalidaCambiada({ sitio: sitioDeCorreo, salidaId: id, quien }));
  revalidatePath(`/c/${slug}`, "layout");
  // El aviso de arriba dice lo que acaba de pasar: si se acababa de crear (aviso de 30 segundos), ya no es «Salida creada»
  // (auditoría del 18/12/2026: al crearla y corregir algo enseguida salía otra vez).
  (await cookies()).set(`hecho-${id}`, "Cambios guardados.", { maxAge: 30, httpOnly: true, sameSite: "lax", path: `/c/${slug}/salidas/${id}` });
  redirect(`/c/${slug}/salidas/${id}`);
}

/** Abrir de un toque una salida que era solo de los vuestros (desde «Compartir la salida»). La base de datos decide si
 * se puede: una ruta libre de un club nunca es abierta, y solo la cambia quien la lleva. */
export async function abrirSalida(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("salidas").update({ abierta: true }).eq("id", id).select("abierta");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para cambiar esta salida." };
  if (!data[0]!.abierta) return { error: "Esta salida no se puede abrir: una ruta libre solo la ve vuestra gente." };
  revalidatePath(`/c/${slug}`, "layout");
  revalidatePath("/rutas");
  revalidatePath("/concentraciones");
  revalidatePath("/portada");
  revalidatePath("/sitemap.xml");
  redirect(`/c/${slug}/salidas/${id}`);
}

/** Cancelar una salida (o volver a ponerla en pie). Los apuntados se conservan. */
export async function cambiarEstadoDeSalida(slug: string, id: string, estado: "programada" | "cancelada", _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("salidas").update({ estado }).eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para cambiar esta salida." };
  if (estado === "cancelada") {
    const [sitio, quien] = await Promise.all([direccionDelSitio(), miId(supabase)]);
    after(() => correoDeSalidaCancelada({ sitio, salidaId: id, quien }));
  } else {
    // Vuelve a hacerse: quien la vio cancelada tiene que saberlo.
    const [sitio, quien] = await Promise.all([direccionDelSitio(), miId(supabase)]);
    after(() => correoDeSalidaCambiada({ sitio, salidaId: id, quien, vuelve: true }));
  }
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/salidas/${id}`);
}

// ---------------------------------------------------------------------------------------------
// Fichas de socios
// ---------------------------------------------------------------------------------------------

/** Cada socio guarda su perfil: lo que ven los compañeros y lo reservado (teléfono y contacto de emergencia). */
export async function guardarMiPerfil(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  if (!nombre) return { error: "El nombre no puede quedar vacío." };
  // Antes de subir ninguna foto: si se mirase después, cada intento con el teléfono mal dejaría una foto suelta.
  for (const campo of ["telefono", "emergencia_telefono"]) {
    const valor = textoONada(datos, campo);
    if (valor && !esTelefono(valor)) return { error: campo === "telefono" ? TELEFONO_MAL : `El teléfono de emergencia no parece correcto: escribe solo el número, como 600 123 456.` };
  }

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };

  // Foto del socio y de su moto: una nueva sustituye a la anterior; si se ha quitado en el formulario, se queda sin ella.
  const { data: actual } = await supabase.from("perfiles").select("foto_ruta, moto_foto_ruta").eq("id", sesion.user.id).maybeSingle();
  const imagenes: Record<string, string | null> = {};
  const sobran: string[] = [];
  const nuevas: string[] = [];
  for (const [campo, columna, clase] of [["foto", "foto_ruta", "cara"], ["moto_foto", "moto_foto_ruta", "moto"]] as const) {
    const anterior = (actual?.[columna] as string | null | undefined) ?? null;
    const [fichero] = ficherosDe(datos, campo);
    if (fichero) {
      // La anterior se borra solo cuando la nueva ya está guardada: si algo falla, el perfil no se queda sin foto.
      const subida = await subirFotos(supabase, carpetaDeUsuario(sesion.user.id), [fichero], clase);
      if ("error" in subida) {
        await borrarFotos(supabase, nuevas);
        return { error: subida.error };
      }
      imagenes[columna] = subida.rutas[0]!;
      nuevas.push(subida.rutas[0]!);
      if (anterior) sobran.push(anterior);
    } else if (anterior && !datos.getAll(`${campo}_conservar`).includes(anterior)) {
      imagenes[columna] = null;
      sobran.push(anterior);
    }
  }

  const { error: alGuardar } = await supabase
    .from("perfiles")
    .update({
      nombre,
      mote: textoONada(datos, "mote"),
      moto: textoONada(datos, "moto"),
      moto_tipo: TIPOS_DE_MOTO.some((x) => x.tipo === texto(datos, "moto_tipo")) ? texto(datos, "moto_tipo") : null,
      genero: texto(datos, "genero") === "m" || texto(datos, "genero") === "f" ? texto(datos, "genero") : null,
      localidad: textoONada(datos, "localidad"),
      sobre_mi: textoONada(datos, "sobre_mi"),
      ...imagenes,
    })
    .eq("id", sesion.user.id);
  if (alGuardar) {
    await borrarFotos(supabase, nuevas);
    return { error: mensajeDeError(alGuardar) };
  }
  await borrarFotos(supabase, sobran);

  const { error: alGuardarReservado } = await supabase.from("perfiles_reservados").upsert({
    usuario_id: sesion.user.id,
    telefono: textoONada(datos, "telefono"),
    telefono_visible: datos.get("telefono_visible") === "on",
    emergencia_nombre: textoONada(datos, "emergencia_nombre"),
    emergencia_telefono: textoONada(datos, "emergencia_telefono"),
    bttalk: datos.get("bttalk") === "on",
  });
  if (alGuardarReservado) return { error: mensajeDeError(alGuardarReservado) };

  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Perfil guardado." };
}


export async function cambiarRol(slug: string, usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const rol = texto(datos, "rol");
  if (!(ORDEN_ROL as string[]).includes(rol)) return { error: "Elige un rol." };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  // Si cambia de rol y el cargo se deja como estaba, el cargo viejo se quita (un expresidente no sigue siendo «Presidente»).
  const { data: antes } = await supabase.from("miembros").select("rol, cargo").eq("club_id", clubId).eq("usuario_id", usuarioId).maybeSingle();
  const cargo = textoONada(datos, "cargo");
  const cargoFinal = antes && antes.rol !== rol && cargo === (antes.cargo ?? null) ? null : cargo;
  const { data, error } = await supabase
    .from("miembros")
    .update({ rol, cargo: cargoFinal })
    .eq("club_id", clubId)
    .eq("usuario_id", usuarioId)
    .select("usuario_id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para cambiar el rol de esta persona." };
  // Si era simpatizante o aspirante y ya no, le llega su correo (lo decide la base: `pasa_a_socio_en`).
  if (antes && ["simpatizante", "aspirante"].includes(antes.rol as string) && !["simpatizante", "aspirante"].includes(rol)) {
    const sitio = await direccionDelSitio();
    after(() => correoDePasoASocio({ sitio, clubId, usuarioId }));
  }
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Rol cambiado." };
}

/** Baja del club: deja de ver lo interno. Su cuenta sigue existiendo; para volver, se le invita de nuevo. */
export async function darDeBaja(slug: string, usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data, error } = await supabase
    .from("miembros")
    .update({ activo: false })
    .eq("club_id", clubId)
    .eq("usuario_id", usuarioId)
    .select("usuario_id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para dar de baja a esta persona." };
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/socios`);
}

// ---------------------------------------------------------------------------------------------
// Alta de socios por invitación
// ---------------------------------------------------------------------------------------------

const ROLES_INVITABLES = ["socio", "aspirante", "simpatizante", "jefe_ruta", "junta"];
const ES_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** La junta crea una invitación y pasa a la pantalla donde está el enlace y el QR. */
export async function crearInvitacion(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  const email = texto(datos, "email").toLowerCase() || null;
  const rol = ROLES_INVITABLES.includes(texto(datos, "rol")) ? texto(datos, "rol") : "socio";
  const solicitud = texto(datos, "solicitud");
  if (!nombre) return { error: "Pon el nombre de la persona a la que invitas." };
  if (email && !ES_EMAIL.test(email)) return { error: "Ese email no parece correcto. Puedes dejarlo vacío." };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  // Si ya hay una invitación sin usar para ese email, no se manda otra (le llegarían dos correos).
  if (email) {
    const { data: pendiente } = await supabase
      .from("invitaciones")
      .select("id")
      .eq("club_id", clubId)
      .eq("estado", "pendiente")
      .eq("email", email)
      .gt("caduca_en", new Date().toISOString())
      .limit(1)
      .maybeSingle();
    if (pendiente) return { error: "Ya hay una invitación sin usar para ese email. Mírala en «Invitaciones sin usar»: desde ahí puedes volver a pasarla o anularla." };
  }
  const { data, error } = await supabase
    .from("invitaciones")
    .insert({ club_id: clubId, nombre, email, rol, cargo: textoONada(datos, "cargo"), solicitud_id: ES_UUID.test(solicitud) ? solicitud : null })
    .select("id")
    .single();
  if (error) return { error: mensajeDeError(error) };
  // Con email, la invitación le llega también por correo (con el nombre de quien invita).
  if (email) {
    const yo = await miId(supabase);
    const [sitio, { data: perfil }] = await Promise.all([
      direccionDelSitio(),
      yo ? supabase.from("perfiles").select("nombre, mote").eq("id", yo).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const quienInvita = perfil ? ((perfil.mote as string | null)?.trim() || (perfil.nombre as string)) : null;
    // Se espera a que salga: la pantalla siguiente dice si se ha mandado o hay que pasarle el enlace a mano.
    await correoDeInvitacion({ sitio, invitacionId: data.id as string, quienInvita }).catch((e) => console.error(`[correo] invitacion: ${String(e)}`));
  }
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/junta/invitacion/${data.id as string}`);
}

export async function anularInvitacion(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("invitaciones").update({ estado: "anulada" }).eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No se ha podido anular: puede que ya no esté o que ya no lleves esto." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Invitación anulada: ese enlace ya no sirve. Si lo pidió por la web, vuelve a «Quieren entrar»." };
}

export async function descartarSolicitud(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  // Se borra: lleva datos de alguien de fuera (email, teléfono) que ya no hacen falta.
  // Solo las pendientes: una aceptada guarda quién trajo a esa persona (sus puntos).
  const { data, error } = await supabase.from("solicitudes").delete().eq("id", id).eq("estado", "pendiente").select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Esa solicitud ya no está pendiente: alguien la ha atendido antes. Recarga la pantalla." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Solicitud descartada y borrada." };
}

/**
 * Si quien acaba de entrar lo hace con una invitación de presidente (las crea la administración al dar de alta un club),
 * le llega un correo a la administración: así se sabe que el club ya está en marcha sin tener que ir a mirarlo. El
 * 8/12/2026 se aceptó RODALMERIA y no había forma de enterarse de si su presidente había entrado.
 */
async function avisarSiEntraQuienPreside(token: string) {
  const servicio = crearClienteDeServicio();
  if (!servicio) return;
  const { data: inv } = await servicio.from("invitaciones").select("id, rol, nombre, club_id, estado").eq("token", token).maybeSingle();
  if (!inv || inv.rol !== "presidente" || inv.estado !== "aceptada") return;
  // Si lo creó él mismo desde «Crea tu club», a la administración ya le llegó «Club nuevo»: no otro correo más.
  const { count: propio } = await servicio.from("peticiones_alta").select("id", { count: "exact", head: true })
    .eq("club_id", inv.club_id as string).not("confirmada_en", "is", null);
  if ((propio ?? 0) > 0) return;
  const { data: club } = await servicio.from("clubes").select("nombre, tipo, color").eq("id", inv.club_id as string).maybeSingle();
  if (!club) return;
  const sitio = await direccionDelSitio();
  const grupo = club.tipo === "grupo";
  after(() =>
    correoParaLaAdministracion({
      sitio,
      tipo: "alta",
      ref: inv.id as string,
      asunto: `${club.nombre as string} ya tiene ${grupo ? "quien lo lleve" : "presidente"}`,
      titulo: `${club.nombre as string} ya está en marcha`,
      parrafos: [`**${(inv.nombre as string | null) || "Quien lo pidió"}** ha aceptado la invitación y ya está dentro ${grupo ? "del grupo" : "del club"}. Ahora le toca invitar a su gente.`],
      ruta: `/admin/clubes/${inv.club_id as string}`,
      club: { nombre: club.nombre as string, color: (club.color as string | null) ?? null },
    }),
  );
}

/** Quien ya tiene cuenta en Jauría (por otro club) acepta la invitación con ella. */
/**
 * Marca la invitación como abierta (solo sí o no) para que la junta sepa que ya la ha mirado. La llama la pantalla de la
 * invitación desde el móvil de quien la abre, no al pedir la página: la vista previa de WhatsApp no cuenta.
 */
export async function marcarInvitacionAbierta(token: string): Promise<void> {
  if (!/^[0-9a-f]{64}$/.test(token)) return;
  const supabase = await crearCliente();
  await supabase.rpc("invitacion_abierta", { p_token: token });
}

export async function unirmeConMiCuenta(token: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data: slug, error } = await supabase.rpc("invitacion_aceptar", { p_token: token });
  if (error) return { error: mensajeDeError(error) };
  await programarBienvenida(slug as string);
  await avisarSiEntraQuienPreside(token);
  revalidatePath(`/c/${slug as string}`, "layout");
  redirect(`/c/${slug as string}/inicio`);
}

/** La persona invitada se crea su cuenta y entra en el club. */
export async function registrarmeConInvitacion(token: string, firma: string | null, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  const email = texto(datos, "email").toLowerCase();
  const contrasena = String(datos.get("contrasena") ?? "");
  if (!nombre) return { error: "Dinos cómo te llamas." };
  if (!ES_EMAIL.test(email)) return { error: "Escribe un email válido: será tu usuario para entrar." };
  const floja = await contrasenaFloja(contrasena, email);
  if (floja) return { error: floja };

  const supabase = await crearCliente();
  const { data: filas } = await supabase.rpc("invitacion_ver", { p_token: token });
  const invitacion = (filas as { valida: boolean; email: string | null }[] | null)?.[0];
  if (invitacion?.valida && invitacion.email && invitacion.email.toLowerCase() !== email) {
    return { error: "Esta invitación es para otro email. Usa el que te dio quien te invitó o pídele otra invitación." };
  }
  if (!invitacion?.valida) return { error: "La invitación ya no es válida: está usada, anulada o caducada. Pide otra a quien te invitó." };

  // El registro libre está apagado: la cuenta la crea el servidor, y solo con una invitación válida delante.
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio todavía no está preparado para dar de alta. Avisa a quien te invitó." };
  const { data: creada, error: alCrear } = await servicio.auth.admin.createUser({
    email,
    password: contrasena,
    email_confirm: true,
    user_metadata: { nombre, moto: textoONada(datos, "moto") },
  });
  if (alCrear) {
    console.error(`[alta por invitación] ${alCrear.status ?? "?"} ${alCrear.code ?? ""} ${alCrear.message} · clave de servicio: ${formaDeLaClaveDeServicio()}`);
    if (alCrear.code === "weak_password") return { error: "Esa contraseña es demasiado fácil. Prueba con otra más larga o con números." };
    const yaExiste = alCrear.code === "email_exists";
    return {
      error: yaExiste
        ? "Ya hay una cuenta con ese email. Entra con ella y vuelve a abrir este enlace."
        : "No se ha podido crear la cuenta. Inténtalo de nuevo.",
    };
  }

  // Si al final no entra en el club (la invitación la usó otro a la vez, por ejemplo), la cuenta recién creada se
  // borra: no quedan cuentas sueltas con emails de otros.
  const deshacer = async () => {
    if (creada.user) await servicio.auth.admin.deleteUser(creada.user.id);
  };
  const { error: alEntrar } = await supabase.auth.signInWithPassword({ email, password: contrasena });
  if (alEntrar) {
    await deshacer();
    return { error: "No hemos podido crear tu cuenta. Inténtalo de nuevo." };
  }
  const { data: slug, error: alAceptar } = await supabase.rpc("invitacion_aceptar", { p_token: token });
  if (alAceptar) {
    await supabase.auth.signOut();
    await deshacer();
    return { error: mensajeDeError(alAceptar) };
  }
  if (firmaDelCorreoVale(token, email, firma)) {
    // Ha abierto el enlace que le llegó a ese mismo correo (lleva nuestra firma): el correo es suyo.
    await programarBienvenida(slug as string, creada.user?.id);
  } else if (creada.user) {
    // Ha entrado por el enlace a secas (WhatsApp, QR): el correo que ha escrito no está comprobado. Hasta que lo
    // confirme, solo le llega ese enlace.
    const { clubId } = await idDelClub(slug as string);
    const sitio = await direccionDelSitio();
    const usuarioId = creada.user.id;
    await apuntarSinConfirmar(usuarioId);
    after(() => correoParaConfirmar({ sitio, usuarioId, clubId }));
  }
  await avisarSiEntraQuienPreside(token);
  revalidatePath(`/c/${slug as string}`, "layout");
  redirect(`/c/${slug as string}/inicio`);
}

/** Volver a mandar el enlace para confirmar el correo (desde el aviso de «Perfil»). */
export async function reenviarConfirmacion(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const usuarioId = await miId(supabase);
  if (!usuarioId) return { error: "Vuelve a entrar para continuar." };
  const { clubId } = await idDelClub(slug);
  const sitio = await direccionDelSitio();
  const r = await correoParaConfirmar({ sitio, usuarioId, clubId }).catch(() => "error" as const);
  if (r === "confirmado") return { ok: "Tu correo ya está confirmado." };
  if (r === "reciente") return { ok: "Te lo mandamos hace unos minutos. Mira también en «Spam» o «Promociones»; si no llega, dale otra vez en un rato." };
  if (r !== "enviado") return { error: "No hemos podido mandarlo ahora mismo. Dale otra vez en un minuto." };
  return { ok: "Te lo hemos vuelto a mandar. Mira también en «Spam» o «Promociones»." };
}

// ---------------------------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------------------------

/** Manda un mensaje al chat general o al de la junta. Quién puede escribir en cada canal lo decide la base de datos. */
export async function enviarMensaje(
  slug: string,
  canal: "general" | "junta" | "salida" | "noticia",
  mensaje: string,
  /** De qué salida (canal `salida`) o de qué noticia (canal `noticia`) es. */
  sobre?: string,
  /** El mensaje al que responde (la base de datos lo quita si no es de la misma conversación). */
  respondeA?: string | null,
): Promise<EstadoAccion> {
  const limpio = mensaje.trim().slice(0, 2000);
  if (!limpio) return { error: "Escribe algo antes de enviar." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  if ((canal === "salida" || canal === "noticia") && !(sobre && ES_UUID.test(sobre))) {
    return { error: canal === "salida" ? "No se encuentra la salida." : "No se encuentra la noticia." };
  }
  const { error } = await supabase.from("chat_mensajes").insert({
    club_id: clubId,
    canal,
    salida_id: canal === "salida" ? sobre : null,
    noticia_id: canal === "noticia" ? sobre : null,
    texto: limpio,
    responde_a: respondeA && ES_UUID.test(respondeA) ? respondeA : null,
  });
  if (error) return { error: mensajeDeError(error) };
  // Quien escribe ya ha visto la conversación.
  await supabase.rpc("marcar_visto", { p_canal: canal, p_ref: canal === "salida" || canal === "noticia" ? sobre : clubId });
  return {};
}

/** «Me interesa» en una salida (como en los eventos de Facebook), o quitarlo. */
export async function marcarInteres(slug: string, salidaId: string, interesa: boolean, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  const { error } = interesa
    ? await supabase.from("salida_interesados").insert({ salida_id: salidaId })
    : await supabase.from("salida_interesados").delete().eq("salida_id", salidaId).eq("usuario_id", (await supabase.auth.getUser()).data.user?.id ?? "");
  if (error && error.code !== "23505") return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
  return {};
}

// ---------------------------------------------------------------------------------------------
// Encuestas
// ---------------------------------------------------------------------------------------------

/** Nueva encuesta: pregunta, de 2 a 8 opciones y, si se quiere, hasta cuándo se vota. */
export async function crearEncuesta(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const pregunta = texto(datos, "pregunta").slice(0, 200);
  const opciones = datos
    .getAll("opcion")
    .map((o) => String(o).trim().slice(0, 80))
    .filter(Boolean);
  if (!pregunta) return { error: "Escribe la pregunta." };
  if (opciones.length < 2) return { error: "Pon al menos dos opciones." };
  if (opciones.length > MAXIMO_DE_OPCIONES) return { error: `Como mucho, ${MAXIMO_DE_OPCIONES} opciones.` };
  const cierra = texto(datos, "cierra");
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data: sesion } = await supabase.auth.getUser();
  const { error } = await supabase.from("encuestas").insert({
    club_id: clubId,
    pregunta,
    opciones,
    varias: datos.get("varias") === "on",
    cierra_en: cierra ? fechaLocalAIso(cierra) : null,
    creada_por: sesion.user?.id,
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Encuesta publicada. Ya pueden votar." };
}

export async function votarEncuesta(slug: string, encuestaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const opciones = datos
    .getAll("opcion")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= MAXIMO_DE_OPCIONES);
  if (!opciones.length) return { error: "Elige una opción." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("votar_encuesta", { p_encuesta: encuestaId, p_opciones: opciones });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "¡Voto guardado!" };
}

/** Añadir una opción a una encuesta abierta (al final, para que los votos que hay no se muevan). */
export async function anadirOpcionEncuesta(slug: string, encuestaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const opcion = texto(datos, "opcion").slice(0, 80);
  if (!opcion) return { error: "Escribe la opción nueva." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("anadir_opcion_encuesta", { p_encuesta: encuestaId, p_texto: opcion });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Opción añadida. Ya se puede votar." };
}

export async function cerrarEncuesta(slug: string, encuestaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("encuestas").update({ cierra_en: new Date().toISOString() }).eq("id", encuestaId).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo la cierra quien la creó o quien organiza." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Encuesta cerrada." };
}

/** Volver a abrir una encuesta cerrada (sin fecha de cierre: hasta que se cierre otra vez a mano). Los votos siguen. */
export async function reabrirEncuesta(slug: string, encuestaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(encuestaId)) return { error: "No se encuentra la encuesta." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("encuestas").update({ cierra_en: null }).eq("id", encuestaId).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo la abre quien la creó o quien organiza." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Encuesta abierta otra vez: se puede votar." };
}

export async function borrarEncuesta(slug: string, encuestaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("encuestas").delete().eq("id", encuestaId).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo la borra quien la creó o quien organiza." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Encuesta borrada." };
}

// ---------------------------------------------------------------------------------------------
// Cuotas (el cuaderno del tesorero)
// ---------------------------------------------------------------------------------------------

export async function crearCuota(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre").slice(0, 80);
  const importe = leerEuros(texto(datos, "importe")) ?? Number.NaN;
  const vence = texto(datos, "vence");
  if (!nombre) return { error: "Ponle nombre a la cuota, por ejemplo «Cuota 2027»." };
  if (!Number.isFinite(importe) || importe <= 0 || importe > 99999) return { error: "El importe no parece correcto: escríbelo en euros, por ejemplo 40 o 40,50." };
  if (vence && !/^\d{4}-\d{2}-\d{2}$/.test(vence)) return { error: "La fecha no parece correcta." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { error } = await supabase.from("cuotas").insert({ club_id: clubId, nombre, importe, vence: vence || null });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/cuotas`);
  // Con la fecha ya pasada, el carné de quien no esté marcado dice «cuotas pendientes» desde ya: se avisa.
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
  if (vence && vence < hoy) {
    return { ok: "Cuota creada. Ojo: su fecha ya ha pasado, así que el carné de quien no esté marcado como pagado dirá «cuotas pendientes» desde ya. Marca a quien ya ha pagado." };
  }
  return { ok: "Cuota creada. Ahora marca quién va pagando." };
}

/** Marca o desmarca que un socio ha pagado una cuota. */
export async function marcarPago(slug: string, cuotaId: string, usuarioId: string, pagada: boolean, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(cuotaId) || !ES_UUID.test(usuarioId)) return { error: "No se encuentra." };
  const supabase = await crearCliente();
  const { error } = pagada
    ? await supabase.from("cuota_pagos").insert({ cuota_id: cuotaId, usuario_id: usuarioId })
    : await supabase.from("cuota_pagos").delete().eq("cuota_id", cuotaId).eq("usuario_id", usuarioId);
  if (error && error.code !== "23505") return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/cuotas`);
  return {};
}

export async function borrarCuota(slug: string, cuotaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  // Se lleva con ella quién la había pagado: con confirmación.
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar: se borran también los pagos apuntados." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("cuotas").delete().eq("id", cuotaId).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo la junta borra cuotas." };
  revalidatePath(`/c/${slug}/cuotas`);
  return { ok: "Cuota borrada." };
}

/** La dirección que se propone para un club nuevo a partir de su nombre: «Pá onde vamos?» → «pa-onde-vamos». */
function aDireccion(nombre: string) {
  return nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ñ/g, "n").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36);
}

/**
 * Huella de la conexión de quien pide un club (para el tope diario y el bloqueo de «Rechazar»): la IP cifrada con un
 * secreto del servidor, nunca la IP. Sin IP (en local a veces), nada.
 */
async function huellaDeConexion(): Promise<string | null> {
  const cabeceras = await headers();
  const ip = ipDeConexion(cabeceras);
  if (!ip) return null;
  const secreto = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "jauria";
  return createHash("sha256").update(`${secreto}:${ip}`).digest("hex").slice(0, 32);
}

const NO_HA_SALIDO = "No hemos podido mandarte el correo ahora mismo. Mira que el email esté bien y dale otra vez en un minuto.";

/** «Crea tu club o grupo»: cualquiera, sin cuenta, crea el suyo (con email, al momento; si no, lo atiende la administración). */
export async function pedirAlta(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombreClub = texto(datos, "nombre_club").slice(0, 80);
  const contactoNombre = texto(datos, "contacto_nombre").slice(0, 80);
  const email = texto(datos, "contacto_email").slice(0, 160);
  const telefono = texto(datos, "contacto_telefono").slice(0, 30);
  if (!nombreClub) return { error: "Dinos cómo se llama vuestro club o grupo." };
  if (!contactoNombre) return { error: "Dinos tu nombre." };
  // Solo pueblos y ciudades de verdad (de la lista): así sale en el mapa de clubes.
  const escrito = texto(datos, "localidad_escrita").slice(0, 80);
  const lugarReal = localidadReal(texto(datos, "localidad"), texto(datos, "provincia")) ?? localidadEscrita(escrito);
  if (!lugarReal) {
    return {
      error: escrito
        ? `No sabemos cuál es «${escrito}»: vuelve a escribirlo y toca el vuestro en la lista que sale debajo.`
        : "Escribe vuestro pueblo o ciudad y toca el que es en la lista que sale debajo.",
    };
  }
  if (!email) return { error: "Déjanos tu email: con él entras." };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Ese email no parece bien escrito." };
  if (telefono && !esTelefono(telefono)) return { error: TELEFONO_MAL };
  // Campo trampa: las personas no lo ven; los programas que rellenan todo, sí.
  if (texto(datos, "web")) return { ok: "¡Recibido!" };
  if (!(await esUnaPersona(datos))) return { error: MENSAJE_ANTIRROBOTS };
  // Se guarda desde el servidor (la base de datos ya no deja mandarla directamente sin pasar el control antirrobots).
  const supabase = crearClienteDeServicio();
  if (!supabase) return { error: "Ahora mismo no se puede mandar. Inténtalo más tarde." };
  const esGrupo = datos.get("tipo") === "grupo";
  const sitio = await direccionDelSitio();
  const alMomento = Boolean(email) && (entorno() !== "real" || titularCompleto());
  const mirarCorreo = `Si no lo ves, mira en «Correo no deseado» o «Promociones».`;
  // ¿Lo ha pedido ya (mismo correo y mismo nombre, en los dos días que vale el botón)? Entonces no se hace otra
  // petición ni otro club: vale el mismo botón. Si fue hace nada, no se le manda otro correo igual; si no, se le
  // reenvía el mismo (por si lo borró).
  if (alMomento) {
    const { data: previas } = await supabase
      .from("peticiones_alta")
      .select("clave, creada_en, nombre_club")
      .ilike("contacto_email", email.replace(/[%_\\]/g, "\\$&"))
      .neq("estado", "descartada")
      .gte("creada_en", new Date(Date.now() - 47 * 3600_000).toISOString())
      .order("creada_en", { ascending: false })
      .limit(10);
    const misma = (previas ?? []).find((x) => normalizar(x.nombre_club as string) === normalizar(nombreClub) && x.clave);
    if (misma) {
      // Con freno: uno cada 10 minutos y tres al día como mucho a la misma dirección, por muchas veces que se mande.
      const { data: mandados, error: sinMirar } = await supabase
        .from("correos_enviados")
        .select("creado_en")
        .eq("tipo", "confirmar_alta")
        .eq("email", email.toLowerCase())
        // Solo los que de verdad salieron: uno que falló no puede dejar a nadie sin el suyo.
        .eq("estado", "enviado")
        .gte("creado_en", new Date(Date.now() - 24 * 3600_000).toISOString())
        .order("creado_en", { ascending: false })
        .limit(3);
      const hace10 = Date.now() - 10 * 60_000;
      const reciente =
        Boolean(sinMirar) ||
        (mandados ?? []).length >= 3 ||
        (mandados?.[0] ? new Date(mandados[0].creado_en as string).getTime() > hace10 : false);
      if (!reciente) {
        const clave = misma.clave as string;
        const r = await correoParaCrearClub({ sitio, para: email, nombre: contactoNombre, club: nombreClub, grupo: esGrupo, clave, reenvio: true });
        if (r !== "enviado") return { error: NO_HA_SALIDO };
      }
      return {
        ok: reciente
          ? `Ya te lo hemos mandado a ${email}: toca el botón de ese correo. ${mirarCorreo}`
          : `Te hemos vuelto a mandar el correo a ${email}. Toca su botón y entras a llevar ${esGrupo ? "tu grupo" : "tu club"}. ${mirarCorreo}`,
      };
    }
  }
  const { data: nueva, error } = await supabase.from("peticiones_alta").insert({
    tipo: datos.get("tipo") === "grupo" ? "grupo" : "club",
    nombre_club: nombreClub,
    localidad: lugarReal.nombre,
    provincia: lugarReal.provincia,
    miembros: textoONada(datos, "miembros")?.slice(0, 40) ?? null,
    contacto_nombre: contactoNombre,
    contacto_email: email || null,
    contacto_telefono: telefono || null,
    mensaje: textoONada(datos, "mensaje")?.slice(0, 1000) ?? null,
    padrino: /^[a-z0-9-]{1,60}$/.test(texto(datos, "padrino")) ? texto(datos, "padrino") : null,
    ip_huella: await huellaDeConexion(),
  }).select("id, clave").single();
  if (error) return { error: mensajeDeError(error) };
  // Con email, se crea en cuanto confirma su correo (migraciones 140 y 142): hasta tocar el botón del correo no se crea
  // nada. En el sitio real, solo cuando el aviso legal diga quién presta el servicio; si no, queda para la administración.
  if (alMomento) {
    const clave = (nueva as { clave: string }).clave;
    // Se espera a que salga: sin ese correo no hay club, y decir «te lo hemos mandado» sin que sea verdad lo deja tirado.
    const r = await correoParaCrearClub({ sitio, para: email, nombre: contactoNombre, club: nombreClub, grupo: esGrupo, clave });
    if (r !== "enviado") return { error: NO_HA_SALIDO };
    return { ok: `Te hemos mandado un correo a ${email}. Toca el botón que trae y entras a llevar ${esGrupo ? "tu grupo" : "tu club"}. ${mirarCorreo}` };
  }
  // Sin alta al momento: a la administración, para darlo de alta a mano.
  const lugar = [textoONada(datos, "localidad"), textoONada(datos, "provincia")].filter(Boolean).join(", ");
  after(() =>
    correoParaLaAdministracion({
      sitio,
      tipo: "peticion",
      ref: `${nombreClub}:${Date.now()}`,
      asunto: `${esGrupo ? "Un grupo" : "Un club"} quiere entrar: ${nombreClub}`,
      titulo: `${nombreClub} quiere Jauría`,
      parrafos: [`**${contactoNombre}** pide dar de alta ${esGrupo ? "su grupo" : "su club"}. Contéstale cuanto antes: es un posible fundador.`],
      ficha: [
        { icono: esGrupo ? "👥" : "🏁", titulo: esGrupo ? "Grupo" : "Club", valor: nombreClub },
        ...(lugar ? [{ icono: "📍", titulo: "Dónde", valor: lugar }] : []),
        ...(textoONada(datos, "miembros") ? [{ icono: "🏍️", titulo: "Cuántos son", valor: texto(datos, "miembros") }] : []),
        ...(email ? [{ icono: "✉️", titulo: "Email", valor: email }] : []),
        ...(telefono ? [{ icono: "📞", titulo: "Teléfono", valor: telefono }] : []),
        ...(textoONada(datos, "mensaje") ? [{ icono: "💬", titulo: "Mensaje", valor: texto(datos, "mensaje").slice(0, 600) }] : []),
      ],
      ruta: "/admin",
    }),
  );
  return { ok: "¡Recibido! Lo revisamos y te mandamos el enlace para entrar. Si nos has dejado el email, mira también en «Correo no deseado» o «Promociones»." };
}

/**
 * El botón del correo «Confirma tu correo para crear…» (migración 142): crea el club o grupo (privado y sin revisar) y
 * lleva a su invitación de presidente. Con un nombre feo no se crea: queda para la administración.
 */
export async function confirmarAlta(clave: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!/^[0-9a-f]{48}$/.test(clave)) return { error: "Este enlace no vale." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Ahora mismo no se puede. Inténtalo más tarde." };
  const { data: pet } = await servicio
    .from("peticiones_alta")
    .select("nombre_club, contacto_nombre, contacto_email, tipo, localidad, provincia, miembros")
    .eq("clave", clave)
    .maybeSingle();
  if (!pet) return { error: "Este enlace ya no vale. Si quieres crear tu club o grupo, vuelve a pedirlo." };
  const { data, error } = await servicio.rpc("confirmar_alta", { p_clave: clave, p_direccion: aDireccion(pet.nombre_club as string) });
  if (error) return { error: mensajeDeError(error) };
  const r = ((data ?? []) as { estado: string; club_id: string | null; token: string | null; direccion: string | null }[])[0];
  if (!r) return { error: "Este enlace ya no vale." };
  const email = pet.contacto_email as string;
  const nombreClub = pet.nombre_club as string;
  const esGrupo = pet.tipo === "grupo";
  const sitio = await direccionDelSitio();
  if (r.estado !== "ya") {
    const lugar = [pet.localidad, pet.provincia].filter(Boolean).join(", ");
    after(() =>
      correoParaLaAdministracion({
        sitio,
        tipo: "peticion",
        ref: `${clave}:${r.estado}`,
        asunto: r.estado === "revisar" ? `Revisar nombre: ${nombreClub}` : `${esGrupo ? "Grupo" : "Club"} nuevo en Jauría: ${nombreClub}`,
        titulo: r.estado === "revisar" ? `${nombreClub}: ¿va en serio?` : `${nombreClub} ya está en Jauría`,
        parrafos: [
          r.estado === "revisar"
            ? `**${pet.contacto_nombre as string}** ha confirmado su correo, pero el nombre parece ofensivo y no se ha creado. Si va en serio, dalo de alta a mano; si no, descártalo.`
            : `**${pet.contacto_nombre as string}** ha confirmado su correo y ha creado ${esGrupo ? "su grupo" : "su club"} (/c/${r.direccion}). Está **privado hasta que lo revises**: si está bien, dale a «Está bien»; si es falso u ofensivo, «Rechazar» lo borra y bloquea su correo.`,
        ],
        ficha: [
          { icono: esGrupo ? "👥" : "🏁", titulo: esGrupo ? "Grupo" : "Club", valor: nombreClub },
          ...(lugar ? [{ icono: "📍", titulo: "Dónde", valor: lugar }] : []),
          ...(pet.miembros ? [{ icono: "🏍️", titulo: "Cuántos son", valor: pet.miembros as string }] : []),
          { icono: "✉️", titulo: "Email", valor: email },
        ],
        ruta: r.club_id ? `/admin/clubes/${r.club_id}` : "/admin",
      }),
    );
  }
  // En el mapa de clubes desde el primer día: el punto de su pueblo (lo afinan en «Web del club»).
  if (r.estado === "creado" && r.club_id) {
    const punto = pet.localidad && pet.provincia ? localidadReal(pet.localidad as string, pet.provincia as string) : null;
    if (punto) await servicio.from("clubes").update({ sede_lat: punto.lat, sede_lon: punto.lon }).eq("id", r.club_id).is("sede_lat", null);
  }
  if (r.estado === "revisar") {
    return { ok: "Correo confirmado. Antes de crearlo le echamos un ojo al nombre y te escribimos en cuanto esté (suele ser en el día)." };
  }
  if (!r.token) redirect(`/entrar?siguiente=${encodeURIComponent(`/c/${r.direccion}/inicio`)}`);
  // Sin más correos: si cierra la pantalla, el mismo botón del correo de confirmar le vuelve a traer aquí.
  // Con la firma de que este correo es suyo (acaba de tocar su botón): no hay que confirmarlo otra vez.
  redirect(`/c/${r.direccion}/unirse/${r.token}?email=${encodeURIComponent(email)}&firma=${firmaDelCorreo(r.token as string, email)}`);
}

/** Qué avisos quiere cada uno: se guardan para todos sus clubes. */
export async function guardarAvisos(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Tienes que entrar otra vez." };
  const si = (campo: string) => datos.get(campo) === "on";
  const { error } = await supabase.from("preferencias_avisos").upsert({
    usuario_id: sesion.user.id,
    chat_general: si("chat_general"),
    chat_junta: si("chat_junta"),
    chat_salidas: si("chat_salidas"),
    noticias: si("noticias"),
    comentarios: si("comentarios"),
    sede: si("sede"),
    en_el_icono: si("en_el_icono"),
    en_pantalla: si("en_pantalla"),
    actualizado_en: new Date().toISOString(),
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Guardado. Así te avisaremos a partir de ahora." };
}

/** «Sí, avísame»: enciende el aviso en la pantalla del móvil sin tocar lo demás. El permiso lo pide el móvil (`components/avisos.tsx`). */
export async function encenderAvisosDelMovil(slug: string): Promise<{ error?: string }> {
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Tienes que entrar otra vez." };
  const { error } = await supabase
    .from("preferencias_avisos")
    .upsert({ usuario_id: sesion.user.id, en_pantalla: true, actualizado_en: new Date().toISOString() });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return {};
}

/** Da por visto todo lo que hay pendiente en el club. */
export async function marcarTodoVisto(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data, error } = await supabase.rpc("mis_avisos", { p_club: clubId });
  if (error) return { error: mensajeDeError(error) };
  const avisos = (data ?? []) as Aviso[];
  const vistos = await Promise.all(avisos.map((a) => supabase.rpc("marcar_visto", { p_canal: canalDeAviso(a), p_ref: a.ref })));
  const mal = vistos.find((v) => v.error)?.error;
  revalidatePath(`/c/${slug}`, "layout");
  if (mal) return { error: mensajeDeError(mal) };
  return { ok: "Todo al día." };
}

/** Borra un mensaje: el propio, o cualquiera si se modera el chat. */
export async function borrarMensaje(_slug: string, id: string): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("chat_mensajes").delete().eq("id", id).select("id, audio_ruta");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No puedes borrar ese mensaje." };
  // Si era un mensaje de voz, su audio se va con él.
  await quitarFicheros(data.map((m) => m.audio_ruta as string | null).filter((r): r is string => Boolean(r)));
  return {};
}

/** Poner o quitar una reacción a un mensaje del chat (quién la ve y la pone lo decide la base de datos). */
export async function reaccionar(id: string, emoji: string, poner: boolean): Promise<EstadoAccion> {
  if (!ES_UUID.test(id) || !(REACCIONES as readonly string[]).includes(emoji)) return { error: "No se puede reaccionar a ese mensaje." };
  const supabase = await crearCliente();
  const { error } = poner
    ? await supabase.from("chat_reacciones").upsert({ mensaje_id: id, emoji }, { onConflict: "mensaje_id,usuario_id,emoji", ignoreDuplicates: true })
    : // Solo se pueden quitar las propias (la regla de borrar de la base de datos).
      await supabase.from("chat_reacciones").delete().eq("mensaje_id", id).eq("emoji", emoji);
  if (error) return { error: error.code === "42501" ? "No se puede reaccionar a ese mensaje." : mensajeDeError(error) };
  return {};
}

export async function pedirUnirse(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  const email = texto(datos, "email");
  if (!nombre || !email) return { error: "Dinos tu nombre y un email para contestarte." };
  if (textoONada(datos, "telefono") && !esTelefono(texto(datos, "telefono"))) return { error: TELEFONO_MAL };
  if (!(await esUnaPersona(datos))) return { error: MENSAJE_ANTIRROBOTS };

  const { clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  // Se guarda desde el servidor (la base de datos ya no deja mandarla directamente sin pasar el control antirrobots).
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Ahora mismo no se puede mandar. Inténtalo más tarde." };
  const { error } = await servicio.from("solicitudes").insert({
    club_id: clubId,
    nombre,
    email,
    telefono: textoONada(datos, "telefono"),
    moto: textoONada(datos, "moto"),
    mensaje: textoONada(datos, "mensaje"),
    // Quién del club le pasó el enlace («Trae a un amigo»). La base de datos lo borra si no es del club.
    traido_por: ES_UUID.test(texto(datos, "traido_por")) ? texto(datos, "traido_por") : null,
  });
  if (error) return { error: mensajeDeError(error) };
  // A quien lleva la gente del club le llega un correo (y lo ve en la campana). Si era repetida, no sale otro.
  const sitio = await direccionDelSitio();
  after(() => correoDeSolicitud({ sitio, clubId, email }));
  return { ok: "¡Recibido! Se pondrán en contacto contigo." };
}

/** Fotos de una salida ya celebrada: cada socio sube las suyas a la galería. */
export async function subirFotosDeSalida(slug: string, salidaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const ficheros = ficherosDe(datos, "fotos");
  if (!ficheros.length) return { error: "Elige alguna foto." };
  if (ficheros.length > MAXIMO_DE_FOTOS) return { error: `Como mucho, ${MAXIMO_DE_FOTOS} fotos de cada vez.` };

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const { data: salida } = await supabase.from("salidas").select("club_id, fecha").eq("id", salidaId).maybeSingle();
  if (!salida) return { error: "No se encuentra la salida." };
  if (new Date(salida.fecha as string) > new Date()) return { error: "Las fotos se suben cuando la salida ya ha empezado." };

  const subida = await subirFotos(supabase, salida.club_id as string, ficheros, "foto", `g.${sesion.user.id}.`);
  if ("error" in subida) return { error: subida.error };
  const { error } = await supabase.from("salida_fotos").insert(subida.rutas.map((ruta) => ({ salida_id: salidaId, ruta })));
  if (error) {
    await borrarFotos(supabase, subida.rutas);
    return { error: mensajeDeError(error) };
  }
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
  return { ok: subida.rutas.length === 1 ? "Foto subida." : `${subida.rutas.length} fotos subidas.` };
}

/** Quitar una foto de la galería: la suya cada uno, y cualquiera quien organiza salidas. */
export async function borrarFotoDeSalida(slug: string, salidaId: string, fotoId: string, _datos: FormData): Promise<void> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("salida_fotos").delete().eq("id", fotoId).select("ruta");
  const borrada = data?.[0];
  if (error || !borrada) return avisoEnLaSalida(slug, salidaId, error ? mensajeDeError(error) : "No se ha podido borrar esa foto.");
  await borrarFotos(supabase, [borrada.ruta as string]);
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
}

/**
 * Vuelve a la salida con un aviso arriba (para las acciones que son botones sueltos, sin formulario). El texto va en una
 * cookie de medio minuto y no en la dirección: así nadie puede mandar un enlace que pinte lo que quiera en el aviso.
 */
async function avisoEnLaSalida(slug: string, salidaId: string, aviso: string): Promise<never> {
  (await cookies()).set(`aviso-${salidaId}`, aviso.slice(0, 300), { maxAge: 30, httpOnly: true, sameSite: "lax", path: `/c/${slug}/salidas/${salidaId}` });
  redirect(`/c/${slug}/salidas/${salidaId}`);
}

/** Votar «la moto del día» de una salida. Votar otra vez cambia el voto. */
export async function votarMotoDelDia(slug: string, salidaId: string, elegidoId: string, _datos: FormData): Promise<void> {
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return avisoEnLaSalida(slug, salidaId, "Vuelve a entrar para votar.");
  const { error } = await supabase
    .from("votos_moto_del_dia")
    .upsert({ salida_id: salidaId, votante_id: sesion.user.id, elegido_id: elegidoId }, { onConflict: "salida_id,votante_id" });
  if (error) return avisoEnLaSalida(slug, salidaId, mensajeDeError(error));
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
}
/** Pasar lista: quien organiza marca quién de los apuntados fue. Los no marcados quedan como que no fueron. */
export async function pasarLista(slug: string, salidaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const fueron = datos.getAll("fue").map(String).filter((id) => ES_UUID.test(id));
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("pasar_lista", { p_salida: salidaId, p_fueron: fueron });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  const n = Number(data ?? 0);
  return { ok: n === 1 ? "Lista guardada: fue 1 persona." : `Lista guardada: fueron ${n}.` };
}

/** Deja (o renueva) mi posición en una salida. La llama la pantalla cada minuto mientras se comparte. */
export async function compartirUbicacion(salidaId: string, lat: number, lon: number): Promise<EstadoAccion> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { error: "No se ha podido saber dónde estás." };
  const supabase = await crearCliente();
  // Se llama cada 15 segundos durante la salida: la sesión se comprueba aquí mismo, sin preguntar al servidor de cuentas.
  const { data: sesion } = await supabase.auth.getClaims();
  const yo = sesion?.claims?.sub;
  if (!yo) return { error: "Vuelve a entrar para continuar." };
  const { error } = await supabase
    .from("ubicaciones")
    .upsert({ salida_id: salidaId, usuario_id: yo, lat, lon }, { onConflict: "salida_id,usuario_id" });
  return error ? { error: mensajeDeError(error) } : {};
}

/** Dejar de compartir: mi posición se borra. */
export async function dejarDeCompartirUbicacion(salidaId: string): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  // Primero el pase de la app de Android (si la seguía mandando con el móvil bloqueado) y después la posición: al revés,
  // la app podría volver a escribirla entre los dos pasos.
  const { error: conPase } = await supabase.rpc("quitar_pase_de_ubicacion", { p_salida: salidaId });
  const { error } = await supabase.from("ubicaciones").delete().eq("salida_id", salidaId).eq("usuario_id", sesion.user.id);
  return conPase || error ? { error: mensajeDeError((conPase ?? error)!) } : {};
}

/** ¿La app de Android sigue mandando mi posición en esta salida con el móvil bloqueado? */
export async function laAppComparte(salidaId: string): Promise<boolean> {
  if (!ES_UUID.test(salidaId)) return false;
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("tengo_pase_de_ubicacion", { p_salida: salidaId });
  // Quien llama se queda como estaba: «no se ha podido mirar» no es «no la manda».
  if (error) throw new Error(error.message);
  return data === true;
}

/**
 * Pase para que la app de Android siga mandando tu posición con el móvil bloqueado (migración 123). Vale solo para ti,
 * para esta salida y hasta que acabe; la web se lo pasa a la app al abrir `intent://ubicacion`.
 */
export async function paseDeUbicacion(salidaId: string): Promise<{ pase?: string; error?: string }> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("pase_de_ubicacion", { p_salida: salidaId });
  if (error) return { error: mensajeDeError(error) };
  return typeof data === "string" ? { pase: data } : { error: "No se ha podido preparar. Prueba otra vez." };
}

/**
 * Pase para que la app de Android lleve la radio de la ruta con el móvil bloqueado (migración 131): oye las voces de
 * los demás y manda las tuyas sin la pantalla. Como el de la ubicación: solo tuyo, de esta salida y hasta que acabe.
 */
export async function paseDeRadio(salidaId: string): Promise<{ pase?: string; error?: string }> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("pase_de_radio", { p_salida: salidaId });
  if (error) return { error: mensajeDeError(error) };
  return typeof data === "string" ? { pase: data } : { error: "No se ha podido preparar. Prueba otra vez." };
}

/** ¿La app de este móvil (u otro mío) lleva la radio de esta salida? */
export async function laAppLlevaLaRadio(salidaId: string): Promise<boolean> {
  if (!ES_UUID.test(salidaId)) return false;
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("tengo_pase_de_radio", { p_salida: salidaId });
  if (error) throw new Error(error.message);
  return data === true;
}

/** «Apagar la radio» desde la pantalla: la app lo nota en la siguiente vuelta y quita su aviso. */
export async function apagarLaRadioDeLaApp(salidaId: string): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("quitar_pase_de_radio", { p_salida: salidaId });
  return error ? { error: mensajeDeError(error) } : {};
}

/** Lo que tarda en caducar «has entrado hace poco», para lo que no se puede confirmar con la contraseña. */
const MINUTOS_ENTRADA_RECIENTE = 10;
const VUELVE_A_ENTRAR_CON_GOOGLE = `Por seguridad, sal, vuelve a entrar con Google y hazlo en los ${MINUTOS_ENTRADA_RECIENTE} minutos siguientes.`;

/**
 * ¿Se abrió ESTA sesión hace poco? Mira cuándo se entró en la propia sesión (lo firma Supabase en el token), no la
 * última entrada de la cuenta: con `last_sign_in_at` bastaba que el dueño entrase en otro móvil para que una sesión
 * vieja o robada pudiera ponerse contraseña o borrar la cuenta (auditoría de seguridad del 20/12/2026).
 * El código del móvil no cuenta: es un segundo paso, no volver a entrar.
 */
async function entroHacePoco(supabase: Awaited<ReturnType<typeof crearCliente>>): Promise<boolean> {
  const { data: firmado } = await supabase.auth.getClaims();
  const pasos = ((firmado?.claims as { amr?: { method?: string; timestamp?: number }[] } | undefined)?.amr ?? []) as { method?: string; timestamp?: number }[];
  const desde = Date.now() / 1000 - MINUTOS_ENTRADA_RECIENTE * 60;
  return pasos.some((p) => !["totp", "mfa/totp", "mfa/phone", "mfa/webauthn", "mfa/recovery_code", "token_refresh"].includes(p.method ?? "") && (p.timestamp ?? 0) >= desde);
}

/**
 * Ponerse contraseña quien entró solo con Google (auditoría del 19/12/2026): no tiene una actual que escribir, así
 * que se pide haber entrado hace poco. Quien ya tiene contraseña usa «Cambiar contraseña».
 */
export async function ponerMiContrasena(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nueva = String(datos.get("nueva") ?? "");
  const repetida = String(datos.get("repetida") ?? "");
  if (nueva.length < 8) return { error: "La contraseña tiene que tener al menos 8 caracteres." };
  if (nueva !== repetida) return { error: "Las dos veces que la has escrito no coinciden." };
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user?.email) return { error: "Vuelve a entrar para continuar." };
  const floja = await contrasenaFloja(nueva, sesion.user.email);
  if (floja) return { error: floja };
  const { data: conContrasena } = await supabase.rpc("tengo_contrasena");
  if (conContrasena !== false) return { error: "Ya tienes contraseña: para cambiarla, escribe la actual." };
  if (!(await entroHacePoco(supabase))) return { error: VUELVE_A_ENTRAR_CON_GOOGLE };
  const { error } = await supabase.auth.updateUser({ password: nueva });
  if (error?.code === "insufficient_aal") return { error: "Antes de ponerla, entra con el código del móvil." };
  if (error) return { error: "No se ha podido poner la contraseña. Prueba con otra más larga o distinta." };
  revalidatePath("/", "layout");
  return { ok: "Contraseña puesta. Desde ahora puedes entrar con Google o con tu email y esta contraseña." };
}

/** Cambiar mi contraseña, sabiendo la actual. Cierra la sesión en los demás dispositivos. */
export async function cambiarContrasena(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const actual = String(datos.get("actual") ?? "");
  const nueva = String(datos.get("nueva") ?? "");
  const repetida = String(datos.get("repetida") ?? "");
  if (!actual || !nueva) return { error: "Escribe tu contraseña actual y la nueva." };
  if (nueva.length < 8) return { error: "La contraseña nueva tiene que tener al menos 8 caracteres." };
  if (nueva !== repetida) return { error: "Las dos veces que has escrito la contraseña nueva no coinciden." };
  if (nueva === actual) return { error: "La contraseña nueva es igual que la actual." };

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user?.email) return { error: "Vuelve a entrar para continuar." };
  const floja = await contrasenaFloja(nueva, sesion.user.email);
  if (floja) return { error: floja };
  const comprobada = await contrasenaCorrecta(sesion.user.email, actual);
  if (comprobada === "frenado") return { error: DEMASIADOS_INTENTOS };
  if (!comprobada) return { error: "La contraseña actual no es esa." };
  const { error } = await supabase.auth.updateUser({ password: nueva });
  if (error?.code === "insufficient_aal") return { error: "Antes de cambiarla, entra en la administración con el código del móvil." };
  if (error?.code === "reauthentication_needed") return { error: "Por seguridad, sal, vuelve a entrar y cámbiala justo después." };
  if (error) return { error: "No se ha podido cambiar la contraseña. Prueba con otra más larga o distinta." };
  await supabase.auth.signOut({ scope: "others" });
  return { ok: "Contraseña cambiada. Se ha cerrado la sesión en tus otros dispositivos." };
}

/**
 * «He olvidado mi contraseña»: manda el correo con el enlace para poner una nueva. Contesta siempre lo mismo, exista
 * o no la cuenta, para no revelar qué emails están dados de alta.
 */
export async function pedirRecuperacion(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const email = texto(datos, "email").toLowerCase().slice(0, 160);
  if (!ES_EMAIL.test(email)) return { error: "Escribe el email con el que entras." };
  // Después de contestar: «ya te lo hemos mandado», un fallo al mandarlo o lo que tarda solo pasan con una cuenta que
  // existe, y así se podía averiguar quién está dado de alta.
  const vuelta = `${await direccionDelSitio()}/auth/confirmar`;
  after(() => mandarRecuperacion(email, vuelta));
  return {
    ok: "Si ese email está dado de alta, te acabamos de mandar un correo con un enlace. Mira también en «Correo no deseado». Si en cinco minutos no ha llegado, pídelo otra vez.",
  };
}

/** El botón de `/auth/abrir`: comprueba el enlace del correo (vale una vez), abre la sesión y lleva a donde toque. */
export async function abrirEnlaceDeCuenta(tokenHash: string, tipo: string, siguiente: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const tipos = ["recovery", "email_change", "email", "signup", "invite"] as const;
  const type = tipos.find((t) => t === tipo);
  const caducado = "/recuperar?caducado=1";
  if (!type || !tokenHash) redirect(caducado);
  const supabase = await crearCliente();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  // Sin conexión con la base el enlace sigue valiendo: que lo intente otra vez, no que pida otro.
  if (error && (!error.status || error.status >= 500 || error.status === 429)) return { error: "Ahora mismo no se puede. Dale otra vez en un momento." };
  if (error) redirect(caducado);
  if (type === "recovery") {
    (await cookies()).set("jauria_recuperar", "1", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 15 * 60 });
  }
  // Solo destinos dentro de la propia app (nada de «//otra-web.com»).
  redirect(/^\/(?!\/)[\w\-/]*$/.test(siguiente) ? siguiente : "/");
}

/** Pone la contraseña nueva después de abrir el enlace del correo (la sesión la abrió /auth/abrir). */
export async function ponerContrasenaNueva(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nueva = String(datos.get("nueva") ?? "");
  const repetida = String(datos.get("repetida") ?? "");
  if (nueva.length < 8) return { error: "La contraseña tiene que tener al menos 8 caracteres." };
  if (nueva !== repetida) return { error: "Las dos veces que la has escrito no coinciden." };
  // Solo quien acaba de llegar por el enlace del correo (lo marca /auth/abrir durante 15 minutos).
  const galletas = await cookies();
  if (galletas.get("jauria_recuperar")?.value !== "1") {
    return { error: "El enlace ha caducado. Pide otro correo desde «He olvidado mi contraseña» (o cámbiala desde tu Perfil)." };
  }
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "El enlace ha caducado. Pide otro correo desde «He olvidado mi contraseña»." };
  // La marca de arriba la pone el servidor, pero una galleta se puede fabricar. Lo que no se fabrica es la sesión:
  // tiene que haberse abierto con el enlace del correo (no con la contraseña) y hace poco.
  const { data: firmado } = await supabase.auth.getClaims();
  const pasos = ((firmado?.claims as { amr?: { method?: string; timestamp?: number }[] } | undefined)?.amr ?? []) as { method?: string; timestamp?: number }[];
  const hace20 = Date.now() / 1000 - 20 * 60;
  const porCorreo = pasos.some((p) => ["recovery", "otp", "magiclink"].includes(p.method ?? "") && (p.timestamp ?? 0) >= hace20);
  if (!porCorreo) {
    return { error: "El enlace ha caducado. Pide otro correo desde «He olvidado mi contraseña» (o cámbiala desde tu Perfil)." };
  }
  const floja = await contrasenaFloja(nueva, sesion.user.email);
  if (floja) return { error: floja };
  const { error } = await supabase.auth.updateUser({ password: nueva });
  // Con la verificación en dos pasos puesta, antes el código del móvil (y luego vuelve aquí).
  if (error?.code === "insufficient_aal") redirect("/entrar/codigo?siguiente=/nueva-contrasena");
  if (error) {
    return {
      error: error.code === "same_password" ? "Esa es la contraseña que ya tenías. Pon otra." : "No se ha podido cambiar. Prueba con otra más larga o distinta.",
    };
  }
  galletas.delete("jauria_recuperar");
  galletas.delete(COOKIE_CLUB);
  // Quien acaba de poner contraseña nueva no sigue frenado por los fallos de antes (si no, al volver a entrar con
  // ella le diría «Demasiados intentos» durante 15 minutos).
  const servicio = crearClienteDeServicio();
  if (servicio && sesion.user.email) await servicio.rpc("entrada_correcta", { p_email: huella(sesion.user.email.toLowerCase()) });
  // Fuera de los demás dispositivos: si alguien más la sabía, deja de entrar.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/");
}

/** Avisar de un problema o pedir ayuda a quien lleva Jauría. */
export async function avisarDeUnProblema(clubId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const mensaje = texto(datos, "texto");
  if (!mensaje) return { error: "Cuéntanos qué pasa." };
  const supabase = await crearCliente();
  const { data: nueva, error } = await supabase.from("incidencias").insert({ club_id: clubId, texto: mensaje.slice(0, 4000) }).select("id").single();
  if (error) return { error: mensajeDeError(error) };
  const [sitio, { data: club }] = await Promise.all([direccionDelSitio(), supabase.from("clubes").select("nombre, color").eq("id", clubId).maybeSingle()]);
  const nombreClub = (club?.nombre as string | undefined) ?? null;
  after(() =>
    correoParaLaAdministracion({
      sitio,
      tipo: "incidencia",
      ref: nueva.id as string,
      asunto: `Aviso de un problema${nombreClub ? ` en ${nombreClub}` : ""}`,
      titulo: "Te han mandado un aviso",
      parrafos: [`Desde **${nombreClub ?? "un club"}**:`, `«${mensaje.slice(0, 1500)}»`],
      club: nombreClub ? { nombre: nombreClub, color: club?.color as string | null } : null,
      ruta: "/admin/avisos",
    }),
  );
  revalidatePath("/c", "layout");
  return { ok: "Aviso enviado. Te contestaremos aquí mismo." };
}

/** «Estoy aquí»: quien va a la salida marca que ha llegado al punto de encuentro (la base de datos mira la distancia). */
export async function estoyAqui(slug: string, salidaId: string, lat: number, lon: number): Promise<{ error?: string }> {
  if (!ES_UUID.test(salidaId) || !Number.isFinite(lat) || !Number.isFinite(lon)) return { error: "No llega bien tu posición. Prueba otra vez." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("estoy_aqui", { p_salida: salidaId, p_lat: lat, p_lon: lon });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
  return {};
}

/** «Sí que la hicimos»: recupera una salida que se canceló sola porque nadie la abrió. Se guarda sin puntos. */
export async function recuperarSalida(slug: string, salidaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("recuperar_salida", { p_salida: salidaId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  // El botón desaparece con el aviso rojo: el «hecho» se enseña arriba de la salida.
  (await cookies()).set(`hecho-${salidaId}`, "Guardada. Ahora marca quién fue y sube las fotos.", { maxAge: 30, httpOnly: true, sameSite: "lax", path: `/c/${slug}/salidas/${salidaId}` });
  redirect(`/c/${slug}/salidas/${salidaId}`);
}

/** «Hacer oficial» una salida libre: un jefe de ruta que fue, con la lista ya pasada. Desde entonces da puntos. */
export async function hacerOficial(slug: string, salidaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("oficializar_salida", { p_salida: salidaId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Ya es oficial: da puntos a quien fue." };
}

// ---------------------------------------------------------------------------------------------
// Moderación, denuncias, bloqueos y cuentas
// ---------------------------------------------------------------------------------------------

type QueDenunciar = "mensaje" | "foto" | "perfil" | "salida" | "noticia" | "encuesta" | "peligro";

/** Denunciar algo a la junta del club (y a la administración de Jauría). */
export async function denunciar(slug: string, tipo: QueDenunciar, ref: string, denunciado: string | null, motivo = ""): Promise<{ error?: string; ok?: string }> {
  if (!ES_UUID.test(ref) || (denunciado && !ES_UUID.test(denunciado))) return { error: "No se puede reportar eso." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { error } = await supabase
    .from("denuncias")
    .insert({ club_id: clubId, tipo, ref, denunciado, motivo: motivo.trim().slice(0, 500) || null });
  if (error) return { error: mensajeDeError(error) };
  // La administración se entera también (la junta lo ve en su panel). Sin nombres: solo qué y dónde.
  const [sitio, { data: club }] = await Promise.all([direccionDelSitio(), supabase.from("clubes").select("nombre, color, tipo").eq("id", clubId).maybeSingle()]);
  const nombreClub = (club?.nombre as string | undefined) ?? "un club";
  const quienLleva = club?.tipo === "grupo" ? "quien lleva ese grupo" : "la junta de ese club";
  const que = { mensaje: "un mensaje", foto: "una foto", perfil: "un perfil", salida: "una salida", noticia: "una noticia", encuesta: "una encuesta", peligro: "un aviso de peligro" }[tipo];
  after(() =>
    correoParaLaAdministracion({
      sitio,
      tipo: "denuncia",
      ref: `${tipo}:${ref}`,
      asunto: `Reporte de ${que} en ${nombreClub}`,
      titulo: `Han reportado ${que}`,
      parrafos: [
        `En **${nombreClub}** alguien ha reportado ${que}. Lo ve también ${quienLleva}, en su panel.`,
        ...(motivo.trim() ? [`Motivo: «${motivo.trim().slice(0, 500)}»`] : []),
      ],
      club: club ? { nombre: nombreClub, color: club.color as string | null } : null,
      ruta: "/admin/avisos",
    }),
  );
  return { ok: club?.tipo === "grupo" ? "Reportado. Lo revisará quien lleva el grupo." : "Reportado. Lo revisará la junta del club." };
}

/** Atender una denuncia (la junta): resuelta o descartada. */
export async function atenderDenuncia(slug: string, id: string, estado: "resuelta" | "descartada", _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el reporte." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("denuncias").update({ estado }).eq("id", id).select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No puedes atender ese reporte." };
  revalidatePath(`/c/${slug}/junta`);
  revalidatePath("/admin", "layout");
  return { ok: estado === "resuelta" ? "Hecho: reporte resuelto." : "Reporte descartado." };
}

/** Bloquear (o desbloquear) a alguien: dejas de ver sus mensajes y sus fotos. Solo lo sabes tú. */
export async function bloquear(slug: string, usuarioId: string, si: boolean, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuarioId)) return { error: "No se encuentra a esa persona." };
  const supabase = await crearCliente();
  const { error } = si
    ? await supabase.from("bloqueos").upsert({ bloqueado_id: usuarioId }, { onConflict: "usuario_id,bloqueado_id", ignoreDuplicates: true })
    : await supabase.from("bloqueos").delete().eq("bloqueado_id", usuarioId);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: si ? "Bloqueado: ya no verás sus mensajes ni sus fotos." : "Desbloqueado." };
}

/** Retirar la foto, la de la moto o los textos de un perfil (la junta, o la administración). Las fotos se borran. */
export async function moderarPerfil(slug: string, usuarioId: string, que: "foto" | "moto" | "textos", _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuarioId)) return { error: "No se encuentra a esa persona." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("moderar_perfil", {
    p_usuario: usuarioId,
    p_foto: que === "foto",
    p_moto: que === "moto",
    p_textos: que === "textos",
  });
  if (error) return { error: mensajeDeError(error) };
  // Las fotos son de la carpeta de esa persona: solo se pueden borrar con la clave de servicio.
  const fila = ((data ?? []) as { foto: string | null; moto_foto: string | null }[])[0];
  const rutas = [fila?.foto, fila?.moto_foto].filter((r): r is string => Boolean(r) && r!.startsWith(`u/${usuarioId}/`));
  const servicio = crearClienteDeServicio();
  if (servicio) await borrarFotos(servicio, rutas);
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: que === "textos" ? "Textos retirados." : "Foto retirada." };
}

/** Retirar la foto de una moto concreta de alguien (sus otras motos; la junta, o la administración). La foto se borra. */
export async function moderarFotoDeMoto(slug: string, usuarioId: string, motoId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuarioId) || !ES_UUID.test(motoId)) return { error: "No se encuentra esa moto." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("moderar_foto_moto", { p_moto: motoId });
  if (error) return { error: mensajeDeError(error) };
  // La foto es de la carpeta de esa persona: solo se puede borrar con la clave de servicio.
  const ruta = typeof data === "string" && data.startsWith(`u/${usuarioId}/`) ? data : null;
  const servicio = crearClienteDeServicio();
  if (servicio && ruta) await borrarFotos(servicio, [ruta]);
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Foto retirada." };
}

/** Irse del club uno mismo. */
export async function salirDelClub(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar que te vas." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { error } = await supabase.rpc("salir_del_club", { p_club: clubId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  redirect(`/hasta-pronto?club=${encodeURIComponent(slug)}`);
}

/**
 * Borrar mi cuenta (derecho de supresión): comprueba la contraseña, borra mis fotos del almacén (perfil y galerías) y la
 * cuenta, con todo lo que cuelga de ella. El último presidente de un club tiene que pasar antes la presidencia.
 */
export async function borrarMiCuenta(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar que quieres borrar tu cuenta." };
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  const yo = sesion.user;
  if (!yo?.email) return { error: "Vuelve a entrar para continuar." };
  // Si la base no contesta (o falta escribir el código del móvil), no se sigue: borrar no tiene vuelta atrás.
  const [{ data: conContrasena, error: sinMirar }, { data: mios, error: sinClubes }] = await Promise.all([supabase.rpc("tengo_contrasena"), supabase.rpc("mis_clubes")]);
  const alMirar = sinMirar ?? sinClubes;
  if (alMirar?.hint === "JAU157") redirect("/entrar/codigo?siguiente=/mi-cuenta");
  if (alMirar) return { error: "No se ha podido comprobar tu cuenta. Prueba otra vez en un momento." };
  if (conContrasena === false) {
    // Quien entró solo con Google no tiene contraseña que escribir: basta con haber entrado hace poco.
    if (!(await entroHacePoco(supabase))) return { error: VUELVE_A_ENTRAR_CON_GOOGLE };
  } else {
    const comprobada = await contrasenaCorrecta(yo.email, String(datos.get("contrasena") ?? ""));
    if (comprobada === "frenado") return { error: DEMASIADOS_INTENTOS };
    if (!comprobada) return { error: "La contraseña no es correcta." };
  }

  // ¿Es el único presidente de algún club?
  for (const c of (mios ?? []) as MiClub[]) {
    if (c.rol !== "presidente") continue;
    const { count } = await supabase.from("miembros").select("usuario_id", { count: "exact", head: true }).eq("club_id", c.club_id).eq("rol", "presidente").eq("activo", true);
    if ((count ?? 0) <= 1) return { error: `Eres la única persona que lleva ${c.nombre}: antes nombra a otra para que lo lleve.` };
  }

  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Ahora mismo no se puede borrar la cuenta. Avisa a la administración." };
  // Los ficheros se apuntan antes (con la cuenta se van sus filas) y se quitan después: si no se puede borrar, no pierde nada.
  const rutas = await rutasDe(servicio, { usuario: yo.id });
  const papeles = await rutasDePapeles(servicio, { usuario: yo.id });
  const { error } = await servicio.auth.admin.deleteUser(yo.id);
  if (error) return { error: "No se ha podido borrar la cuenta. Avisa a la administración." };
  await borrarFicherosDeCuenta(servicio, rutas);
  await quitarPapeles(papeles);
  after(() => olvidarEnBrevo(yo.email));
  await supabase.auth.signOut();
  // Una despedida que diga que se ha borrado, en vez de caer sin más en la portada.
  redirect("/hasta-pronto?cuenta=borrada");
}

/** Borrar una salida que aún no ha empezado (quien la lleva). Se borran también su cartel y sus fotos. */
export async function borrarSalida(slug: string, salidaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar que quieres borrarla." };
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  // Con gente que cuenta con ella, borrarla sin más los deja plantados: primero cancelarla, que les avisa.
  const yo = await miId(supabase);
  const [{ data: s }, { count: van }, { count: inscritos }, { count: sinCuenta }] = await Promise.all([
    supabase.from("salidas").select("estado, fecha").eq("id", salidaId).maybeSingle(),
    supabase.from("asistencias").select("usuario_id", { count: "exact", head: true }).eq("salida_id", salidaId).neq("usuario_id", yo ?? ""),
    supabase.from("inscripciones").select("id", { count: "exact", head: true }).eq("salida_id", salidaId),
    // Sin cuenta no les llega ningún aviso, pero al volver a abrir el enlace ven que se ha cancelado.
    supabase.from("van_sin_cuenta").select("id", { count: "exact", head: true }).eq("salida_id", salidaId),
  ]);
  if (s?.estado === "programada" && new Date(s.fecha as string) > new Date() && (van ?? 0) + (inscritos ?? 0) + (sinCuenta ?? 0) > 0) {
    return { error: "Hay gente apuntada: cancélala primero (aquí arriba) para que les llegue el aviso. Luego ya puedes borrarla." };
  }
  // Las voces del chat de la salida se van con ella: se apuntan antes (con la llave del servidor, porque quien borra no
  // tiene por qué ver el chat) y se quitan solo si se ha borrado.
  const servicio = crearClienteDeServicio();
  const [{ data: fotos }, { data: voces }] = await Promise.all([
    supabase.from("salida_fotos").select("ruta").eq("salida_id", salidaId),
    servicio ? servicio.from("chat_mensajes").select("audio_ruta").eq("salida_id", salidaId).not("audio_ruta", "is", null) : Promise.resolve({ data: [] }),
  ]);
  const { data, error } = await supabase.from("salidas").delete().eq("id", salidaId).select("cartel_ruta");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No puedes borrar esta salida." };
  await borrarFotos(supabase, [data[0]!.cartel_ruta as string | null, ...((fotos ?? []).map((f) => f.ruta as string))]);
  await quitarFicheros((voces ?? []).map((v) => v.audio_ruta as string));
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/salidas`);
}

/** Desde una denuncia: borrar el mensaje denunciado y darla por resuelta. */
export async function borrarMensajeDenunciado(slug: string, mensajeId: string, denunciaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(mensajeId) || !ES_UUID.test(denunciaId)) return { error: "No se encuentra." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("chat_mensajes").delete().eq("id", mensajeId).select("id, audio_ruta");
  if (error) return { error: mensajeDeError(error) };
  await quitarFicheros((data ?? []).map((m) => m.audio_ruta as string | null).filter((r): r is string => Boolean(r)));
  const { error: sinCerrar } = await supabase.from("denuncias").update({ estado: "resuelta" }).eq("id", denunciaId);
  if (sinCerrar) return { error: "Está borrado, pero el reporte sigue abierto: ciérralo tú." };
  revalidatePath(`/c/${slug}`, "layout");
  revalidatePath("/admin", "layout");
  return { ok: data?.length ? "Mensaje borrado y reporte resuelto." : "El mensaje ya no estaba. Reporte resuelto." };
}

/** Desde una denuncia: borrar la foto de galería denunciada (y su fichero) y darla por resuelta. */
export async function borrarFotoDenunciada(slug: string, fotoId: string, denunciaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(fotoId) || !ES_UUID.test(denunciaId)) return { error: "No se encuentra." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("salida_fotos").delete().eq("id", fotoId).select("ruta");
  if (error) return { error: mensajeDeError(error) };
  if (data?.[0]) await borrarFotos(supabase, [data[0].ruta as string]);
  const { error: sinCerrar } = await supabase.from("denuncias").update({ estado: "resuelta" }).eq("id", denunciaId);
  if (sinCerrar) return { error: "Está borrado, pero el reporte sigue abierto: ciérralo tú." };
  revalidatePath(`/c/${slug}`, "layout");
  revalidatePath("/admin", "layout");
  return { ok: data?.length ? "Foto borrada y reporte resuelto." : "La foto ya no estaba. Reporte resuelto." };
}

/** «Quiero ser socio»: el simpatizante lo pide con un toque. Le llega a la junta como una solicitud (con su cuenta). */
export async function pedirSerSocio(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  const yo = sesion.user;
  if (!yo?.email) return { error: "Vuelve a entrar para continuar." };
  const { clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data: perfil } = await supabase.from("perfiles").select("nombre, mote").eq("id", yo.id).maybeSingle();
  const nombre = ((perfil?.nombre as string | null) || (perfil?.mote as string | null) || yo.email.split("@")[0]!).slice(0, 120);
  const mensaje = texto(datos, "mensaje").slice(0, 1000);
  const { error } = await supabase.from("solicitudes").insert({
    club_id: clubId,
    usuario_id: yo.id,
    nombre,
    email: yo.email,
    // Solo lo que escribe: «Ya es simpatizante y quiere ser socio» lo pone el panel de la junta, con su papel y su género.
    mensaje: mensaje || null,
  });
  if (error) return { error: mensajeDeError(error) };
  const sitio = await direccionDelSitio();
  after(() => correoDeSolicitud({ sitio, clubId, email: yo.email! }));
  revalidatePath(`/c/${slug}/inicio`);
  return { ok: "Hecho: se lo hemos pasado a la junta. Te dirán algo pronto." };
}

/** «Ya estoy en casa»: deja de compartir la ubicación y los demás lo ven. Cuando vuelven todos, la ruta termina. */
export async function yaEnCasa(slug: string, salidaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("ya_en_casa", { p_salida: salidaId });
  if (error) return { error: mensajeDeError(error) };
  await supabase.rpc("quitar_pase_de_ubicacion", { p_salida: salidaId });
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
  return { ok: "¡Bien! Ya saben que estás en casa." };
}

/** Da por vista una guía paso a paso (al acabarla o saltarla). La bienvenida da por vistas también las de novedades. */
export async function marcarGuiaVista(id: string): Promise<void> {
  const { GUIAS, guiasQueSeDanPorVistas } = await import("@/lib/guias");
  if (!GUIAS.some((g) => g.id === id)) return;
  const supabase = await crearCliente();
  await supabase.from("guias_vistas").upsert(guiasQueSeDanPorVistas(id).map((guia) => ({ guia })), { onConflict: "usuario_id,guia", ignoreDuplicates: true });
}

/**
 * «Ya hemos pagado» en «Plan del club»: queda anotado (con cómo se pagó) y le llega un correo a la administración para
 * que lo mire en la cuenta y lo apunte. No da nada por pagado: eso solo lo hace la administración al apuntar el pago.
 */
export async function avisarDePago(clubId: string, slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(clubId)) return { error: "No se encuentra el club." };
  const metodo = texto(datos, "metodo");
  const supabase = await crearCliente();
  const { data: nombre, error } = await supabase.rpc("avisar_de_pago", { p_club: clubId, p_metodo: metodo });
  if (error) return { error: mensajeDeError(error) };
  const sitio = await direccionDelSitio();
  const nota = textoONada(datos, "nota");
  after(() =>
    correoParaLaAdministracion({
      sitio,
      tipo: "pago",
      ref: `${clubId}:${new Date().toISOString().slice(0, 13)}`,
      asunto: `${nombre as string} dice que ya ha pagado`,
      titulo: `${nombre as string} dice que ya ha pagado`,
      parrafos: ["Míralo en la cuenta y, si ha llegado, apúntalo en su ficha: así se alarga su plan y le dejan de llegar recordatorios."],
      ficha: [
        { icono: "💶", titulo: "Cómo", valor: METODOS_DE_PAGO[metodo as MetodoDePago] ?? metodo },
        ...(nota ? [{ icono: "📝", titulo: "Nota", valor: nota.slice(0, 300) }] : []),
      ],
      ruta: `/admin/clubes/${clubId}`,
    }),
  );
  revalidatePath(`/c/${slug}/junta/plan`);
  return { ok: "Gracias. En cuanto lo veamos en la cuenta lo apuntamos y aquí saldrá «Pagado hasta…»." };
}
