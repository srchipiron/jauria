"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { correoDeHueco } from "@/lib/correo/avisos";
import { direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { esUnaPersona, MENSAJE_ANTIRROBOTS } from "@/lib/antirrobots";
import { mensajeDeError } from "@/lib/errores";
import { esTelefono, fechaLocalAIso, TELEFONO_MAL } from "@/lib/formato";
import { TALLAS } from "@/lib/inscripciones";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// Inscripciones a eventos. Todas las reglas (plazas, fecha límite, quién puede) están en la base de datos.

const texto = (datos: FormData, campo: string, largo: number) => String(datos.get(campo) ?? "").trim().slice(0, largo);

/** Abre, cambia o cierra la inscripción de una salida (quien organiza salidas). */
export async function guardarInscripcionSalida(slug: string, salidaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  const precioTexto = texto(datos, "precio", 10).replace(",", ".");
  const precio = precioTexto ? Number(precioTexto) : null;
  if (precio !== null && (!Number.isFinite(precio) || precio < 0 || precio > 10000)) return { error: "El precio tiene que ser un número (o vacío si es gratis)." };
  const plazasTexto = texto(datos, "plazas", 6);
  const plazas = plazasTexto ? Number(plazasTexto) : null;
  if (plazas !== null && (!Number.isInteger(plazas) || plazas < 1)) return { error: "Las plazas tienen que ser un número (o vacío si no hay límite)." };
  const hastaTexto = texto(datos, "hasta", 20);
  const hasta = hastaTexto ? fechaLocalAIso(hastaTexto) : null;
  if (hastaTexto && !hasta) return { error: "La fecha límite no se ha entendido." };

  const supabase = await crearCliente();
  const { data, error } = await supabase
    .from("salidas")
    .update({
      inscripcion: datos.get("inscripcion") === "on",
      inscripcion_precio: precio,
      inscripcion_pago: texto(datos, "pago", 300) || null,
      inscripcion_plazas: plazas,
      inscripcion_hasta: hasta,
      inscripcion_talla: datos.get("talla") === "on",
      inscripcion_comida: datos.get("comida") === "on",
    })
    .eq("id", salidaId)
    .select("inscripcion");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No tienes permiso para cambiar esta salida." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: data[0]!.inscripcion ? "Inscripción guardada. Ya se pueden inscribir." : "Guardado: la salida no tiene inscripción." };
}

/** Inscribirse: un socio desde la app o alguien de fuera desde la web pública (sin cuenta). */
export async function inscribirme(slug: string, salidaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(salidaId)) return { error: "No se encuentra la salida." };
  // Campo trampa: las personas no lo ven; los programas que rellenan formularios solos, sí.
  if (texto(datos, "web", 200)) return { ok: "¡Inscripción hecha!" };
  const talla = texto(datos, "talla", 4);
  const acompanantes = Number(texto(datos, "acompanantes", 1) || "0");
  if (texto(datos, "telefono", 30) && !esTelefono(texto(datos, "telefono", 30))) return { error: TELEFONO_MAL };
  // Con sesión, con la suya (la base de datos sabe si es del club). Sin sesión (alguien de fuera): primero el control
  // antirrobots y después el servidor, con su clave; la base de datos ya no deja inscribirse directamente sin cuenta.
  const conSesion = await crearCliente();
  const { data: claims } = await conSesion.auth.getClaims();
  let supabase = conSesion;
  if (!claims?.claims?.sub) {
    if (!(await esUnaPersona(datos))) return { error: MENSAJE_ANTIRROBOTS };
    const servicio = crearClienteDeServicio();
    if (!servicio) return { error: "Ahora mismo no se puede inscribir desde aquí. Avisa a la organización." };
    supabase = servicio as unknown as typeof conSesion;
  }
  const { error } = await supabase.rpc("inscribirse", {
    p_salida: salidaId,
    p_nombre: texto(datos, "nombre", 100),
    p_telefono: texto(datos, "telefono", 30) || null,
    p_email: texto(datos, "email", 160) || null,
    p_moto: texto(datos, "moto", 80) || null,
    p_club_de_origen: texto(datos, "club_de_origen", 100) || null,
    p_talla: (TALLAS as readonly string[]).includes(talla) ? talla : null,
    p_comida: datos.get("comida") === "on",
    p_acompanantes: Number.isInteger(acompanantes) ? acompanantes : 0,
    p_nota: texto(datos, "nota", 300) || null,
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
  revalidatePath(`/c/${slug}/salida/${salidaId}`);
  return { ok: "¡Inscripción hecha! Si tiene precio, paga como se indica y la organización lo marcará." };
}

/** Marcar o desmarcar que una inscripción está pagada (la organización). */
export async function marcarInscripcionPagada(slug: string, salidaId: string, id: string, pagada: boolean, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra la inscripción." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("marcar_inscripcion_pagada", { p_inscripcion: id, p_pagada: pagada });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salidas/${salidaId}/inscritos`);
  return {};
}

/** Quitar una inscripción: la organización cualquiera; cada socio la suya si no está pagada y no ha empezado. */
export async function quitarInscripcion(slug: string, salidaId: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra la inscripción." };
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("inscripciones").delete().eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) {
    // La base de datos no dice por qué: se le dice el motivo de verdad (antes siempre hablaba del pago).
    const [{ data: salida }, { data: ins }] = await Promise.all([
      supabase.from("salidas").select("fecha").eq("id", salidaId).maybeSingle(),
      supabase.from("inscripciones").select("pagada").eq("id", id).maybeSingle(),
    ]);
    if (salida && new Date(salida.fecha as string) <= new Date()) {
      return { error: "La salida ya ha empezado: la inscripción ya no se puede quitar. Si no vas, avisa a la organización." };
    }
    if (ins?.pagada) return { error: "Tu inscripción ya está pagada: para quitarla, habla con la organización." };
    return { error: "No se ha podido quitar la inscripción. Vuelve a intentarlo." };
  }
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
  revalidatePath(`/c/${slug}/salidas/${salidaId}/inscritos`);
  // Si la salida estaba llena, a quien espera le llega el aviso de que hay sitio.
  const sitio = await direccionDelSitio();
  after(() => correoDeHueco({ sitio, salidaId }));
  return { ok: "Inscripción quitada." };
}
