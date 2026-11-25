"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mensajeDeError } from "@/lib/errores";
import { CUBO } from "@/lib/fotos";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { ES_UUID, ORDEN_ROL, type EstadoAccion } from "@/lib/tipos";

/** Enciende o apaga el modo actualización («En boxes») para toda la app. */
export async function modoActualizacionAdmin(activar: boolean, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const minutos = Number(texto(datos, "minutos"));
  const vuelve = activar && Number.isFinite(minutos) && minutos > 0 && minutos <= 24 * 60 ? new Date(Date.now() + minutos * 60_000).toISOString() : null;
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_mantenimiento", {
    p_activo: activar,
    p_mensaje: activar ? texto(datos, "mensaje").slice(0, 280) : "",
    p_vuelve_hacia: vuelve,
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/admin");
  return {
    ok: activar
      ? "Modo actualización encendido. En unos segundos todos verán «Estamos en boxes»; tú sigues entrando para comprobar."
      : "Modo actualización apagado. La app vuelve a estar abierta para todos.",
  };
}

/** Descarta una petición de «Crea tu club o grupo». */
export async function descartarPeticionAdmin(id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra la petición." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_cerrar_peticion", { p_id: id, p_estado: "descartada" });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/admin");
  return { ok: "Descartada." };
}

// Acciones de la administración de Jauría. Quien manda es la base de datos: cada función `admin_*`
// comprueba que quien llama administra Jauría (si no, JAU090). Lo que la base de datos no puede hacer
// (ficheros del almacén y contraseñas) se hace aquí con la clave de servicio, y solo después de comprobarlo.

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();
const ES_DIRECCION = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ES_COLOR = /^#[0-9a-fA-F]{6}$/;

async function soyAdmin() {
  const supabase = await crearCliente();
  const [{ data }, { data: claims }] = await Promise.all([supabase.rpc("soy_admin"), supabase.auth.getClaims()]);
  return { supabase, ok: data === true, yo: (claims?.claims?.sub as string | undefined) ?? null };
}

/** Comprueba la dirección de un club: minúsculas, números y guiones; de 2 a 40. */
function errorDeDireccion(direccion: string) {
  if (direccion.length < 2 || direccion.length > 40 || !ES_DIRECCION.test(direccion)) {
    return "La dirección solo lleva minúsculas sin tildes, números y guiones (por ejemplo, «pa-onde-vamos»), de 2 a 40 letras.";
  }
  return null;
}

export async function crearClubAdmin(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  const direccion = texto(datos, "direccion").toLowerCase();
  const color = texto(datos, "color");
  if (!nombre) return { error: "Pon el nombre del club." };
  const mal = errorDeDireccion(direccion);
  if (mal) return { error: mal };

  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("admin_crear_club", {
    p_slug: direccion,
    p_nombre: nombre,
    p_localidad: texto(datos, "localidad"),
    p_provincia: texto(datos, "provincia"),
    p_color: ES_COLOR.test(color) ? color : "#f97316",
    p_presidente: texto(datos, "presidente"),
    p_tipo: texto(datos, "tipo") === "grupo" ? "grupo" : "club",
  });
  if (error) return { error: mensajeDeError(error) };
  const fila = (data as { club_id: string; token: string }[])[0]!;
  // Si venía de una petición de «Crea tu club o grupo», queda atendida.
  const peticion = texto(datos, "peticion");
  if (ES_UUID.test(peticion)) await supabase.rpc("admin_cerrar_peticion", { p_id: peticion, p_estado: "hecha" });
  revalidatePath("/", "layout");
  redirect(`/admin/clubes/${fila.club_id}?invitacion=${fila.token}`);
}

export async function guardarClubAdmin(id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  const direccion = texto(datos, "direccion").toLowerCase();
  const limite = Number(texto(datos, "limite"));
  if (!nombre) return { error: "El nombre no puede quedar vacío." };
  const mal = errorDeDireccion(direccion);
  if (mal) return { error: mal };
  if (!Number.isInteger(limite) || limite < 0 || limite > 5000) return { error: "El tope de imágenes va de 0 a 5000." };

  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_cambiar_club", {
    p_club: id,
    p_slug: direccion,
    p_nombre: nombre,
    p_activo: datos.get("activo") === "on",
    p_limite: limite,
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: "Guardado." };
}

export async function invitarPresidenteAdmin(id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("admin_invitar_presidente", { p_club: id, p_nombre: texto(datos, "nombre") });
  if (error) return { error: mensajeDeError(error) };
  redirect(`/admin/clubes/${id}?invitacion=${data as string}`);
}

export async function cambiarMiembroAdmin(clubId: string, usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const rol = texto(datos, "rol");
  if (!(ORDEN_ROL as string[]).includes(rol)) return { error: "Elige un rol." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_cambiar_miembro", {
    p_club: clubId,
    p_usuario: usuarioId,
    p_rol: rol,
    p_activo: datos.get("activo") === "on",
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: "Guardado." };
}

/** Borra el club entero y, después, sus imágenes del almacén. */
export async function borrarClubAdmin(id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_borrar_club", { p_club: id, p_confirmacion: texto(datos, "confirmacion") });
  if (error) return { error: mensajeDeError(error) };

  // Las imágenes del club (carpeta con su id). Si algo falla, como mucho quedan ficheros sueltos.
  const servicio = crearClienteDeServicio();
  if (servicio) {
    for (let vuelta = 0; vuelta < 20; vuelta++) {
      const { data: ficheros } = await servicio.storage.from(CUBO).list(id, { limit: 1000 });
      if (!ficheros?.length) break;
      await servicio.storage.from(CUBO).remove(ficheros.map((f) => `${id}/${f.name}`));
    }
  }
  revalidatePath("/", "layout");
  redirect("/admin?borrado=1");
}

/**
 * Pone una contraseña temporal a un usuario (para quien la ha olvidado, mientras no hay correo).
 * Se enseña una sola vez: hay que pasársela y que la cambie en «Perfil».
 */
export async function contrasenaTemporalAdmin(usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar." };
  const { supabase, ok } = await soyAdmin();
  if (!ok) return { error: "Solo la administración de Jauría puede hacer esto." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio no tiene la clave de servicio configurada." };

  // Sin letras que se confunden (l, 1, O, 0), para dictarla o copiarla sin errores.
  const letras = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const contrasena = Array.from(randomBytes(12), (b) => letras[b % letras.length]).join("");
  const { error } = await servicio.auth.admin.updateUserById(usuarioId, { password: contrasena });
  if (error) return { error: "No se ha podido cambiar la contraseña." };
  await supabase.rpc("admin_anotar", { p_accion: "Contraseña temporal", p_detalle: { usuario: usuarioId } });
  return { ok: `Contraseña temporal: ${contrasena} — pásasela y que la cambie en «Perfil». No se vuelve a enseñar.` };
}

/** Retira la foto, la de la moto o los textos del perfil de cualquiera (la base de datos lo anota). */
export async function retirarPerfilAdmin(usuarioId: string, que: "foto" | "moto" | "textos", _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuarioId)) return { error: "No se encuentra a esa persona." };
  const { supabase, ok } = await soyAdmin();
  if (!ok) return { error: "Solo la administración de Jauría puede hacer esto." };
  const { data, error } = await supabase.rpc("moderar_perfil", { p_usuario: usuarioId, p_foto: que === "foto", p_moto: que === "moto", p_textos: que === "textos" });
  if (error) return { error: mensajeDeError(error) };
  const fila = ((data ?? []) as { foto: string | null; moto_foto: string | null }[])[0];
  const rutas = [fila?.foto, fila?.moto_foto].filter((r): r is string => Boolean(r) && r!.startsWith(`u/${usuarioId}/`));
  if (rutas.length) await crearClienteDeServicio()?.storage.from(CUBO).remove(rutas);
  revalidatePath("/", "layout");
  return { ok: que === "textos" ? "Textos retirados." : "Foto retirada." };
}

/** Suspende (no puede entrar) o vuelve a dejar entrar a una cuenta. No borra nada. */
export async function suspenderUsuarioAdmin(usuarioId: string, suspender: boolean, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (suspender && datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar." };
  if (!ES_UUID.test(usuarioId)) return { error: "No se encuentra a esa persona." };
  const { supabase, ok, yo } = await soyAdmin();
  if (!ok) return { error: "Solo la administración de Jauría puede hacer esto." };
  if (usuarioId === yo) return { error: "No puedes suspender tu propia cuenta." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio no tiene la clave de servicio configurada." };
  // 100 años: en la práctica, hasta que se levante.
  const { error } = await servicio.auth.admin.updateUserById(usuarioId, { ban_duration: suspender ? "876000h" : "none" });
  if (error) return { error: "No se ha podido cambiar." };
  await supabase.rpc("admin_anotar", { p_accion: suspender ? "Cuenta suspendida" : "Suspensión levantada", p_detalle: { usuario: usuarioId } });
  revalidatePath("/admin/usuarios");
  return { ok: suspender ? "Cuenta suspendida: ya no puede entrar (la sesión que tenga abierta caduca en menos de una hora)." : "Ya puede volver a entrar." };
}

/** Borra una cuenta entera, con sus fotos. Hay que escribir su email para confirmar. */
export async function borrarUsuarioAdmin(usuarioId: string, email: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (texto(datos, "confirmar").toLowerCase() !== email.toLowerCase()) return { error: "Escribe su email exacto para confirmar." };
  if (!ES_UUID.test(usuarioId)) return { error: "No se encuentra a esa persona." };
  const { supabase, ok, yo } = await soyAdmin();
  if (!ok) return { error: "Solo la administración de Jauría puede hacer esto." };
  if (usuarioId === yo) return { error: "Tu propia cuenta no se borra desde aquí." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio no tiene la clave de servicio configurada." };
  const { data: fotos } = await servicio.from("salida_fotos").select("ruta").eq("autor_id", usuarioId);
  const { data: propias } = await servicio.storage.from(CUBO).list(`u/${usuarioId}`, { limit: 100 });
  const rutas = [...(fotos ?? []).map((f) => f.ruta as string), ...(propias ?? []).map((f) => `u/${usuarioId}/${f.name}`)];
  const { error } = await servicio.auth.admin.deleteUser(usuarioId);
  if (error) return { error: "No se ha podido borrar. Si es el único presidente de un club, nombra antes a otro desde la ficha del club." };
  if (rutas.length) await servicio.storage.from(CUBO).remove(rutas);
  await supabase.rpc("admin_anotar", { p_accion: "Cuenta borrada", p_detalle: { usuario: usuarioId, email } });
  revalidatePath("/admin", "layout");
  return { ok: "Cuenta borrada, con sus fotos." };
}

export async function responderAvisoAdmin(id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_responder_incidencia", {
    p_id: id,
    p_respuesta: texto(datos, "respuesta"),
    p_resuelta: datos.get("resuelta") === "on",
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/admin", "layout");
  return { ok: "Guardado. Quien avisó ya ve tu respuesta." };
}

/** Rangos y puntos de La Manada para todos los clubes. Lo comprueba y lo anota la base de datos. */
export async function guardarManadaAdmin(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const rangos = Array.from({ length: 7 }, (_, i) => ({
    nombre: texto(datos, `rango_nombre_${i + 1}`),
    desde: Number(texto(datos, `rango_desde_${i + 1}`).replace(/[.\s]/g, "")),
    lema: texto(datos, `rango_lema_${i + 1}`),
    color: texto(datos, `rango_color_${i + 1}`),
  }));
  const claves = ["salida", "km_tope", "organizar", "por_asistente", "tope_asistentes", "foto", "fotos_por_salida", "moto_del_dia", "reto", "puntual", "traer", "estrella"];
  const puntos = Object.fromEntries(claves.map((k) => [k, Number(texto(datos, `puntos_${k}`).replace(/[.\s]/g, ""))]));
  if (rangos.some((r) => !Number.isFinite(r.desde)) || Object.values(puntos).some((n) => !Number.isFinite(n))) {
    return { error: "Los puntos tienen que ser números enteros." };
  }
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_guardar_ajustes_manada", { p_rangos: rangos, p_puntos: puntos });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: "Guardado. Los rangos y los puntos ya valen así en todos los clubes." };
}
