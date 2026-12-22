"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { ficherosDe } from "@/lib/fotos";
import { borrarFotos, subirFotos } from "@/lib/fotos-servidor";
import { HORAS_DE_PELIGRO, TIPOS_DE_PELIGRO, type TipoDePeligro } from "@/lib/peligros";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// Avisos de peligro en la carretera (migración 122). Quién puede qué lo decide la base de datos: aquí solo se leen
// los datos del formulario, se sube la foto y se borra su fichero cuando el aviso se va.

/**
 * La foto de un aviso que ya se ha quitado. La base de datos ya ha dicho que se podía quitar el aviso (quien lo puso,
 * la junta o dos «ya no está»), pero el registro de la foto solo lo borra su dueño o quien organiza salidas: por eso,
 * con la clave de servicio si está, y si no, con la sesión de quien lo quita.
 */
async function borrarFotoDelAviso(supabase: Awaited<ReturnType<typeof crearCliente>>, foto: string | null | undefined) {
  if (!foto) return;
  await borrarFotos(crearClienteDeServicio() ?? supabase, [foto]);
}

function repasar(slug: string) {
  revalidatePath(`/c/${slug}/peligros`);
  revalidatePath(`/c/${slug}/salidas`, "layout");
}

export async function ponerPeligro(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const tipo = String(datos.get("tipo") ?? "") as TipoDePeligro;
  const lat = Number(datos.get("lat"));
  const lon = Number(datos.get("lon"));
  const horas = Number(datos.get("horas") || 48);
  const nota = String(datos.get("nota") ?? "").trim().slice(0, 140);
  if (!TIPOS_DE_PELIGRO.includes(tipo)) return { error: "Elige qué hay: gravilla, obras, aceite, animales, bache u otro." };
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return { error: "Marca en el mapa dónde está (o pulsa «Donde estoy»)." };
  }
  if (!(HORAS_DE_PELIGRO as readonly number[]).includes(horas)) return { error: "Elige cuánto dura el aviso: 24, 48 o 72 horas." };

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No se encuentra el club o grupo." };

  let foto: string | null = null;
  const ficheros = ficherosDe(datos, "foto");
  if (ficheros.length) {
    const subida = await subirFotos(supabase, club.id as string, ficheros.slice(0, 1), "foto", `g.${sesion.user.id}.`);
    if ("error" in subida) return { error: subida.error };
    foto = subida.rutas[0] ?? null;
  }
  const { error } = await supabase.from("peligros").insert({
    club_id: club.id,
    tipo,
    nota: nota || null,
    lat: Math.round(lat * 1e5) / 1e5,
    lon: Math.round(lon * 1e5) / 1e5,
    horas,
    foto,
  });
  if (error) {
    if (foto) await borrarFotos(supabase, [foto]);
    return { error: mensajeDeError(error) };
  }
  repasar(slug);
  return { ok: `Aviso puesto. Lo verán los demás en el mapa durante ${horas} horas.` };
}

/** «Sigue ahí» (alarga el aviso) o «Ya no está» (con dos, se quita; si es quien lo puso, al momento). */
export async function votarPeligro(slug: string, id: string, sigue: boolean, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra ese aviso." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("peligro_votar", { p_peligro: id, p_sigue: sigue });
  if (error) return { error: mensajeDeError(error) };
  const fila = (data as { estado: string; foto: string | null }[] | null)?.[0];
  if (fila?.estado === "quitado") await borrarFotoDelAviso(supabase, fila.foto);
  repasar(slug);
  switch (fila?.estado) {
    case "alargado":
      return { ok: "Gracias: el aviso dura más." };
    case "ya":
      return { ok: "Ya lo habías confirmado hace poco." };
    case "quitado":
      return { ok: "Quitado del mapa." };
    default:
      return { ok: "Anotado. Si alguien más dice que ya no está, se quita." };
  }
}

/** Quitar un aviso: el suyo cada uno, y cualquiera la junta (también desde un reporte). */
export async function quitarPeligro(slug: string, id: string, denunciaId: string | null, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id) || (denunciaId && !ES_UUID.test(denunciaId))) return { error: "No se encuentra ese aviso." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("peligros").delete().eq("id", id).select("foto");
  if (error) return { error: mensajeDeError(error) };
  if (data?.[0]) await borrarFotoDelAviso(supabase, data[0].foto as string | null);
  if (denunciaId) {
    const { error: sinCerrar } = await supabase.from("denuncias").update({ estado: "resuelta" }).eq("id", denunciaId);
    if (sinCerrar) return { error: "El aviso ya no está, pero el reporte sigue abierto: ciérralo tú." };
    revalidatePath(`/c/${slug}`, "layout");
    revalidatePath("/admin", "layout");
  }
  repasar(slug);
  if (!data?.length) return denunciaId ? { ok: "El aviso ya no estaba. Reporte resuelto." } : { error: "No puedes quitar ese aviso." };
  return { ok: denunciaId ? "Aviso quitado y reporte resuelto." : "Aviso quitado." };
}
