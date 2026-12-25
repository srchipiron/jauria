"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { bajaEnBrevoPorEnlace, misCorreosEnBrevo, quiereCorreosDeJavi } from "@/lib/correo/bajas-en-brevo";
import { enviarCorreo } from "@/lib/correo/enviar";
import { muestrasDeCorreo } from "@/lib/correo/muestras";
import { mensajeDeError } from "@/lib/errores";
import { direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import type { EstadoAccion } from "@/lib/tipos";

// Qué correos quiere cada uno (migración 55): desde la app (con sesión) o desde el enlace del propio correo (sin ella).

const TIPOS = ["salidas", "recordatorios", "club", "todo"] as const;
type TipoBaja = (typeof TIPOS)[number];
const ES_TOKEN = /^[0-9a-f]{48}$/;

/** Desde el enlace del correo, sin entrar: apaga ese tipo de correo (o todos). */
export async function darmeDeBaja(token: string, tipo: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_TOKEN.test(token) || !TIPOS.includes(tipo as TipoBaja)) return { error: "Este enlace no es válido." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("correo_baja", { p_token: token, p_tipo: tipo });
  if (error) return { error: mensajeDeError(error) };
  if (!data) return { error: "Este enlace ya no sirve. Puedes cambiar tus correos desde la app, en «Avisos»." };
  after(() => bajaEnBrevoPorEnlace(token));
  revalidatePath(`/correo/baja/${token}`);
  return { ok: tipo === "todo" ? "Hecho: ya no te mandaremos correos de avisos." : "Hecho: ya no te llegarán estos correos." };
}

/** Administración: mandarse a uno mismo un correo de la galería, para verlo en el móvil o en Gmail. */
export async function probarCorreo(clave: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const [{ data: soyAdmin }, { data: sesion }] = await Promise.all([supabase.rpc("soy_admin"), supabase.auth.getClaims()]);
  if (!soyAdmin) return { error: "Solo la administración de Jauría puede hacer esto." };
  const para = (sesion?.claims.email as string | undefined) ?? process.env.ADMIN_CORREO?.split(",")[0]?.trim();
  if (!para) return { error: "No sé a qué email mandarlo." };
  const muestra = muestrasDeCorreo(await direccionDelSitio()).find((m) => m.clave === clave);
  if (!muestra) return { error: "Ese correo no existe." };
  const r = await enviarCorreo({ para, tipo: "prueba", ref: `${clave}:${Date.now()}`, asunto: `[Prueba] ${muestra.asunto}`, correo: muestra.correo });
  if (r === "enviado") return { ok: `Mandado a ${para}. Mira tu bandeja (y la de spam, la primera vez).` };
  return { error: r === "omitido" ? "No se ha mandado: falta el servidor de correo (CORREO_SMTP_*) o se ha llegado al tope del día." : "No se ha podido mandar. Mira el registro del servidor." };
}

/** Administración: todos los correos de la galería, uno detrás de otro, a un email (para ver cómo se ven en Gmail…). */
export async function probarTodos(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data: soyAdmin } = await supabase.rpc("soy_admin");
  if (!soyAdmin) return { error: "Solo la administración de Jauría puede hacer esto." };
  const para = String(datos.get("para") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(para) || para.length > 200) return { error: "Escribe un email válido." };
  const muestras = muestrasDeCorreo(await direccionDelSitio());
  const marca = Date.now();
  let enviados = 0;
  let omitidos = 0;
  for (const m of muestras) {
    const r = await enviarCorreo({ para, tipo: "prueba", ref: `${m.clave}:${marca}`, asunto: `[Prueba] ${m.asunto}`, correo: m.correo });
    if (r === "enviado") enviados++;
    else if (r === "omitido") omitidos++;
  }
  if (enviados === muestras.length) return { ok: `Mandados los ${enviados} a ${para}. Mira la bandeja (y la de spam, la primera vez).` };
  if (!enviados && omitidos) return { error: "No se ha mandado ninguno: falta el servidor de correo (CORREO_SMTP_*) o se ha llegado al tope del día." };
  return { error: `Mandados ${enviados} de ${muestras.length}. Los demás han fallado: mira el registro del servidor.` };
}

/** Desde la app: qué correos quiero. */
export async function guardarMisCorreos(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getClaims();
  const yo = sesion?.claims.sub as string | undefined;
  if (!yo) return { error: "Tienes que entrar otra vez." };
  const si = (campo: string) => datos.get(campo) === "on";
  const preferencias = { salidas: si("salidas"), recordatorios: si("recordatorios"), club: si("club"), todo: si("todo"), cambiado_en: new Date().toISOString() };
  const { data: antes } = await supabase.from("preferencias_correo").select("club, todo").eq("usuario_id", yo).maybeSingle();
  // Primero se cambia la fila (la base solo deja tocar estas columnas, no `usuario_id`: por eso no vale un upsert);
  // si todavía no existe, se crea.
  const { data: cambiada, error: alCambiar } = await supabase.from("preferencias_correo").update(preferencias).eq("usuario_id", yo).select("usuario_id");
  if (alCambiar) return { error: mensajeDeError(alCambiar) };
  if (!cambiada?.length) {
    const { error } = await supabase.from("preferencias_correo").insert({ usuario_id: yo, ...preferencias });
    if (error) return { error: mensajeDeError(error) };
  }
  after(() => misCorreosEnBrevo(yo, !antes || quiereCorreosDeJavi(antes)));
  revalidatePath("/c", "layout");
  return { ok: "Guardado." };
}

/** Confirmar el correo con el enlace que le llegó (sin sesión: basta el enlace, que solo llega a ese correo). */
export async function confirmarMiCorreo(token: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!/^[0-9a-f]{48}$/.test(token)) return { error: "Este enlace no es válido." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("correo_confirmar", { p_token: token });
  if (error || !data) return { error: "Este enlace no es válido o ya no sirve. Pide otro desde «Perfil» en la app." };
  return { ok: "¡Hecho! Tu correo está confirmado: ya te llegarán los avisos." };
}
