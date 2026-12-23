"use server";

import { revalidatePath } from "next/cache";
import { almacenListo, guardar, quitar } from "@/lib/almacen";
import { categoriaValida, TOPE_JUSTIFICANTE, tipoDeJustificante, type TipoMovimiento } from "@/lib/cuentas";
import { mensajeDeError } from "@/lib/errores";
import { isoAFechaLocal, leerEuros } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// Las cuentas del club. Quién puede (quien gestiona socios) lo decide la base de datos; el justificante no se enseña
// nunca con un enlace público: se descarga a través de la app.

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();

/** El justificante elegido: la foto (ya reducida en el móvil) o el PDF. */
function justificanteDe(datos: FormData): File | null {
  for (const campo of ["justificante", "justificante_pdf"]) {
    for (const valor of datos.getAll(campo)) if (valor instanceof File && valor.size) return valor;
  }
  return null;
}

/** Lee y comprueba el justificante. Devuelve un error para la persona o lo que hay que guardar. */
async function prepararJustificante(fichero: File, clubId: string) {
  if (fichero.size > TOPE_JUSTIFICANTE) return { error: "El justificante pesa más de 4 MB. Si es un PDF escaneado, escanéalo con menos calidad." };
  if (!almacenListo()) return { error: "Ahora mismo no se pueden subir justificantes. Avisa a la administración de Jauría." };
  const bytes = new Uint8Array(await fichero.arrayBuffer());
  const tipo = tipoDeJustificante(bytes.subarray(0, 8));
  if (!tipo) return { error: "Ese justificante no vale: sube una foto (JPG o PNG) o un PDF." };
  const extension = tipo === "application/pdf" ? "pdf" : tipo === "image/png" ? "png" : "jpg";
  return { bytes, tipo, ruta: `${clubId}/j.${crypto.randomUUID()}.${extension}` };
}

/** Lee y comprueba lo escrito en un apunte (nuevo o corregido). Devuelve lo que hay que guardar o el error. */
function leerApunte(datos: FormData) {
  const tipo: TipoMovimiento = datos.get("tipo") === "ingreso" ? "ingreso" : "gasto";
  const importe = leerEuros(texto(datos, "importe")) ?? Number.NaN;
  const concepto = texto(datos, "concepto").slice(0, 120);
  const categoria = texto(datos, "categoria") || "otros";
  const hoy = isoAFechaLocal(new Date().toISOString()).slice(0, 10);
  const fecha = texto(datos, "fecha") || hoy;
  if (!Number.isFinite(importe) || importe <= 0 || importe > 1000000) return { error: "El importe no parece correcto: escríbelo en euros, por ejemplo 40 o 312,50." };
  if (!concepto) return { error: tipo === "gasto" ? "Escribe en qué se ha gastado, por ejemplo «Comida de la salida de otoño»." : "Escribe de dónde viene, por ejemplo «Patrocinio del taller Motos Paco»." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha < "2000-01-01" || fecha > `${Number(hoy.slice(0, 4)) + 1}${hoy.slice(4)}`) return { error: "La fecha no parece correcta." };
  if (!categoriaValida(tipo, categoria)) return { error: "Elige de qué es." };
  return { apunte: { tipo, fecha, concepto, categoria, importe: Math.round(importe * 100) / 100 } };
}

export async function apuntarMovimiento(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const leido = leerApunte(datos);
  if ("error" in leido) return { error: leido.error };
  const { apunte } = leido;

  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No se encuentra el club." };
  const fichero = justificanteDe(datos);
  const preparado = fichero ? await prepararJustificante(fichero, club.id as string) : null;
  if (preparado && "error" in preparado) return { error: preparado.error };

  // Primero se apunta con la sesión de quien lo hace (si no puede, aquí se para) y después se guarda el fichero.
  const { data: fila, error } = await supabase
    .from("movimientos")
    .insert({
      club_id: club.id,
      ...apunte,
      justificante_ruta: preparado?.ruta ?? null,
      justificante_tipo: preparado?.tipo ?? null,
      justificante_bytes: preparado?.bytes.byteLength ?? null,
    })
    .select("id")
    .single();
  if (error || !fila) return { error: error ? mensajeDeError(error) : "No se ha podido apuntar." };
  if (preparado) {
    try {
      await guardar(preparado.ruta, preparado.bytes, preparado.tipo, "private, max-age=0, no-store");
    } catch {
      await supabase.rpc("quitar_justificante", { p_movimiento: fila.id });
      revalidatePath(`/c/${slug}/cuentas`);
      return { error: "Apuntado, pero el justificante no se ha podido guardar. Ponlo otra vez desde el apunte." };
    }
  }
  revalidatePath(`/c/${slug}/cuentas`);
  return { ok: apunte.tipo === "gasto" ? "Gasto apuntado." : "Ingreso apuntado." };
}

/** Corregir un apunte hecho a mano (el justificante, si lo tiene, se queda). */
export async function corregirMovimiento(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el apunte." };
  const leido = leerApunte(datos);
  if ("error" in leido) return { error: leido.error };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("movimientos").update(leido.apunte).eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No se encuentra el apunte: puede que alguien lo haya quitado." };
  revalidatePath(`/c/${slug}/cuentas`);
  return { ok: "Apunte corregido." };
}

/** Poner el justificante a un apunte que no lo tiene. */
export async function ponerJustificante(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el apunte." };
  const fichero = justificanteDe(datos);
  if (!fichero) return { error: "Elige la foto del ticket o el PDF de la factura." };
  const supabase = await crearCliente();
  const { data: apunte } = await supabase.from("movimientos").select("id, club_id, origen, justificante_tipo").eq("id", id).maybeSingle();
  if (!apunte) return { error: "No se encuentra el apunte." };
  if (apunte.origen !== "a_mano") return { error: "Lo que entra solo (cuotas e inscripciones) no lleva justificante." };
  if (apunte.justificante_tipo) return { error: "Ese apunte ya tiene justificante. Quítalo antes de poner otro." };
  const preparado = await prepararJustificante(fichero, apunte.club_id as string);
  if ("error" in preparado) return { error: preparado.error };
  const { error } = await supabase
    .from("movimientos")
    .update({ justificante_ruta: preparado.ruta, justificante_tipo: preparado.tipo, justificante_bytes: preparado.bytes.byteLength })
    .eq("id", id);
  if (error) return { error: mensajeDeError(error) };
  try {
    await guardar(preparado.ruta, preparado.bytes, preparado.tipo, "private, max-age=0, no-store");
  } catch {
    await supabase.rpc("quitar_justificante", { p_movimiento: id });
    return { error: "No se ha podido guardar el justificante. Inténtalo de nuevo en un momento." };
  }
  revalidatePath(`/c/${slug}/cuentas`);
  return { ok: "Justificante puesto." };
}

export async function quitarJustificante(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el apunte." };
  const supabase = await crearCliente();
  const { data: ruta, error } = await supabase.rpc("quitar_justificante", { p_movimiento: id });
  if (error) return { error: mensajeDeError(error) };
  if (ruta === null) return { error: "Solo la junta lleva las cuentas." };
  if (ruta) await quitar([ruta as string]);
  revalidatePath(`/c/${slug}/cuentas`);
  return { ok: "Justificante quitado." };
}

export async function quitarMovimiento(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el apunte." };
  const supabase = await crearCliente();
  const { data: ruta, error } = await supabase.rpc("quitar_movimiento", { p_movimiento: id });
  if (error) return { error: mensajeDeError(error) };
  if (ruta === null) return { error: "Solo la junta lleva las cuentas." };
  if (ruta) await quitar([ruta as string]);
  revalidatePath(`/c/${slug}/cuentas`);
  return { ok: "Apunte quitado." };
}
