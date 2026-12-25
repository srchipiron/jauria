"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mensajeDeError } from "@/lib/errores";
import { crearCliente } from "@/lib/supabase/server";
import { CLASES_DE_APUNTE, CLASES_DE_PAPEL, ES_TELEFONO_DE_ASISTENCIA, hoyPeninsular, kmDeLaMoto, PASOS_DEL_TALLER, sumarAnios, TIPOS_DE_FECHA, TOPE_PAPEL, type PasoDelTaller } from "@/lib/taller";
import { almacenListo, guardar, quitar } from "@/lib/almacen";
import { tipoDeFichero } from "@/lib/documentos";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";
import { leerEuros } from "@/lib/formato";

// «Mi taller» (migración 68). Todo es de quien lo apunta: la base de datos no deja ver ni tocar lo de otro.

const texto = (datos: FormData, campo: string, largo: number) => String(datos.get(campo) ?? "").trim().slice(0, largo);
const ES_DIA = /^\d{4}-\d{2}-\d{2}$/;

/** Unos kilómetros escritos como sea («38.000», «38000 km»): el número, null si está vacío, o NaN si no vale. */
function leerKm(datos: FormData, campo: string): number | null {
  const t = texto(datos, campo, 14).replace(/km/i, "").replace(/[.\s]/g, "");
  if (!t) return null;
  const km = Number(t);
  return Number.isInteger(km) && km >= 0 && km <= 2000000 ? km : NaN;
}

/** Los km que lleva la moto según su cuaderno. */
async function kmActuales(supabase: Awaited<ReturnType<typeof crearCliente>>, motoId: string) {
  const { data } = await supabase.from("taller_apuntes").select("km").eq("moto_id", motoId).not("km", "is", null).order("km", { ascending: false }).limit(1);
  return kmDeLaMoto((data ?? []) as { km: number | null }[]);
}

type DatosDeApunte = { fecha: string; clase: string; que: string; km: number | null; taller: string | null; coste: number | null; nota: string | null };

/** Lee y comprueba un apunte del cuaderno (el mismo para apuntarlo y para corregirlo). */
async function leerApunte(
  supabase: Awaited<ReturnType<typeof crearCliente>>,
  motoId: string,
  datos: FormData,
  sinContar?: string,
): Promise<{ error: string } | DatosDeApunte> {
  const que = texto(datos, "que", 160);
  if (!que) return { error: "Escribe qué se le hizo a la moto." };
  const fecha = texto(datos, "fecha", 10);
  if (!ES_DIA.test(fecha) || Number.isNaN(Date.parse(fecha))) return { error: "Pon el día en que se hizo." };
  if (fecha < "1950-01-01" || Date.parse(fecha) > Date.now() + 86400000) return { error: "Ese día no puede ser: revisa el año (el cuaderno es para lo ya hecho)." };
  const kmTexto = texto(datos, "km", 14).replace(/km/i, "").replace(/[.\s]/g, "");
  const km = kmTexto ? Number(kmTexto) : null;
  if (km !== null && (!Number.isInteger(km) || km < 0 || km > 2000000)) return { error: "Los kilómetros tienen que ser un número, sin letras." };
  // «1.200» y «1.200,50» son mil doscientos (el punto separa los miles); «89,50» y «89.5» son ochenta y nueve y pico.
  const coste = leerEuros(texto(datos, "coste", 12));
  if (coste !== null && (!Number.isFinite(coste) || coste < 0 || coste > 100000)) return { error: "Lo que costó tiene que ser un número (por ejemplo, 89,50)." };
  const clase = texto(datos, "clase", 20);

  // Menos kilómetros que un apunte anterior: casi seguro una errata (un cero de menos). Se avisa, salvo que se confirme.
  if (km !== null && texto(datos, "km_seguro", 2) !== "si") {
    let consulta = supabase.from("taller_apuntes").select("km, fecha").eq("moto_id", motoId).not("km", "is", null).lte("fecha", fecha);
    if (sinContar) consulta = consulta.neq("id", sinContar);
    const { data: antes } = await consulta.order("fecha", { ascending: false }).order("km", { ascending: false }).limit(1);
    const ultimo = (antes?.[0]?.km as number | undefined) ?? null;
    if (ultimo !== null && km < ultimo) {
      return { error: `Tenías apuntados ${ultimo.toLocaleString("es-ES")} km antes de esa fecha y ahora pones ${km.toLocaleString("es-ES")}. Revisa la cifra; si está bien (por ejemplo, cambiaste el cuentakilómetros), marca «La cifra está bien» y vuelve a guardar.` };
    }
  }
  return {
    fecha,
    clase: clase === "km" || CLASES_DE_APUNTE.some((c) => c.clase === clase) ? clase : "otro",
    que,
    km,
    taller: texto(datos, "taller", 120) || null,
    coste,
    nota: texto(datos, "nota", 500) || null,
  };
}

export async function apuntarMantenimiento(slug: string, motoId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(motoId)) return { error: "No se encuentra la moto." };
  const supabase = await crearCliente();
  const leido = await leerApunte(supabase, motoId, datos);
  if ("error" in leido) return leido;
  const { error } = await supabase.from("taller_apuntes").insert({ moto_id: motoId, ...leido });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/taller`, "layout");
  return { ok: "Apuntado en el cuaderno." };
}

/** Corregir un apunte del cuaderno (antes había que borrarlo y apuntarlo otra vez). */
export async function corregirApunte(slug: string, motoId: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(motoId) || !ES_UUID.test(id)) return { error: "No se encuentra el apunte." };
  const supabase = await crearCliente();
  const leido = await leerApunte(supabase, motoId, datos, id);
  if ("error" in leido) return leido;
  const { data, error } = await supabase.from("taller_apuntes").update(leido).eq("id", id).eq("moto_id", motoId).select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra el apunte." };
  revalidatePath(`/c/${slug}/taller`, "layout");
  redirect(`/c/${slug}/taller/${motoId}`);
}

export async function ponerFecha(slug: string, motoId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(motoId)) return { error: "No se encuentra la moto." };
  const tipo = texto(datos, "tipo", 20);
  if (!TIPOS_DE_FECHA.some((t) => t.tipo === tipo)) return { error: "Elige de qué es la fecha: ITV, seguro…" };
  const vence = texto(datos, "vence", 10);
  if (!ES_DIA.test(vence) || Number.isNaN(Date.parse(vence))) return { error: "Pon el día en que vence." };
  if (vence < "2000-01-01" || Date.parse(vence) > Date.now() + 15 * 365 * 86400000) return { error: "Esa fecha no puede ser: revisa el año." };
  const titulo = texto(datos, "titulo", 80) || null;
  if (tipo === "otro" && !titulo) return { error: "Di de qué es esa fecha (por ejemplo, «Cambio de ruedas»)." };
  // El teléfono de asistencia en carretera, solo en el seguro (en lo demás se ignora).
  const telefono = tipo === "seguro" ? texto(datos, "telefono", 24) || null : null;
  if (telefono && !ES_TELEFONO_DE_ASISTENCIA.test(telefono)) return { error: "El teléfono de asistencia, solo con cifras (por ejemplo, 900 123 456)." };

  const supabase = await crearCliente();
  // Una sola ITV, un solo seguro… por moto: la vieja se renueva con «Hecha: renovar», no se apunta otra.
  if (tipo !== "otro") {
    const { data: ya } = await supabase.from("taller_fechas").select("id").eq("moto_id", motoId).eq("tipo", tipo).limit(1);
    if (ya?.length) {
      return { error: "Esta moto ya tiene apuntada esa fecha. Cuando la pases, pulsa «Hecha: renovar» en ella; si la apuntaste mal, quítala y ponla de nuevo." };
    }
  }
  const venceKm = leerKm(datos, "vence_km");
  const cadaKm = leerKm(datos, "cada_km");
  if (Number.isNaN(venceKm) || Number.isNaN(cadaKm)) return { error: "Los kilómetros tienen que ser un número, sin letras." };
  if (cadaKm !== null && (cadaKm < 100 || cadaKm > 200000)) return { error: "«Cada cuántos km» va de 100 a 200.000." };
  // Si dice cada cuántos km pero no a cuántos vence, se cuenta desde los km que lleva ahora.
  let vence_km = venceKm;
  if (vence_km === null && cadaKm !== null) {
    const ahora = await kmActuales(supabase, motoId);
    if (ahora === null) return { error: "Para avisarte cada tantos km, di también a cuántos km toca la próxima (o apunta antes los km de la moto)." };
    vence_km = ahora + cadaKm;
  }
  if (vence_km !== null && vence_km < 1) return { error: "Los kilómetros tienen que ser más de cero." };
  const { error } = await supabase.from("taller_fechas").insert({ moto_id: motoId, tipo, titulo, vence, nota: texto(datos, "nota", 300) || null, vence_km, cada_km: cadaKm, telefono });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  // Si ya ha vencido no tiene sentido prometer un aviso «un mes antes».
  if (vence < hoyPeninsular()) {
    return { ok: "Fecha guardada. Ojo: ya ha vencido. Cuando la renueves, pulsa «Hecha: renovar» en ella y te avisaremos de la siguiente." };
  }
  return { ok: "Fecha guardada. Te avisaremos en el inicio y por correo cuando falte un mes." };
}

/** El carné de conducir (migración 113): uno por persona, sin moto. Si ya lo tenía, se cambia la fecha. */
export async function ponerCarne(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const vence = texto(datos, "vence", 10);
  if (!ES_DIA.test(vence) || Number.isNaN(Date.parse(vence))) return { error: "Pon el día en que caduca el carné." };
  if (vence < "2000-01-01" || Date.parse(vence) > Date.now() + 16 * 365 * 86400000) return { error: "Esa fecha no puede ser: revisa el año." };
  const supabase = await crearCliente();
  const { data: ya } = await supabase.from("taller_fechas").select("id").eq("tipo", "carne").maybeSingle();
  const { error } = ya
    ? await supabase.from("taller_fechas").update({ vence }).eq("id", ya.id)
    : await supabase.from("taller_fechas").insert({ moto_id: null, tipo: "carne", vence });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  if (vence < hoyPeninsular()) return { ok: "Guardado. Ojo: ya ha caducado. Cuando lo renueves, pon la fecha nueva." };
  return { ok: "Guardado. Te avisaremos en el inicio y por correo un mes antes de que caduque." };
}

/** Una de las tres preguntas de `/taller/empezar`: guarda la fecha y lleva a la siguiente. */
export async function guardarPasoDelTaller(slug: string, motoId: string, paso: PasoDelTaller, previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const donde = PASOS_DEL_TALLER.indexOf(paso);
  if (donde < 0 || !ES_UUID.test(motoId)) return { error: "No se encuentra." };
  datos.set("tipo", paso);
  const estado = paso === "carne" ? await ponerCarne(slug, previo, datos) : await ponerFecha(slug, motoId, previo, datos);
  if (!estado?.ok) return estado;
  redirect(`/c/${slug}/taller/empezar?moto=${motoId}&paso=${PASOS_DEL_TALLER[donde + 1] ?? "listo"}`);
}

/** Poner, cambiar o quitar (vacío) el teléfono de asistencia en carretera de un seguro ya apuntado. */
export async function ponerTelefonoDeAsistencia(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra." };
  const telefono = texto(datos, "telefono", 24) || null;
  if (telefono && !ES_TELEFONO_DE_ASISTENCIA.test(telefono)) return { error: "Solo con cifras (por ejemplo, 900 123 456)." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("taller_fechas").update({ telefono }).eq("id", id).eq("tipo", "seguro").select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: telefono ? "Guardado: te sale en «Tengo un problema en ruta»." : "Teléfono quitado." };
}

/** «Hecha: renovar»: la ITV, el seguro o lo que sea ya se ha pasado o pagado, y la fecha salta al año que toca
 *  (1 año, o 2 para la ITV de una moto con más de 4 años). Desde la fecha que tenía; si venció hace tiempo, desde hoy. */
export async function renovarFecha(slug: string, id: string, anios: number, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id) || ![1, 2].includes(anios)) return { error: "No se encuentra." };
  const supabase = await crearCliente();
  const { data: fila } = await supabase.from("taller_fechas").select("vence, moto_id, vence_km, cada_km").eq("id", id).maybeSingle();
  if (!fila) return { error: "No se encuentra." };
  const hoy = hoyPeninsular();
  const base = (fila.vence as string) < hoy ? hoy : (fila.vence as string);
  const vence = sumarAnios(base, anios);
  // Por km: si se repite cada tantos, la próxima es desde los km de ahora (o desde la anterior si no se sabe); si no, se quita.
  const cada = fila.cada_km as number | null;
  const ahora = cada !== null && fila.moto_id ? await kmActuales(supabase, fila.moto_id as string) : null;
  const vence_km = cada !== null ? Math.min(2000000, (ahora ?? (fila.vence_km as number | null) ?? 0) + cada) : null;
  const { data, error } = await supabase.from("taller_fechas").update({ vence, vence_km }).eq("id", id).select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra." };
  revalidatePath(`/c/${slug}`, "layout");
  const dia = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${vence}T00:00:00Z`));
  return { ok: vence_km !== null ? `Renovada: hasta el ${dia} o los ${vence_km.toLocaleString("es-ES")} km.` : `Renovada hasta el ${dia}.` };
}

export async function quitarDelTaller(slug: string, que: "apunte" | "fecha", id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from(que === "apunte" ? "taller_apuntes" : "taller_fechas").delete().eq("id", id).select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra." };
  revalidatePath(`/c/${slug}`, "layout");
  return {};
}

/** «Kilómetros de hoy»: un apunte rápido con los km que marca la moto (para los avisos por km). */
export async function apuntarKm(slug: string, motoId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(motoId)) return { error: "No se encuentra la moto." };
  const km = leerKm(datos, "km");
  if (km === null || Number.isNaN(km) || km < 1) return { error: "Escribe los kilómetros que marca la moto, solo el número." };
  const supabase = await crearCliente();
  const antes = await kmActuales(supabase, motoId);
  if (antes !== null && km < antes && texto(datos, "km_seguro", 2) !== "si") {
    return { error: `Tenías apuntados ${antes.toLocaleString("es-ES")} km y ahora pones ${km.toLocaleString("es-ES")}. Revisa la cifra; si está bien, marca «La cifra está bien» y vuelve a guardar.` };
  }
  const { error } = await supabase.from("taller_apuntes").insert({ moto_id: motoId, fecha: hoyPeninsular(), clase: "km", que: "Kilómetros", km });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: `Apuntados: ${km.toLocaleString("es-ES")} km.` };
}

/**
 * Sube un papel de la moto (póliza, permiso de circulación…): PDF o foto. Se registra primero con la sesión de quien
 * sube (la base de datos comprueba que la moto es suya) y después se guarda el fichero, sin caché pública.
 */
export async function subirPapel(slug: string, motoId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(motoId)) return { error: "No se encuentra la moto." };
  const fichero = datos.get("fichero");
  if (!(fichero instanceof File) || !fichero.size) return { error: "Elige el fichero o hazle una foto al papel." };
  if (fichero.size > TOPE_PAPEL) return { error: "El fichero pesa más de 4 MB. Si es un PDF escaneado, prueba a escanearlo con menos calidad." };
  const clase = CLASES_DE_PAPEL.find((c) => c.clase === datos.get("clase"))?.clase;
  if (!clase) return { error: "Elige qué papel es." };
  if (!almacenListo()) return { error: "Ahora mismo no se pueden subir ficheros. Avisa a la administración de Jauría." };
  const bytes = new Uint8Array(await fichero.arrayBuffer());
  const tipo = tipoDeFichero(fichero.name, bytes.subarray(0, 8));
  if (tipo !== "application/pdf" && tipo !== "image/jpeg" && tipo !== "image/png") return { error: "Ese fichero no vale: sube un PDF o una foto (JPG o PNG)." };

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const extension = tipo === "application/pdf" ? "pdf" : tipo === "image/png" ? "png" : "jpg";
  const ruta = `u/${sesion.user.id}/p.${crypto.randomUUID()}.${extension}`;
  const nombre = fichero.name.replace(/[\\/\r\n"]/g, "").slice(-160) || `papel.${extension}`;
  const { data: fila, error } = await supabase
    .from("taller_papeles")
    .insert({ moto_id: motoId, clase, titulo: texto(datos, "titulo", 80) || null, ruta, nombre_fichero: nombre, tipo, bytes: bytes.byteLength })
    .select("id")
    .single();
  if (error || !fila) return { error: error ? mensajeDeError(error) : "No se ha podido subir el papel." };
  try {
    await guardar(ruta, bytes, tipo, "private, max-age=0, no-store");
  } catch {
    await supabase.rpc("quitar_papel", { p_papel: fila.id });
    return { error: "No se ha podido guardar el fichero. Inténtalo de nuevo en un momento." };
  }
  revalidatePath(`/c/${slug}/taller/${motoId}`);
  return { ok: "Papel guardado." };
}

/** Quita un papel: su registro (solo el dueño puede) y después su fichero. */
export async function quitarPapel(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el papel." };
  const supabase = await crearCliente();
  const { data: ruta, error } = await supabase.rpc("quitar_papel", { p_papel: id });
  if (error) return { error: mensajeDeError(error) };
  if (!ruta) return { error: "No se encuentra el papel." };
  await quitar([ruta as string]);
  revalidatePath(`/c/${slug}`, "layout");
  return {};
}
