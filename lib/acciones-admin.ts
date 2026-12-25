"use server";

import { COOKIE_CLUB } from "@/lib/club-de-arranque";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { olvidarEnBrevo } from "@/lib/correo/bajas-en-brevo";
import { correoDeClubRevisado, correoDeInvitacion, correoDeRespuesta } from "@/lib/correo/avisos";
import { direccionDelSitio, GALLETA_ARREGLAR } from "@/lib/sesion";
import { mensajeDeError } from "@/lib/errores";
import { borrarFicherosDeCuenta, borrarFotos, copiarFotosAntiguas, guardarImagenComoSistema, quitarFicheros, quitarPapeles, rutasDe, rutasDePapeles } from "@/lib/fotos-servidor";
import { almacenListo } from "@/lib/almacen";
import { contrasenaDePrueba, emailDePrueba, FOTOS_DE_PRUEBA, fotoDibujada, personaInventada, type FotosDePrueba } from "@/lib/laboratorio";
import { titularCompleto } from "@/lib/legal";
import { entorno, laboratorioPermitido } from "@/lib/novedades";
import { METODOS_DE_PAGO, ORDEN_PLANES } from "@/lib/planes";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { ES_UUID, ORDEN_ROL, type EstadoAccion, type Rol, type TipoMoto } from "@/lib/tipos";

/** Enciende o apaga el modo actualización («Al ralentí») para toda la app. */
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
      ? "Modo actualización encendido. En unos segundos todos verán «Al ralentí»; tú sigues entrando para comprobar."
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
  // En el sitio real no entra ningún club hasta que el aviso legal y la privacidad digan quién presta el servicio.
  if (entorno() === "real" && !titularCompleto()) {
    return { error: "Antes de dar de alta clubes en el sitio real hay que completar los datos del titular (aviso legal y privacidad)." };
  }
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
  if (ES_UUID.test(peticion)) {
    await supabase.rpc("admin_cerrar_peticion", { p_id: peticion, p_estado: "hecha" });
    // Y las que son la misma pedida otra vez (otro correo, misma conexión…), para que no se queden esperando (migración 170).
    await supabase.rpc("admin_cerrar_repetidas", { p_peticion: peticion, p_club: fila.club_id });
    // Y a quien lo pidió le llega por correo su invitación de presidente: así se entera sin esperar a que le escribamos.
    const { data: peticiones } = await supabase.rpc("admin_peticiones_alta");
    const email = ((peticiones ?? []) as { id: string; contacto_email: string | null }[]).find((x) => x.id === peticion)?.contacto_email;
    const servicio = crearClienteDeServicio();
    // Si la pidió con el enlace de otro club, ese club queda como su padrino (descuento cuando este pague).
    const { data: dePeticion } = servicio ? await servicio.from("peticiones_alta").select("padrino").eq("id", peticion).maybeSingle() : { data: null };
    const padrino = (dePeticion as { padrino: string | null } | null)?.padrino;
    if (padrino) await supabase.rpc("admin_poner_padrino", { p_club: fila.club_id, p_padrino_slug: padrino });
    if (email && servicio) {
      const { data: inv } = await servicio.from("invitaciones").select("id").eq("token", fila.token).maybeSingle();
      const sitio = await direccionDelSitio();
      if (inv) after(() => correoDeInvitacion({ sitio, invitacionId: inv.id as string, quienInvita: "Jauría", para: email }));
    }
  }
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

/** Plan del club: cuál tiene, si es fundador, precio pactado y hasta cuándo ha pagado (lo cobrado por Bizum). */
export async function guardarPlanAdmin(id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const plan = texto(datos, "plan");
  if (!(ORDEN_PLANES as string[]).includes(plan)) return { error: "Elige un plan." };
  const precio = texto(datos, "importe").replace(",", ".");
  const importe = precio === "" ? null : Number(precio);
  if (importe !== null && (!Number.isFinite(importe) || importe < 0 || importe > 100000)) return { error: "El precio pactado va de 0 a 100.000 €." };
  const pagado = texto(datos, "pagado_hasta");
  if (pagado && !/^\d{4}-\d{2}-\d{2}$/.test(pagado)) return { error: "La fecha de «pagado hasta» no es válida." };

  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_guardar_suscripcion", {
    p_club: id,
    p_plan: plan,
    p_fundador: datos.get("fundador") === "on",
    p_importe: importe,
    p_pagado_hasta: pagado || null,
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: "Plan guardado." };
}

/** A qué Bizum y a qué Revolut se paga Jauría (lo ve quien lleva cada club en «Plan del club»). */
export async function guardarCobroAdmin(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_guardar_cobro", { p_bizum: texto(datos, "bizum"), p_revolut: texto(datos, "revolut") });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: "Guardado. Ya sale en «Plan del club»." };
}

/** Apunta un pago que ha llegado (Bizum, Revolut…): la base de datos alarga el «pagado hasta» y quita el aviso. */
export async function apuntarPagoAdmin(id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const importe = Number(texto(datos, "importe").replace(",", "."));
  if (!Number.isFinite(importe) || importe < 0 || importe > 100000) return { error: "El importe va de 0 a 100.000 €." };
  const metodo = texto(datos, "metodo");
  if (!(metodo in METODOS_DE_PAGO)) return { error: "Elige cómo se pagó." };
  const dia = texto(datos, "pagado_el");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return { error: "Pon el día del pago." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("admin_apuntar_pago", {
    p_club: id,
    p_importe: importe,
    p_metodo: metodo,
    p_pagado_el: dia,
    p_nota: texto(datos, "nota") || null,
    p_donativo: datos.get("donativo") === "on",
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  if (datos.get("donativo") === "on") return { ok: "Donativo apuntado. El plan no cambia." };
  const hasta = new Date(`${data as string}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
  return { ok: `Pago apuntado: cubre hasta el ${hasta}.` };
}

/** Borra un pago mal apuntado: el vencimiento vuelve al del último pago que quede. */
export async function borrarPagoAdmin(pago: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(pago)) return { error: "No se encuentra el pago." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_borrar_pago", { p_pago: pago });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: "Pago borrado." };
}

export async function invitarPresidenteAdmin(id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("admin_invitar_presidente", { p_club: id, p_nombre: texto(datos, "nombre") });
  if (error) return { error: mensajeDeError(error) };
  redirect(`/admin/clubes/${id}?invitacion=${data as string}`);
}

/**
 * Vuelve a mandar por correo una invitación de presidente sin usar, al mismo email al que se mandó la primera vez
 * (el de la petición de «Crea tu club o grupo»). Por si se perdió o cayó en «Correo no deseado».
 */
export async function reenviarInvitacionAdmin(clubId: string, invitacionId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(invitacionId)) return { error: "No se encuentra la invitación." };
  const { ok } = await soyAdmin();
  if (!ok) return { error: "Solo la administración de Jauría puede hacer esto." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Ahora mismo no se puede mandar. Inténtalo más tarde." };
  const { data: inv } = await servicio.from("invitaciones").select("id, estado, rol").eq("id", invitacionId).eq("club_id", clubId).maybeSingle();
  if (!inv || inv.estado !== "pendiente" || inv.rol !== "presidente") return { error: "Esa invitación ya no está pendiente." };
  const { data: antes } = await servicio
    .from("correos_enviados")
    .select("email")
    .eq("tipo", "invitacion")
    .like("ref", `${invitacionId}%`)
    .order("creado_en", { ascending: false })
    .limit(1)
    .maybeSingle();
  const para = (antes?.email as string | undefined) ?? null;
  if (!para) return { error: "No sabemos a qué correo mandarla: pásale el enlace por WhatsApp." };
  const sitio = await direccionDelSitio();
  const resultado = await correoDeInvitacion({ sitio, invitacionId, quienInvita: "Jauría", para, reenvio: true });
  revalidatePath(`/admin/clubes/${clubId}`);
  return resultado === "enviado" ? { ok: "Mandada otra vez por correo." } : { error: "No se ha podido mandar. Pásale el enlace por WhatsApp." };
}

/** Anular una invitación de presidente que no se ha usado (se mandó a quien no era, se perdió…). */
export async function anularInvitacionAdmin(clubId: string, invitacionId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(invitacionId)) return { error: "No se encuentra la invitación." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_anular_invitacion", { p_id: invitacionId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/admin/clubes/${clubId}`);
  return { ok: "Invitación anulada: ese enlace ya no sirve." };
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
  // Las imágenes del club (carpeta con su id): la lista antes, porque al borrar el club se va su registro.
  const servicio = crearClienteDeServicio();
  const rutas = servicio && ES_UUID.test(id) ? await rutasDe(servicio, { club: id }) : [];
  const { error } = await supabase.rpc("admin_borrar_club", { p_club: id, p_confirmacion: texto(datos, "confirmacion") });
  if (error) return { error: mensajeDeError(error) };
  // Si algo falla, como mucho quedan ficheros sueltos.
  await quitarFicheros(rutas);
  revalidatePath("/", "layout");
  redirect("/admin?borrado=1");
}

/**
 * Un club creado desde «Crea tu club»: está bien (se hace público) o se rechaza por falso u ofensivo (se borra con sus fotos y se bloquean su
 * correo, para siempre, y su conexión, 7 días).
 */
export async function revisarClubAdmin(id: string, bueno: boolean, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  // Las fotos que haya subido (un logo ofensivo…): la lista antes, porque al borrar el club se va su registro.
  const servicio = !bueno ? crearClienteDeServicio() : null;
  const rutas = servicio && ES_UUID.test(id) ? await rutasDe(servicio, { club: id }) : [];
  const { error } = await supabase.rpc("admin_revisar_club", { p_club: id, p_bueno: bueno });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  if (bueno) {
    // A quien lo creó: el correo de «ya está revisado» (en su chat ya le ha salido el mensaje del equipo, con aviso al móvil).
    const sitio = await direccionDelSitio();
    after(() => correoDeClubRevisado({ sitio, clubId: id }));
    return { ok: "Revisado: ya es público. Se lo hemos dicho por su chat y por correo." };
  }
  await quitarFicheros(rutas);
  redirect("/admin?borrado=1");
}

/** Pasa al almacén nuevo (R2) las fotos que había antes en el de Supabase, por tandas. */
export async function copiarFotosAdmin(_previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { ok } = await soyAdmin();
  if (!ok) return { error: "Solo la administración de Jauría puede hacer esto." };
  if (!almacenListo()) return { error: "El almacén de fotos no está configurado en este sitio." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio no tiene la clave de servicio configurada." };
  const r = await copiarFotosAntiguas(servicio);
  const faltan = r.total - r.yaEstaban - r.copiadas;
  if (r.fallos.length) console.error("copiarFotosAdmin", r.fallos.slice(0, 10));
  const texto = `${r.yaEstaban + r.copiadas} de ${r.total} fotos ya están en el almacén nuevo (${r.copiadas} en esta tanda).`;
  if (faltan > 0) return { ok: `${texto} Faltan ${faltan}: vuelve a pulsar.${r.fallos.length ? ` ${r.fallos.length} no se han podido copiar. Motivo de la primera: ${r.fallos[0]!.split(": ").slice(1).join(": ")}` : ""}` };
  return { ok: `${texto} ¡Todas!` };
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

// ------------------------------------------------------------------------------------------------ Laboratorio

/** El laboratorio solo existe fuera del sitio real. */
async function soyAdminDeLaboratorio() {
  const admin = await soyAdmin();
  if (!laboratorioPermitido()) return { ...admin, ok: false, motivo: "El laboratorio no existe en este sitio." };
  return { ...admin, motivo: admin.ok ? null : "Solo la administración de Jauría puede hacer esto." };
}

type DatosDePrueba = { nombre?: string; mote?: string; tipo?: TipoMoto | ""; fotos: FotosDePrueba; clubId: string | null; rol: Rol; puntos: number; notas?: string };

/** Crea un usuario de prueba completo: cuenta, perfil, fotos dibujadas, club con su rol y puntos. */
async function crearUnoDePrueba(supabase: SupabaseClient, d: DatosDePrueba, contrasena: string): Promise<{ email: string } | { error: string }> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio no tiene la clave de servicio configurada." };
  const p = personaInventada({ nombre: d.nombre, mote: d.mote, tipo: d.tipo });
  const email = emailDePrueba(p.nombre);
  const { data: creado, error } = await servicio.auth.admin.createUser({
    email,
    password: contrasena,
    email_confirm: true,
    user_metadata: { nombre: p.nombre, moto: p.moto },
    app_metadata: { laboratorio: true },
  });
  if (error || !creado.user) return { error: "No se ha podido crear la cuenta de prueba." };
  const id = creado.user.id;
  const { error: marca } = await supabase.rpc("admin_lab_marcar", { p_usuario: id, p_notas: d.notas ?? null });
  if (marca) {
    await servicio.auth.admin.deleteUser(id);
    return { error: mensajeDeError(marca) };
  }

  // Fotos dibujadas en su carpeta.
  const rutas: { foto_ruta?: string; moto_foto_ruta?: string } = {};
  for (const que of ["cara", "moto"] as const) {
    if (d.fotos === "ninguna" || (d.fotos === "cara" && que === "moto") || (d.fotos === "moto" && que === "cara")) continue;
    const ruta = `u/${id}/${crypto.randomUUID()}.webp`;
    try {
      await guardarImagenComoSistema(servicio, ruta, await fotoDibujada(que, p.tipo), que);
      rutas[que === "cara" ? "foto_ruta" : "moto_foto_ruta"] = ruta;
    } catch {
      // sin foto: el usuario de prueba se crea igual
    }
  }
  await servicio.from("perfiles").update({ mote: p.mote, moto: p.moto, moto_tipo: p.tipo, localidad: p.localidad, ...rutas }).eq("id", id);

  if (d.clubId) {
    const { error: entra } = await servicio.from("miembros").insert({ club_id: d.clubId, usuario_id: id, rol: d.rol });
    if (entra) return { error: `Cuenta creada (${email}), pero no ha podido entrar en el club: ${mensajeDeError(entra)}` };
    if (d.puntos) {
      const { error: pts } = await supabase.rpc("admin_dar_puntos", { p_club: d.clubId, p_usuario: id, p_puntos: d.puntos, p_motivo: "Puntos de partida" });
      if (pts) return { error: `Cuenta creada (${email}), pero sin puntos: ${mensajeDeError(pts)}` };
    }
  }
  return { email };
}

function datosDePrueba(datos: FormData): DatosDePrueba {
  const club = texto(datos, "club");
  const rol = texto(datos, "rol") as Rol;
  const fotos = texto(datos, "fotos") as FotosDePrueba;
  const puntos = Math.trunc(Number(texto(datos, "puntos").replace(/[.\s]/g, "")) || 0);
  return {
    nombre: texto(datos, "nombre").slice(0, 120),
    mote: texto(datos, "mote").slice(0, 40),
    tipo: (texto(datos, "tipo") as TipoMoto | "") || "",
    fotos: FOTOS_DE_PRUEBA.some((f) => f.valor === fotos) ? fotos : "ambas",
    clubId: ES_UUID.test(club) ? club : null,
    rol: ORDEN_ROL.includes(rol) ? rol : "socio",
    puntos: Math.max(-100000, Math.min(100000, puntos)),
    notas: texto(datos, "notas").slice(0, 500),
  };
}

/** Un usuario de prueba, con lo que se diga en el formulario. */
export async function crearUsuarioLabAdmin(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const { supabase, ok, motivo } = await soyAdminDeLaboratorio();
  if (!ok) return { error: motivo! };
  const contrasena = contrasenaDePrueba();
  const r = await crearUnoDePrueba(supabase, datosDePrueba(datos), contrasena);
  if ("error" in r) return { error: r.error };
  revalidatePath("/admin/laboratorio");
  return { ok: `Creado: ${r.email} · contraseña ${contrasena} (no se vuelve a enseñar; para entrar no hace falta: usa «Entrar como»).` };
}

/** Varios usuarios de prueba de golpe, todo al azar (con fotos de todas las clases y roles variados). */
export async function crearVariosLabAdmin(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const { supabase, ok, motivo } = await soyAdminDeLaboratorio();
  if (!ok) return { error: motivo! };
  const base = datosDePrueba(datos);
  const cuantos = Math.max(1, Math.min(20, Math.trunc(Number(texto(datos, "cuantos")) || 5)));
  const contrasena = contrasenaDePrueba();
  const roles: Rol[] = ["socio", "socio", "socio", "jefe_ruta", "aspirante", "socio", "junta", "simpatizante"];
  const fotos: FotosDePrueba[] = ["ambas", "ambas", "moto", "cara", "ninguna"];
  const hechos: string[] = [];
  for (let i = 0; i < cuantos; i++) {
    const r = await crearUnoDePrueba(supabase, { ...base, nombre: "", mote: "", tipo: "", rol: roles[i % roles.length]!, fotos: fotos[i % fotos.length]!, puntos: Math.floor(Math.random() * 3) * Math.floor(Math.random() * 1500) }, contrasena);
    if ("error" in r) return { error: `${hechos.length} creados; el siguiente ha fallado: ${r.error}` };
    hechos.push(r.email);
  }
  revalidatePath("/admin/laboratorio");
  return { ok: `${hechos.length} usuarios creados, todos con la contraseña ${contrasena} (no se vuelve a enseñar).` };
}

/**
 * «Entrar como»: cierra la sesión de la administración y abre la del usuario de prueba, para ver la app como él.
 * Solo con usuarios del laboratorio, nunca con gente real. Para volver hay que entrar otra vez como administración.
 */
export async function entrarComoAdmin(usuarioId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuarioId)) return { error: "No se encuentra a esa persona." };
  const { supabase, ok, motivo } = await soyAdminDeLaboratorio();
  if (!ok) return { error: motivo! };
  const { data: esDeLab } = await supabase.rpc("admin_lab_es", { p_usuario: usuarioId });
  if (esDeLab !== true) return { error: "Solo se entra como usuarios del laboratorio." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio no tiene la clave de servicio configurada." };
  const { data: cuenta } = await servicio.auth.admin.getUserById(usuarioId);
  if (!cuenta.user?.email) return { error: "No se encuentra esa cuenta." };
  // Doble cerrojo: solo cuentas creadas por el laboratorio, nunca una persona real.
  if (!cuenta.user.email.endsWith("@lab.jauria.test") || cuenta.user.app_metadata?.laboratorio !== true) {
    return { error: "Solo se entra como usuarios del laboratorio." };
  }
  const { data: enlace, error } = await servicio.auth.admin.generateLink({ type: "magiclink", email: cuenta.user.email });
  if (error || !enlace.properties?.hashed_token) return { error: "No se ha podido abrir su sesión." };
  await supabase.rpc("admin_anotar", { p_accion: "Entrar como", p_detalle: { usuario: usuarioId } });
  await supabase.auth.signOut({ scope: "local" });
  const { error: mal } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: enlace.properties.hashed_token });
  if (mal) return { error: "No se ha podido abrir su sesión. Vuelve a entrar como administración." };
  // El club que abría la app en este móvil era el de la administración, no el de esta persona de prueba.
  (await cookies()).delete(COOKIE_CLUB);
  revalidatePath("/", "layout");
  redirect("/");
}

/** Dar o quitar puntos del ranking a un usuario de prueba en uno de sus clubes. */
export async function darPuntosLabAdmin(usuarioId: string, clubId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const { supabase, ok, motivo } = await soyAdminDeLaboratorio();
  if (!ok) return { error: motivo! };
  const puntos = Math.trunc(Number(texto(datos, "puntos").replace(/[.\s]/g, "")));
  if (!Number.isFinite(puntos) || puntos === 0 || Math.abs(puntos) > 100000) return { error: "Escribe cuántos puntos (para quitar, en negativo)." };
  const { error } = await supabase.rpc("admin_dar_puntos", { p_club: clubId, p_usuario: usuarioId, p_puntos: puntos, p_motivo: texto(datos, "motivo") || null });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/admin/laboratorio");
  return { ok: puntos > 0 ? `+${puntos} puntos.` : `${puntos} puntos.` };
}

/** Borra un usuario de prueba con sus fotos. */
export async function borrarUsuarioLabAdmin(usuarioId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, ok, motivo } = await soyAdminDeLaboratorio();
  if (!ok) return { error: motivo! };
  const { data: esDeLab } = await supabase.rpc("admin_lab_es", { p_usuario: usuarioId });
  if (esDeLab !== true) return { error: "Aquí solo se borran usuarios del laboratorio." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio no tiene la clave de servicio configurada." };
  const rutas = await rutasDe(servicio, { usuario: usuarioId });
  const papeles = await rutasDePapeles(servicio, { usuario: usuarioId });
  const { error } = await servicio.auth.admin.deleteUser(usuarioId);
  if (error) return { error: "No se ha podido borrar (si es el único presidente de un club, nombra antes a otro)." };
  await borrarFicherosDeCuenta(servicio, rutas);
  await quitarPapeles(papeles);
  revalidatePath("/admin/laboratorio");
  return { ok: "Usuario de prueba borrado." };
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
  const servicio = crearClienteDeServicio();
  if (servicio) await borrarFotos(servicio, rutas);
  revalidatePath("/", "layout");
  return { ok: que === "textos" ? "Textos retirados." : "Foto retirada." };
}

/** Suma o quita puntos del ranking a alguien de verdad en uno de sus clubes, con motivo (la base de datos lo anota). */
export async function ajustarPuntosAdmin(usuarioId: string, clubId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuarioId) || !ES_UUID.test(clubId)) return { error: "No se encuentra a esa persona." };
  const puntos = Math.trunc(Number(texto(datos, "puntos").replace(/[.\s]/g, "").replace(/^\+/, "")));
  if (!Number.isFinite(puntos) || puntos === 0 || Math.abs(puntos) > 1000) return { error: "Escribe de 1 a 1.000 puntos (para quitar, con un menos delante: -50)." };
  const motivo = texto(datos, "motivo");
  if (motivo.length < 5) return { error: "Escribe el motivo: lo verá la persona en su historial." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_ajustar_puntos", { p_club: clubId, p_usuario: usuarioId, p_puntos: puntos, p_motivo: motivo.slice(0, 120) });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/admin/usuarios", "layout");
  return { ok: puntos > 0 ? `+${puntos} puntos, con el motivo «${motivo}».` : `${puntos} puntos, con el motivo «${motivo}».` };
}

/** Deshace un ajuste de puntos. */
export async function quitarAjusteAdmin(id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra ese ajuste." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_quitar_ajuste", { p_id: id });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/admin/usuarios", "layout");
  return { ok: "Ajuste deshecho." };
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
  revalidatePath("/admin/usuarios", "layout");
  return { ok: suspender ? "Cuenta suspendida: ya no puede entrar (la sesión que tenga abierta caduca en menos de una hora)." : "Ya puede volver a entrar." };
}

/** Quita la verificación en dos pasos de alguien que ha perdido el móvil (lo pide desde el correo de su cuenta). */
export async function quitarDosPasosAdmin(usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar." };
  if (!ES_UUID.test(usuarioId)) return { error: "No se encuentra a esa persona." };
  const { supabase, ok, yo } = await soyAdmin();
  if (!ok) return { error: "Solo la administración de Jauría puede hacer esto." };
  if (usuarioId === yo) return { error: "La tuya se quita en Supabase (Authentication > Users)." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio no tiene la clave de servicio configurada." };
  const { data, error: alLeer } = await servicio.auth.admin.mfa.listFactors({ userId: usuarioId });
  if (alLeer) return { error: "No se ha podido mirar." };
  if (!data.factors.length) return { ok: "No la tenía activada." };
  for (const f of data.factors) {
    const { error } = await servicio.auth.admin.mfa.deleteFactor({ id: f.id, userId: usuarioId });
    if (error) return { error: "No se ha podido quitar." };
  }
  await supabase.rpc("admin_anotar", { p_accion: "Verificación en dos pasos quitada", p_detalle: { usuario: usuarioId } });
  revalidatePath(`/admin/usuarios/${usuarioId}`);
  return { ok: "Quitada: ya entra solo con su contraseña. Si quiere, que la vuelva a activar en «Tu cuenta»." };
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
  const rutas = await rutasDe(servicio, { usuario: usuarioId });
  const papeles = await rutasDePapeles(servicio, { usuario: usuarioId });
  const { error } = await servicio.auth.admin.deleteUser(usuarioId);
  if (error) return { error: "No se ha podido borrar. Si es el único presidente de un club, nombra antes a otro desde la ficha del club." };
  await borrarFicherosDeCuenta(servicio, rutas);
  await quitarPapeles(papeles);
  after(() => olvidarEnBrevo(email));
  await supabase.rpc("admin_anotar", { p_accion: "Cuenta borrada", p_detalle: { usuario: usuarioId, email } });
  revalidatePath("/admin", "layout");
  // Su ficha ya no existe: de vuelta a la lista.
  redirect("/admin/usuarios?borrada=1");
}

export async function responderAvisoAdmin(id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_responder_incidencia", {
    p_id: id,
    p_respuesta: texto(datos, "respuesta"),
    p_resuelta: datos.get("resuelta") === "on",
  });
  if (error) return { error: mensajeDeError(error) };
  // Quien avisó se entera también por correo (si lo quiere).
  if (texto(datos, "respuesta")) {
    const sitio = await direccionDelSitio();
    after(() => correoDeRespuesta({ sitio, incidenciaId: id }));
  }
  revalidatePath("/admin", "layout");
  return { ok: "Guardado. Quien avisó ya ve tu respuesta." };
}

/** Rangos y puntos del ranking para todos los clubes. Lo comprueba y lo anota la base de datos. */
export async function guardarManadaAdmin(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const rangos = Array.from({ length: 7 }, (_, i) => ({
    nombre: texto(datos, `rango_nombre_${i + 1}`),
    desde: Number(texto(datos, `rango_desde_${i + 1}`).replace(/[.\s]/g, "")),
    lema: texto(datos, `rango_lema_${i + 1}`),
    color: texto(datos, `rango_color_${i + 1}`),
  }));
  const claves = ["salida", "km_tope", "organizar", "por_asistente", "tope_asistentes", "foto", "fotos_por_salida", "moto_del_dia", "reto", "puntual", "traer", "estrella", "tope_dia_libre"];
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

// ------------------------------------------------------------------------------------------------ Ficha de la persona
// Lo que te piden arreglar de alguien («cámbiame el teléfono», «apúntame a la del domingo», «borra lo que puse»):
// cada cosa con su función `admin_*`, que comprueba que administras y lo apunta en el registro.

const fichaDe = (usuarioId: string) => `/admin/usuarios/${usuarioId}`;

/** Sus datos: nombre, mote y localidad, y sus teléfonos (el suyo y el de emergencia). */
export async function guardarPersonaAdmin(usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuarioId)) return { error: "No se encuentra a esa persona." };
  const nombre = texto(datos, "nombre");
  if (!nombre) return { error: "Escribe su nombre." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_editar_perfil", {
    p_usuario: usuarioId,
    p_nombre: nombre.slice(0, 120),
    p_mote: texto(datos, "mote").slice(0, 40),
    p_localidad: texto(datos, "localidad").slice(0, 80),
  });
  if (error) return { error: mensajeDeError(error) };
  const { error: e2 } = await supabase.rpc("admin_editar_reservado", {
    p_usuario: usuarioId,
    p_telefono: texto(datos, "telefono").slice(0, 30),
    p_emergencia_nombre: texto(datos, "emergencia_nombre").slice(0, 120),
    p_emergencia_telefono: texto(datos, "emergencia_telefono").slice(0, 30),
  });
  if (e2) return { error: mensajeDeError(e2) };
  revalidatePath("/", "layout");
  return { ok: "Guardado." };
}

/** Le cambia el correo con el que entra (se da por confirmado: lo cambias porque te lo ha pedido). */
export async function cambiarCorreoAdmin(usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuarioId)) return { error: "No se encuentra a esa persona." };
  const email = texto(datos, "email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return { error: "Escribe un email que valga (nombre@sitio.es)." };
  const { supabase, ok } = await soyAdmin();
  if (!ok) return { error: "Solo la administración de Jauría puede hacer esto." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio no tiene la clave de servicio configurada." };
  const { error } = await servicio.auth.admin.updateUserById(usuarioId, { email, email_confirm: true });
  if (error) return { error: /already|registered|exists/i.test(error.message) ? "Ese email ya lo usa otra cuenta." : "No se ha podido cambiar el email." };
  await servicio.from("correo_verificado").update({ verificado_en: new Date().toISOString() }).eq("usuario_id", usuarioId).is("verificado_en", null);
  await supabase.rpc("admin_anotar", { p_accion: "Email cambiado", p_detalle: { usuario: usuarioId } });
  revalidatePath(fichaDe(usuarioId));
  return { ok: `Ahora entra con ${email}. Su contraseña sigue siendo la misma.` };
}

/** Da su correo por bueno (no le llega el correo de comprobar, o lo borró sin querer). */
export async function confirmarCorreoAdmin(usuarioId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuarioId)) return { error: "No se encuentra a esa persona." };
  const { supabase, ok } = await soyAdmin();
  if (!ok) return { error: "Solo la administración de Jauría puede hacer esto." };
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio no tiene la clave de servicio configurada." };
  await servicio.auth.admin.updateUserById(usuarioId, { email_confirm: true });
  const { error } = await servicio.from("correo_verificado").update({ verificado_en: new Date().toISOString() }).eq("usuario_id", usuarioId);
  if (error) return { error: "No se ha podido confirmar." };
  await supabase.rpc("admin_anotar", { p_accion: "Email dado por bueno", p_detalle: { usuario: usuarioId } });
  revalidatePath(fichaDe(usuarioId));
  return { ok: "Email confirmado." };
}

/** La mete en un club o grupo sin invitación (o la devuelve si estaba de baja), con el papel que elijas. */
export async function meterEnClubAdmin(usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const club = texto(datos, "club");
  const rol = texto(datos, "rol");
  if (!ES_UUID.test(usuarioId) || !ES_UUID.test(club)) return { error: "Elige el club o grupo." };
  if (!(ORDEN_ROL as string[]).includes(rol)) return { error: "Elige su papel." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_meter_en_club", { p_club: club, p_usuario: usuarioId, p_rol: rol });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: "Dentro." };
}

/** La apunta a una salida de uno de sus clubes. */
export async function apuntarAdmin(usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const salida = texto(datos, "salida");
  if (!ES_UUID.test(usuarioId) || !ES_UUID.test(salida)) return { error: "Elige la salida." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_apuntar", { p_salida: salida, p_usuario: usuarioId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: "Apuntada." };
}

/** La quita de una salida (también de una pasada, si no fue). */
export async function quitarDeSalidaAdmin(usuarioId: string, salidaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuarioId) || !ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_quitar", { p_salida: salidaId, p_usuario: usuarioId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: "Quitada." };
}

/** La pasa de una salida a otra de una vez (si la nueva no la admite, se queda donde estaba). */
export async function cambiarDeSalidaAdmin(usuarioId: string, deId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const a = texto(datos, "salida");
  if (!ES_UUID.test(usuarioId) || !ES_UUID.test(deId) || !ES_UUID.test(a)) return { error: "Elige la salida nueva." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("admin_cambiar_de_salida", { p_de: deId, p_a: a, p_usuario: usuarioId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/", "layout");
  return { ok: "Cambiada de salida." };
}

/** Borra un mensaje suyo del chat o un comentario. */
export async function borrarMensajeAdmin(mensajeId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(mensajeId)) return { error: "No se encuentra el mensaje." };
  const { supabase, ok } = await soyAdmin();
  if (!ok) return { error: "Solo la administración de Jauría puede hacer esto." };
  // Si era de voz, su fichero se quita también.
  const { data: mensaje } = (await crearClienteDeServicio()?.from("chat_mensajes").select("audio_ruta").eq("id", mensajeId).maybeSingle()) ?? { data: null };
  const { error } = await supabase.rpc("admin_borrar_mensaje", { p_mensaje: mensajeId });
  if (error) return { error: mensajeDeError(error) };
  if (mensaje?.audio_ruta) await quitarFicheros([mensaje.audio_ruta as string]);
  revalidatePath("/", "layout");
  return { ok: "Borrado." };
}

/** Entra en un club a arreglarlo: dentro lo ve y lo toca todo, aunque sea un miembro más (hasta que salga). */
export async function entrarAArreglar(clubId: string, slug: string) {
  if (!ES_UUID.test(clubId) || !(await soyAdmin()).ok) redirect("/admin");
  (await cookies()).set(GALLETA_ARREGLAR, clubId, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 4 * 60 * 60 });
  redirect(`/c/${encodeURIComponent(slug)}/inicio`);
}

/** Vuelve a ver el club como es: con los permisos de su papel. */
export async function dejarDeArreglar(slug: string) {
  (await cookies()).delete(GALLETA_ARREGLAR);
  redirect(`/c/${encodeURIComponent(slug)}/inicio`);
}
