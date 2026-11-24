"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mensajeDeError } from "@/lib/errores";
import { CUBO } from "@/lib/fotos";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import type { EstadoAccion } from "@/lib/tipos";

// Acciones de la administración de Jauría. Quien manda es la base de datos: cada función `admin_*`
// comprueba que quien llama administra Jauría (si no, JAU090). Lo que la base de datos no puede hacer
// (ficheros del almacén y contraseñas) se hace aquí con la clave de servicio, y solo después de comprobarlo.

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();
const ES_DIRECCION = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ES_COLOR = /^#[0-9a-fA-F]{6}$/;
const ROLES = ["presidente", "junta", "jefe_ruta", "socio", "aspirante", "simpatizante"];

async function soyAdmin() {
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("soy_admin");
  return { supabase, ok: data === true };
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
  });
  if (error) return { error: mensajeDeError(error) };
  const fila = (data as { club_id: string; token: string }[])[0]!;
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
  if (!ROLES.includes(rol)) return { error: "Elige un rol." };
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
