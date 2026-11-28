"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mensajeDeError } from "@/lib/errores";
import { borrarFotos, carpetaDeUsuario, subirFotos } from "@/lib/fotos-servidor";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, TIPOS_DE_MOTO, type EstadoAccion } from "@/lib/tipos";

// Las motos de cada persona (migración 67). La principal es la que sale junto a su nombre; la base de datos la copia
// sola al perfil. Cada uno toca solo las suyas (lo decide la base de datos).

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();
const tipoDe = (datos: FormData) => (TIPOS_DE_MOTO.some((x) => x.tipo === texto(datos, "moto_tipo")) ? texto(datos, "moto_tipo") : null);
const fotoDe = (datos: FormData) => datos.getAll("moto_foto").find((f): f is File => f instanceof File && f.size > 0) ?? null;

export async function anadirMoto(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre").slice(0, 120);
  if (!nombre) return { error: "Escribe la marca y el modelo de la moto." };
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };

  let foto: string | null = null;
  const fichero = fotoDe(datos);
  if (fichero) {
    const subida = await subirFotos(supabase, carpetaDeUsuario(sesion.user.id), [fichero], "moto");
    if ("error" in subida) return { error: subida.error };
    foto = subida.rutas[0]!;
  }
  const { error } = await supabase.from("motos").insert({ usuario_id: sesion.user.id, nombre, tipo: tipoDe(datos), foto_ruta: foto });
  if (error) {
    await borrarFotos(supabase, [foto]);
    return { error: mensajeDeError(error) };
  }
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Moto añadida a tu garaje." };
}

export async function guardarMoto(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra la moto." };
  const nombre = texto(datos, "nombre").slice(0, 120);
  if (!nombre) return { error: "Escribe la marca y el modelo de la moto." };
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const { data: actual } = await supabase.from("motos").select("foto_ruta").eq("id", id).eq("usuario_id", sesion.user.id).maybeSingle();
  if (!actual) return { error: "No se encuentra la moto." };

  // Una foto nueva sustituye a la anterior; si se ha quitado en el formulario, se queda sin ella.
  const anterior = (actual.foto_ruta as string | null) ?? null;
  let foto = anterior;
  const fichero = fotoDe(datos);
  if (fichero) {
    const subida = await subirFotos(supabase, carpetaDeUsuario(sesion.user.id), [fichero], "moto");
    if ("error" in subida) return { error: subida.error };
    foto = subida.rutas[0]!;
  } else if (anterior && !datos.getAll("moto_foto_conservar").includes(anterior)) {
    foto = null;
  }
  const { error } = await supabase.from("motos").update({ nombre, tipo: tipoDe(datos), foto_ruta: foto }).eq("id", id);
  if (error) {
    if (foto && foto !== anterior) await borrarFotos(supabase, [foto]);
    return { error: mensajeDeError(error) };
  }
  if (anterior && foto !== anterior) await borrarFotos(supabase, [anterior]);
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/perfil/motos`);
}

export async function hacerMotoPrincipal(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra la moto." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("motos").update({ principal: true }).eq("id", id).select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra la moto." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Hecho: ahora es tu moto principal." };
}

export async function quitarMoto(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra la moto." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("motos").delete().eq("id", id).select("foto_ruta");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra la moto." };
  await borrarFotos(supabase, [data[0]!.foto_ruta as string | null]);
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Moto quitada." };
}
