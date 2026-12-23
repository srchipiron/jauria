"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { centimosEnEuros as enEuros, leerEuros } from "@/lib/formato";
import { ficherosDe } from "@/lib/fotos";
import { borrarFotos, subirFotos } from "@/lib/fotos-servidor";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// La nevera de la sede (migración 145): coger, deshacer, dar por pagado y los productos. Quién puede qué lo decide
// la base de datos.


async function idDelClub(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  return { supabase, clubId: (data?.id as string | undefined) ?? null };
}

function repasar(slug: string) {
  revalidatePath(`/c/${slug}/nevera`);
}

/** «Me he tomado una»: lo apunta y lo descuenta. */
export async function tomar(slug: string, producto: string, nombre: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(producto)) return { error: "Ese producto ya no está." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("nevera_tomar", { p_producto: producto, p_cantidad: 1 });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: `Apuntado: ${nombre}. Llevas ${enEuros(Number(data ?? 0))} sin pagar.` };
}

/** «Escanear»: busca el producto por su código de barras y lo apunta. */
export async function tomarPorCodigo(slug: string, codigo: string): Promise<EstadoAccion> {
  const limpio = codigo.trim();
  if (!/^[0-9A-Za-z-]{4,32}$/.test(limpio)) return { error: "Ese código no lo entendemos. Toca la foto del producto." };
  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No encontramos el club." };
  const { data: p } = await supabase.from("nevera_productos").select("id, nombre").eq("club_id", club.id).eq("codigo", limpio).eq("activo", true).maybeSingle();
  if (!p) return { error: "Ese código no es de ningún producto de la nevera. Toca la foto del producto (y que la junta le ponga el código)." };
  return tomar(slug, p.id as string, p.nombre as string, {}, new FormData());
}

export async function deshacer(slug: string, consumo: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(consumo)) return { error: "No encontramos eso." };
  const supabase = await crearCliente();
  const { error } = await supabase.rpc("nevera_deshacer", { p_consumo: consumo });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: "Quitado." };
}

/** La junta: «Ya ha pagado» (lo que debía hasta `hasta`: lo que coja mientras se mira la lista se queda sin pagar). */
export async function saldar(slug: string, usuario: string, hasta: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(usuario) || Number.isNaN(Date.parse(hasta))) return { error: "No encontramos a esa persona." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No encontramos el club." };
  const { data, error } = await supabase.rpc("nevera_saldar", { p_club: clubId, p_usuario: usuario, p_hasta: hasta });
  if (error) return { error: mensajeDeError(error) };
  repasar(slug);
  return { ok: `Apuntado como pagado: ${enEuros(Number(data ?? 0))}.` };
}

/** La junta pone un producto nuevo o cambia uno (nombre, precio, cuántos hay y su foto). */
export async function guardarProducto(slug: string, id: string | null, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = String(datos.get("nombre") ?? "").trim();
  const precio = leerEuros(String(datos.get("precio") ?? ""));
  const quedanEscrito = String(datos.get("quedan") ?? "").trim();
  const quedan = quedanEscrito === "" ? null : Number(quedanEscrito);
  const codigo = String(datos.get("codigo") ?? "").trim() || null;
  if (codigo && !/^[0-9A-Za-z-]{4,32}$/.test(codigo)) return { error: "El código de barras, solo con números y letras (de 4 a 32)." };
  if (!nombre) return { error: "Ponle nombre (por ejemplo, «Cerveza»)." };
  if (precio === null || Number.isNaN(precio) || precio < 0 || precio > 1000) return { error: "Pon el precio en euros (por ejemplo, 1,50)." };
  if (quedan !== null && (!Number.isInteger(quedan) || quedan < 0 || quedan > 100000)) return { error: "¿Cuántos hay? Pon un número o déjalo vacío." };
  if (id && !ES_UUID.test(id)) return { error: "No encontramos ese producto." };

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No encontramos el club." };

  // Dos con el mismo nombre se confunden al tocar la nevera. Al cambiar uno, solo se mira si se le cambia el nombre.
  const { data: puestos } = await supabase.from("nevera_productos").select("id, nombre").eq("club_id", club.id);
  const igual = (texto: string) => texto.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
  const suNombre = puestos?.find((p) => p.id === id)?.nombre as string | undefined;
  if ((!suNombre || igual(suNombre) !== igual(nombre)) && puestos?.some((p) => p.id !== id && igual(p.nombre as string) === igual(nombre))) {
    return { error: `Ya hay un producto que se llama «${nombre}». Cambia ese (por ejemplo, cuántos hay) o ponle otro nombre.` };
  }

  let foto: string | undefined;
  const ficheros = ficherosDe(datos, "foto");
  if (ficheros.length) {
    const subida = await subirFotos(supabase, club.id as string, ficheros.slice(0, 1), "foto", `g.${sesion.user.id}.`);
    if ("error" in subida) return { error: subida.error };
    foto = subida.rutas[0];
  }
  // Al cambiar uno: la foto vieja se va si hay otra nueva o si se quitó (no viaja en «foto_conservar»).
  let anterior: string | null = null;
  if (id) {
    const { data: viejo } = await supabase.from("nevera_productos").select("foto").eq("id", id).maybeSingle();
    const vieja = (viejo?.foto as string | null) ?? null;
    if (vieja && (foto || !datos.getAll("foto_conservar").includes(vieja))) anterior = vieja;
  }
  const fila = { nombre, precio_centimos: Math.round(precio * 100), quedan, codigo, ...(foto ? { foto } : anterior ? { foto: null } : {}) };
  const { data, error } = id
    ? await supabase.from("nevera_productos").update(fila).eq("id", id).select("id")
    : await supabase.from("nevera_productos").insert({ club_id: club.id, ...fila }).select("id");
  if (error || !data?.length) {
    if (foto) await borrarFotos(supabase, [foto]);
    if (error?.code === "23505") return { error: "Ese código de barras ya lo tiene otro producto." };
    return { error: error ? mensajeDeError(error) : "Solo la junta cambia los productos." };
  }
  if (anterior) await borrarFotos(supabase, [anterior]);
  repasar(slug);
  return { ok: id ? "Guardado." : `Añadido a la nevera: «${nombre}».` };
}

export async function quitarProducto(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No encontramos ese producto." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("nevera_productos").delete().eq("id", id).select("foto");
  if (error) return { error: mensajeDeError(error) };
  const foto = data?.[0]?.foto as string | null | undefined;
  if (foto) await borrarFotos(supabase, [foto]);
  repasar(slug);
  return { ok: "Quitado de la nevera. Lo que se debía de él sigue apuntado." };
}
