"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearCliente } from "@/lib/supabase/server";
import { mensajeDeError } from "@/lib/errores";
import { ficherosDe } from "@/lib/fotos";
import { borrarFotos, subirFotos } from "@/lib/fotos-servidor";
import { CATEGORIAS_COMERCIO } from "@/lib/comercios";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// Comercios amigos del club. Quién puede (la junta) lo decide la base de datos.

const texto = (datos: FormData, campo: string, largo: number) => String(datos.get(campo) ?? "").trim().slice(0, largo);

function leer(datos: FormData): { campos: Record<string, unknown> } | { error: string } {
  const nombre = texto(datos, "nombre", 80);
  if (!nombre) return { error: "Escribe el nombre del comercio." };
  const categoria = String(datos.get("categoria") ?? "otro");
  let enlace = texto(datos, "enlace", 300).replace(/^http:\/\//i, "https://");
  if (enlace && !/^https:\/\//i.test(enlace)) enlace = `https://${enlace}`;
  if (enlace && !/^https:\/\/\S+\.\S+$/.test(enlace)) return { error: "La web del comercio no parece correcta." };
  return {
    campos: {
      nombre,
      categoria: CATEGORIAS_COMERCIO.some((c) => c.valor === categoria) ? categoria : "otro",
      descuento: texto(datos, "descuento", 120) || null,
      descripcion: texto(datos, "descripcion", 600) || null,
      direccion: texto(datos, "direccion", 160) || null,
      telefono: texto(datos, "telefono", 30) || null,
      enlace: enlace || null,
      publico: datos.get("publico") === "on",
    },
  };
}

async function clubDe(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  return { supabase, clubId: (data?.id as string | undefined) ?? null };
}

export async function crearComercio(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const leido = leer(datos);
  if ("error" in leido) return leido;
  const { supabase, clubId } = await clubDe(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const subida = await subirFotos(supabase, clubId, ficherosDe(datos, "logo").slice(0, 1), "logo");
  if ("error" in subida) return { error: subida.error };
  const { error } = await supabase.from("comercios").insert({ ...leido.campos, club_id: clubId, logo_ruta: subida.rutas[0] ?? null });
  if (error) {
    await borrarFotos(supabase, subida.rutas);
    return { error: mensajeDeError(error) };
  }
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Comercio añadido. Ya lo ven los socios." };
}

export async function guardarComercio(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el comercio." };
  const leido = leer(datos);
  if ("error" in leido) return leido;
  const supabase = await crearCliente();
  const { data: actual } = await supabase.from("comercios").select("club_id, logo_ruta").eq("id", id).maybeSingle();
  if (!actual) return { error: "No se encuentra el comercio." };

  // El logo: uno nuevo sustituye al anterior; si se ha quitado en el formulario, se queda sin él.
  const anterior = actual.logo_ruta as string | null;
  const [fichero] = ficherosDe(datos, "logo");
  let logo = anterior;
  const sobran: string[] = [];
  let nuevo: string | null = null;
  if (fichero) {
    const subida = await subirFotos(supabase, actual.club_id as string, [fichero], "logo");
    if ("error" in subida) return { error: subida.error };
    nuevo = subida.rutas[0] ?? null;
    logo = nuevo;
    if (anterior) sobran.push(anterior);
  } else if (anterior && !datos.getAll("logo_conservar").includes(anterior)) {
    logo = null;
    sobran.push(anterior);
  }

  const { data, error } = await supabase.from("comercios").update({ ...leido.campos, logo_ruta: logo }).eq("id", id).select("id");
  if (error || !data?.length) {
    await borrarFotos(supabase, nuevo ? [nuevo] : []);
    return { error: error ? mensajeDeError(error) : "No tienes permiso para cambiar este comercio." };
  }
  await borrarFotos(supabase, sobran);
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Guardado." };
}

export async function borrarComercio(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el comercio." };
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar que quieres quitarlo." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("comercios").delete().eq("id", id).select("logo_ruta");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No tienes permiso para quitar este comercio." };
  await borrarFotos(supabase, [data[0]!.logo_ruta as string | null]);
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/comercios`);
}
