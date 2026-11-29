"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mensajeDeError } from "@/lib/errores";
import { crearCliente } from "@/lib/supabase/server";
import { CLASES_DE_APUNTE, hoyPeninsular, sumarAnios, TIPOS_DE_FECHA } from "@/lib/taller";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// «Mi taller» (migración 68). Todo es de quien lo apunta: la base de datos no deja ver ni tocar lo de otro.

const texto = (datos: FormData, campo: string, largo: number) => String(datos.get(campo) ?? "").trim().slice(0, largo);
const ES_DIA = /^\d{4}-\d{2}-\d{2}$/;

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
  const escrito = texto(datos, "coste", 12).replace(/[€\s]/g, "");
  const costeTexto = escrito.includes(",") ? escrito.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(escrito) ? escrito.replace(/\./g, "") : escrito;
  const coste = costeTexto ? Number(costeTexto) : null;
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
    clase: CLASES_DE_APUNTE.some((c) => c.clase === clase) ? clase : "otro",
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

  const supabase = await crearCliente();
  // Una sola ITV, un solo seguro… por moto: la vieja se renueva con «Hecha: renovar», no se apunta otra.
  if (tipo !== "otro") {
    const { data: ya } = await supabase.from("taller_fechas").select("id").eq("moto_id", motoId).eq("tipo", tipo).limit(1);
    if (ya?.length) {
      return { error: "Esta moto ya tiene apuntada esa fecha. Cuando la pases, pulsa «Hecha: renovar» en ella; si la apuntaste mal, quítala y ponla de nuevo." };
    }
  }
  const { error } = await supabase.from("taller_fechas").insert({ moto_id: motoId, tipo, titulo, vence, nota: texto(datos, "nota", 300) || null });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Fecha guardada. Te avisaremos en el inicio y por correo cuando falte un mes." };
}

/** «Hecha: renovar»: la ITV, el seguro o lo que sea ya se ha pasado o pagado, y la fecha salta al año que toca
 *  (1 año, o 2 para la ITV de una moto con más de 4 años). Desde la fecha que tenía; si venció hace tiempo, desde hoy. */
export async function renovarFecha(slug: string, id: string, anios: number, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id) || ![1, 2].includes(anios)) return { error: "No se encuentra." };
  const supabase = await crearCliente();
  const { data: fila } = await supabase.from("taller_fechas").select("vence").eq("id", id).maybeSingle();
  if (!fila) return { error: "No se encuentra." };
  const hoy = hoyPeninsular();
  const base = (fila.vence as string) < hoy ? hoy : (fila.vence as string);
  const vence = sumarAnios(base, anios);
  const { data, error } = await supabase.from("taller_fechas").update({ vence }).eq("id", id).select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: `Renovada hasta el ${new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${vence}T00:00:00Z`))}.` };
}

export async function quitarDelTaller(slug: string, que: "apunte" | "fecha", id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from(que === "apunte" ? "taller_apuntes" : "taller_fechas").delete().eq("id", id).select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra." };
  revalidatePath(`/c/${slug}`, "layout");
  return {};
}
