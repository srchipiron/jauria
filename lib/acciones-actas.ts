"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ORGANOS } from "@/lib/actas";
import { mensajeDeError } from "@/lib/errores";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// Libro de actas. Quién puede (la junta) y que una aprobada no se toque (JAU127) lo decide la base de datos.

const texto = (datos: FormData, campo: string, largo: number) => String(datos.get(campo) ?? "").trim().slice(0, largo);

function leerActa(datos: FormData) {
  const organo = texto(datos, "organo", 40);
  const fecha = texto(datos, "fecha", 10);
  const acuerdos = texto(datos, "acuerdos", 30000);
  if (!ORGANOS.some((o) => o.valor === organo)) return { error: "Elige qué reunión fue." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { error: "Pon el día de la reunión." };
  if (!acuerdos) return { error: "Escribe lo que se trató y se acordó." };
  return {
    fila: {
      organo,
      fecha,
      lugar: texto(datos, "lugar", 160) || null,
      asistentes: texto(datos, "asistentes", 3000) || null,
      orden_del_dia: texto(datos, "orden_del_dia", 4000) || null,
      acuerdos,
    },
  };
}

export async function crearActa(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const leida = leerActa(datos);
  if ("error" in leida) return { error: leida.error };
  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No se encuentra el club." };
  const { data, error } = await supabase.from("actas").insert({ club_id: club.id, ...leida.fila }).select("id").single();
  if (error || !data) return { error: error ? mensajeDeError(error) : "No se ha podido guardar." };
  revalidatePath(`/c/${slug}/actas`);
  redirect(`/c/${slug}/actas/${data.id as string}`);
}

export async function guardarActa(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el acta." };
  const leida = leerActa(datos);
  if ("error" in leida) return { error: leida.error };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("actas").update(leida.fila).eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo la junta cambia las actas." };
  revalidatePath(`/c/${slug}/actas/${id}`);
  revalidatePath(`/c/${slug}/actas`);
  return { ok: "Borrador guardado." };
}

export async function aprobarActa(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el acta." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("actas").update({ aprobada: true }).eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo la junta aprueba las actas." };
  revalidatePath(`/c/${slug}/actas/${id}`);
  revalidatePath(`/c/${slug}/actas`);
  return { ok: "Acta aprobada. Ya está en el libro y la pueden leer los socios." };
}

export async function borrarActa(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el acta." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("actas").delete().eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "Solo la junta borra borradores." };
  revalidatePath(`/c/${slug}/actas`);
  redirect(`/c/${slug}/actas`);
}
