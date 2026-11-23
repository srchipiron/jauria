"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { mensajeDeError } from "@/lib/errores";
import { fechaLocalAIso } from "@/lib/formato";
import { leerRuta, type Punto } from "@/lib/gpx";
import type { EstadoAccion, MiClub } from "@/lib/tipos";

// La interfaz solo avisa rápido de lo evidente; quien manda es la base de datos (RLS y disparadores).

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();
const textoONada = (datos: FormData, campo: string) => texto(datos, campo) || null;

async function idDelClub(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  return { supabase, clubId: (data?.id as string | undefined) ?? null };
}

export async function entrar(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const email = texto(datos, "email");
  const contrasena = String(datos.get("contrasena") ?? "");
  if (!email || !contrasena) return { error: "Escribe tu email y tu contraseña." };

  const supabase = await crearCliente();
  const { error } = await supabase.auth.signInWithPassword({ email, password: contrasena });
  if (error) return { error: "Email o contraseña incorrectos." };

  const { data } = await supabase.rpc("mis_clubes");
  const clubes = (data ?? []) as MiClub[];
  const pedido = texto(datos, "club");
  const destino = clubes.find((c) => c.slug === pedido) ?? clubes[0];
  if (!destino) {
    await supabase.auth.signOut();
    return { error: "Tu cuenta todavía no pertenece a ningún club. Habla con la junta del tuyo." };
  }
  redirect(`/c/${destino.slug}/inicio`);
}

export async function salir() {
  const supabase = await crearCliente();
  await supabase.auth.signOut();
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
  const { error } = await supabase.from("asistencias").delete().eq("salida_id", salidaId).eq("usuario_id", sesion.user.id);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Hecho: ya no estás en la lista." };
}

export async function publicarNoticia(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const titulo = texto(datos, "titulo");
  const cuerpo = texto(datos, "cuerpo");
  const visibilidad = texto(datos, "visibilidad") === "publica" ? "publica" : "socios";
  if (!titulo || !cuerpo) return { error: "Pon un título y el texto de la noticia." };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { error } = await supabase.from("noticias").insert({ club_id: clubId, titulo, cuerpo, visibilidad });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: visibilidad === "publica" ? "Noticia publicada. Ya sale en la web del club." : "Noticia publicada para los socios." };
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
  if (plazas !== null && (!Number.isInteger(plazas) || plazas < 1)) return { error: "Las plazas tienen que ser un número (o déjalo vacío si no hay límite)." };
  const campos = { titulo, punto_encuentro: punto, fecha, plazas, descripcion: textoONada(datos, "descripcion"), abierta: datos.get("abierta") === "on" };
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
  return {
    campos: {
      ...campos,
      encuentro_lat: lat && lon ? Number(lat) : null,
      encuentro_lon: lat && lon ? Number(lon) : null,
      ruta,
      ruta_nombre: ruta ? textoONada(datos, "ruta_nombre") : null,
      ruta_enlace: enlace || null,
    },
  };
}

export async function crearSalida(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const leido = leerSalida(datos);
  if ("error" in leido) return { error: leido.error };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data, error } = await supabase.from("salidas").insert({ club_id: clubId, ...leido.campos }).select("id").single();
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  // A la pantalla de editar, por si quiere marcar el punto en el mapa o subir la ruta.
  redirect(`/c/${slug}/salidas/${data.id as string}/editar?nueva=1`);
}

export async function guardarSalida(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const leido = leerSalida(datos);
  if ("error" in leido) return { error: leido.error };

  const supabase = await crearCliente();
  const { data, error } = await supabase.from("salidas").update(leido.campos).eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para cambiar esta salida." };
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/salidas/${id}`);
}

/** Cancelar una salida (o volver a ponerla en pie). Los apuntados se conservan. */
export async function cambiarEstadoDeSalida(slug: string, id: string, estado: "programada" | "cancelada", _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("salidas").update({ estado }).eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para cambiar esta salida." };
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

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };

  const { error: alGuardar } = await supabase
    .from("perfiles")
    .update({ nombre, moto: textoONada(datos, "moto"), localidad: textoONada(datos, "localidad"), sobre_mi: textoONada(datos, "sobre_mi") })
    .eq("id", sesion.user.id);
  if (alGuardar) return { error: mensajeDeError(alGuardar) };

  const { error: alGuardarReservado } = await supabase.from("perfiles_reservados").upsert({
    usuario_id: sesion.user.id,
    telefono: textoONada(datos, "telefono"),
    telefono_visible: datos.get("telefono_visible") === "on",
    emergencia_nombre: textoONada(datos, "emergencia_nombre"),
    emergencia_telefono: textoONada(datos, "emergencia_telefono"),
  });
  if (alGuardarReservado) return { error: mensajeDeError(alGuardarReservado) };

  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Perfil guardado." };
}

const ROLES = ["presidente", "junta", "jefe_ruta", "socio", "aspirante", "simpatizante"];

export async function cambiarRol(slug: string, usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const rol = texto(datos, "rol");
  if (!ROLES.includes(rol)) return { error: "Elige un rol." };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data, error } = await supabase
    .from("miembros")
    .update({ rol, cargo: textoONada(datos, "cargo") })
    .eq("club_id", clubId)
    .eq("usuario_id", usuarioId)
    .select("usuario_id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para cambiar el rol de este socio." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Rol cambiado." };
}

/** Baja del club: deja de ver lo interno. Su cuenta sigue existiendo; para volver, se le invita de nuevo. */
export async function darDeBaja(slug: string, usuarioId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data, error } = await supabase
    .from("miembros")
    .update({ activo: false })
    .eq("club_id", clubId)
    .eq("usuario_id", usuarioId)
    .select("usuario_id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para dar de baja a este socio." };
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/socios`);
}

// ---------------------------------------------------------------------------------------------
// Alta de socios por invitación
// ---------------------------------------------------------------------------------------------

const ROLES_INVITABLES = ["socio", "aspirante", "simpatizante", "jefe_ruta", "junta"];
const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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
  const { data, error } = await supabase
    .from("invitaciones")
    .insert({ club_id: clubId, nombre, email, rol, cargo: textoONada(datos, "cargo"), solicitud_id: ES_UUID.test(solicitud) ? solicitud : null })
    .select("id")
    .single();
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/junta/invitacion/${data.id as string}`);
}

export async function anularInvitacion(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.from("invitaciones").update({ estado: "anulada" }).eq("id", id);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Invitación anulada: ese enlace ya no sirve." };
}

export async function descartarSolicitud(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.from("solicitudes").update({ estado: "rechazada" }).eq("id", id);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Solicitud descartada." };
}

/** Quien ya tiene cuenta en Jauría (por otro club) acepta la invitación con ella. */
export async function unirmeConMiCuenta(token: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data: slug, error } = await supabase.rpc("invitacion_aceptar", { p_token: token });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug as string}`, "layout");
  redirect(`/c/${slug as string}/inicio`);
}

/** La persona invitada se crea su cuenta y entra en el club. */
export async function registrarmeConInvitacion(token: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  const email = texto(datos, "email").toLowerCase();
  const contrasena = String(datos.get("contrasena") ?? "");
  if (!nombre) return { error: "Dinos cómo te llamas." };
  if (!ES_EMAIL.test(email)) return { error: "Escribe un email válido: será tu usuario para entrar." };
  if (contrasena.length < 8) return { error: "La contraseña tiene que tener al menos 8 caracteres." };

  const supabase = await crearCliente();
  const { data: filas } = await supabase.rpc("invitacion_ver", { p_token: token });
  const invitacion = (filas as { valida: boolean }[] | null)?.[0];
  if (!invitacion?.valida) return { error: "La invitación ya no es válida: está usada, anulada o caducada. Pide otra a la junta." };

  // El registro libre está apagado: la cuenta la crea el servidor, y solo con una invitación válida delante.
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio todavía no está preparado para dar de alta socios. Avisa a quien te invitó." };
  const { error: alCrear } = await servicio.auth.admin.createUser({
    email,
    password: contrasena,
    email_confirm: true,
    user_metadata: { nombre, moto: textoONada(datos, "moto") },
  });
  if (alCrear) {
    const yaExiste = alCrear.code === "email_exists" || alCrear.status === 422;
    return {
      error: yaExiste
        ? "Ya hay una cuenta con ese email. Entra con ella y vuelve a abrir este enlace."
        : "No se ha podido crear la cuenta. Inténtalo de nuevo.",
    };
  }

  const { error: alEntrar } = await supabase.auth.signInWithPassword({ email, password: contrasena });
  if (alEntrar) return { error: "La cuenta está creada, pero no hemos podido entrar. Prueba desde «Entrar» y vuelve a abrir este enlace." };
  const { data: slug, error: alAceptar } = await supabase.rpc("invitacion_aceptar", { p_token: token });
  if (alAceptar) return { error: mensajeDeError(alAceptar) };
  revalidatePath(`/c/${slug as string}`, "layout");
  redirect(`/c/${slug as string}/inicio`);
}

export async function pedirUnirse(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  const email = texto(datos, "email");
  if (!nombre || !email) return { error: "Dinos tu nombre y un email para contestarte." };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { error } = await supabase.from("solicitudes").insert({
    club_id: clubId,
    nombre,
    email,
    telefono: textoONada(datos, "telefono"),
    moto: textoONada(datos, "moto"),
    mensaje: textoONada(datos, "mensaje"),
  });
  if (error) return { error: mensajeDeError(error) };
  return { ok: "¡Recibido! La junta del club se pondrá en contacto contigo." };
}
