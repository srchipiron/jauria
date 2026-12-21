"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mensajeDeError } from "@/lib/errores";
import { borrarFotos, carpetaDeUsuario, quitarPapeles, rutasDePapeles, subirFotos } from "@/lib/fotos-servidor";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, TIPOS_DE_MOTO, type EstadoAccion } from "@/lib/tipos";

// Las motos de cada persona (migración 67). La principal es la que sale junto a su nombre; la base de datos la copia
// sola al perfil. Cada uno toca solo las suyas (lo decide la base de datos).

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();
const tipoDe = (datos: FormData) => (TIPOS_DE_MOTO.some((x) => x.tipo === texto(datos, "moto_tipo")) ? texto(datos, "moto_tipo") : null);
/** La matrícula, en limpio: mayúsculas, sin espacios ni guiones. Vacía = no la pone. */
const matriculaDe = (datos: FormData) => texto(datos, "matricula").toUpperCase().replace(/[\s.-]/g, "");
const MATRICULA_MAL = "Esa matrícula no parece correcta: solo letras y números, como 1234 BCD.";
/** Lo que no vale de una matrícula, o null si vale. Escrita larguísima no se recorta: se dice. */
function problemaDeMatricula(datos: FormData, matricula: string) {
  if (!matricula) return null;
  if (texto(datos, "matricula").length > 14 || !/^[A-Z0-9]{4,10}$/.test(matricula)) return MATRICULA_MAL;
  return null;
}
/** La misma matrícula en otra de tus motos: casi seguro un error al escribirla. */
async function matriculaRepetida(supabase: Awaited<ReturnType<typeof crearCliente>>, matricula: string, motoId?: string) {
  if (!matricula) return false;
  let consulta = supabase.from("motos_reservado").select("moto_id").eq("matricula", matricula);
  if (motoId) consulta = consulta.neq("moto_id", motoId);
  const { data } = await consulta.limit(1);
  return Boolean(data?.length);
}
const MATRICULA_REPETIDA = "Esa matrícula ya la tiene otra de tus motos. Revisa cuál es cuál.";

/** Guarda o quita la matrícula de una moto (va aparte: solo la ve su dueño y quien organiza las salidas a las que va). */
async function guardarMatricula(supabase: Awaited<ReturnType<typeof crearCliente>>, motoId: string, matricula: string) {
  if (!matricula) return (await supabase.from("motos_reservado").delete().eq("moto_id", motoId)).error;
  // Cambiarla si ya había; si no, ponerla (la base de datos solo deja tocar la columna de la matrícula).
  const { data, error } = await supabase.from("motos_reservado").update({ matricula }).eq("moto_id", motoId).select("moto_id");
  if (error || data?.length) return error;
  return (await supabase.from("motos_reservado").insert({ moto_id: motoId, matricula })).error;
}

const fotoDe = (datos: FormData) => datos.getAll("moto_foto").find((f): f is File => f instanceof File && f.size > 0) ?? null;

export async function anadirMoto(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre").slice(0, 120);
  if (!nombre) return { error: "Escribe la marca y el modelo de la moto." };
  const matricula = matriculaDe(datos);
  const malMatricula = problemaDeMatricula(datos, matricula);
  if (malMatricula) return { error: malMatricula };
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  if (await matriculaRepetida(supabase, matricula)) return { error: MATRICULA_REPETIDA };

  let foto: string | null = null;
  const fichero = fotoDe(datos);
  if (fichero) {
    const subida = await subirFotos(supabase, carpetaDeUsuario(sesion.user.id), [fichero], "moto");
    if ("error" in subida) return { error: subida.error };
    foto = subida.rutas[0]!;
  }
  const { data: nueva, error } = await supabase.from("motos").insert({ usuario_id: sesion.user.id, nombre, tipo: tipoDe(datos), foto_ruta: foto }).select("id").maybeSingle();
  if (error || !nueva) {
    await borrarFotos(supabase, [foto]);
    return { error: error ? mensajeDeError(error) : "No se ha podido añadir la moto." };
  }
  if (matricula) {
    const alGuardarMatricula = await guardarMatricula(supabase, nueva.id as string, matricula);
    if (alGuardarMatricula) return { error: `La moto está añadida, pero la matrícula no se ha guardado: ${mensajeDeError(alGuardarMatricula)}` };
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
  const matricula = matriculaDe(datos);
  const malMatricula = problemaDeMatricula(datos, matricula);
  if (malMatricula) return { error: malMatricula };
  if (await matriculaRepetida(supabase, matricula, id)) return { error: MATRICULA_REPETIDA };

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
  const alGuardarMatricula = await guardarMatricula(supabase, id, matricula);
  if (alGuardarMatricula) return { error: mensajeDeError(alGuardarMatricula) };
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
  // Los papeles de «Mi taller» se van con la moto: se apuntan antes sus ficheros para quitarlos después.
  const { data: sesion } = await supabase.auth.getUser();
  const servicio = crearClienteDeServicio();
  const papeles = sesion.user && servicio ? await rutasDePapeles(servicio, { moto: id, usuario: sesion.user.id }) : [];
  const { data, error } = await supabase.from("motos").delete().eq("id", id).select("foto_ruta");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra la moto." };
  await borrarFotos(supabase, [data[0]!.foto_ruta as string | null]);
  await quitarPapeles(papeles);
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Moto quitada." };
}

/**
 * Desde una salida solo para ciertos tipos de moto: decir de qué tipo es una de mis motos sin salir de la salida.
 * Antes se mandaba a «Mis motos», donde lo primero es «Añadir otra moto», y había quien acababa con la misma moto dos
 * veces (auditoría del 17/12/2026).
 */
export async function ponerTipoDeMoto(slug: string, salidaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const id = texto(datos, "moto_id");
  if (!ES_UUID.test(id) || !ES_UUID.test(salidaId)) return { error: "No se encuentra la moto." };
  const tipo = tipoDe(datos);
  if (!tipo) return { error: "Elige de qué tipo es la moto." };
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const { data, error } = await supabase.from("motos").update({ tipo }).eq("id", id).eq("usuario_id", sesion.user.id).select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra la moto." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Tipo guardado." };
}
