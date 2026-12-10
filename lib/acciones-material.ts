"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { ficherosDe } from "@/lib/fotos";
import { borrarFotos, subirFotos } from "@/lib/fotos-servidor";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// El material del club (migración 150): llevarse algo, devolverlo, y la lista que lleva la junta. Quién puede qué lo
// decide la base de datos.

function repasar(slug: string) {
  revalidatePath(`/c/${slug}`, "layout");
}

/** «Me lo llevo» (o la junta apunta a otro con `usuario` en el formulario). */
export async function llevarMaterial(slug: string, material: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(material)) return { error: "No encontramos ese material." };
  const cuantosEscrito = String(datos.get("cuantos") ?? "").trim();
  const cuantos = cuantosEscrito === "" ? 1 : Number(cuantosEscrito);
  if (!Number.isInteger(cuantos) || cuantos < 1) return { error: "¿Cuántos te llevas? Pon un número." };
  const usuario = String(datos.get("usuario") ?? "").trim() || null;
  if (usuario && !ES_UUID.test(usuario)) return { error: "Elige a quién se lo apuntas." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("material_llevar", { p_material: material, p_cuantos: cuantos, p_usuario: usuario ?? undefined });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: usuario ? "Apuntado." : "Apuntado: todos saben que lo tienes tú. Cuando lo traigas, «Lo devuelvo»." };
}

export async function devolverMaterial(slug: string, prestamo: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(prestamo)) return { error: "No encontramos ese préstamo." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("material_devolver", { p_prestamo: prestamo });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Devuelto. ¡Gracias!" };
}

/** La junta apunta material nuevo o lo cambia (nombre, cuántos hay, dónde se guarda y su foto). */
export async function guardarMaterial(slug: string, id: string | null, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = String(datos.get("nombre") ?? "").trim();
  const cantidadEscrita = String(datos.get("cantidad") ?? "").trim();
  const cantidad = cantidadEscrita === "" ? 1 : Number(cantidadEscrita);
  const donde = String(datos.get("donde") ?? "").trim() || null;
  if (!nombre) return { error: "Ponle nombre (por ejemplo, «Banderola»)." };
  if (!Number.isInteger(cantidad) || cantidad < 0 || cantidad > 10000) return { error: "¿Cuántos hay? Pon un número." };
  if (donde && donde.length > 80) return { error: "«Dónde se guarda», en 80 letras como mucho." };
  if (id && !ES_UUID.test(id)) return { error: "No encontramos ese material." };

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No encontramos el club." };

  let foto: string | undefined;
  const ficheros = ficherosDe(datos, "foto");
  if (ficheros.length) {
    const subida = await subirFotos(supabase, club.id as string, ficheros.slice(0, 1), "foto", `g.${sesion.user.id}.`);
    if ("error" in subida) return { error: subida.error };
    foto = subida.rutas[0];
  }
  let anterior: string | null = null;
  if (id) {
    const { data: viejo } = await supabase.from("material").select("foto").eq("id", id).maybeSingle();
    const vieja = (viejo?.foto as string | null) ?? null;
    if (vieja && (foto || !datos.getAll("foto_conservar").includes(vieja))) anterior = vieja;
  }
  const fila = { nombre, cantidad, donde, ...(foto ? { foto } : anterior ? { foto: null } : {}) };
  const { data, error } = id
    ? await supabase.from("material").update(fila).eq("id", id).select("id")
    : await supabase.from("material").insert({ club_id: club.id, ...fila }).select("id");
  if (error || !data?.length) {
    if (foto) await borrarFotos(supabase, [foto]);
    return { error: error ? mensajeDeError(error) : "Solo la junta cambia el material." };
  }
  if (anterior) await borrarFotos(supabase, [anterior]);
  repasar(slug);
  return { ok: id ? "Guardado." : `«${nombre}» apuntado.` };
}

export async function quitarMaterial(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No encontramos ese material." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("material").delete().eq("id", id).select("foto");
  if (error) return { error: mensajeDeError(error) };
  const foto = data?.[0]?.foto as string | null | undefined;
  if (foto) await borrarFotos(supabase, [foto]);
  repasar(slug);
  return { ok: "Quitado de la lista." };
}
