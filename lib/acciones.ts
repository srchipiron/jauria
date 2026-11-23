"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearCliente } from "@/lib/supabase/server";
import { mensajeDeError } from "@/lib/errores";
import { fechaLocalAIso } from "@/lib/formato";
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

export async function crearSalida(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const titulo = texto(datos, "titulo");
  const punto = texto(datos, "punto_encuentro");
  const fecha = fechaLocalAIso(texto(datos, "fecha"));
  const plazasTexto = texto(datos, "plazas");
  const plazas = plazasTexto ? Number(plazasTexto) : null;
  if (!titulo || !punto) return { error: "Pon un título y el punto de encuentro." };
  if (!fecha) return { error: "Elige el día y la hora de la salida." };
  if (plazas !== null && (!Number.isInteger(plazas) || plazas < 1)) return { error: "Las plazas tienen que ser un número (o déjalo vacío si no hay límite)." };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { error } = await supabase.from("salidas").insert({
    club_id: clubId,
    titulo,
    punto_encuentro: punto,
    fecha,
    plazas,
    descripcion: textoONada(datos, "descripcion"),
    abierta: datos.get("abierta") === "on",
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Salida creada. Ya se pueden apuntar." };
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
