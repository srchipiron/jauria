"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { crearCliente } from "@/lib/supabase/server";
import { CLASES_DE_APUNTE, TIPOS_DE_FECHA } from "@/lib/taller";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// «Mi taller» (migración 68). Todo es de quien lo apunta: la base de datos no deja ver ni tocar lo de otro.

const texto = (datos: FormData, campo: string, largo: number) => String(datos.get(campo) ?? "").trim().slice(0, largo);
const ES_DIA = /^\d{4}-\d{2}-\d{2}$/;

export async function apuntarMantenimiento(slug: string, motoId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(motoId)) return { error: "No se encuentra la moto." };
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

  const supabase = await crearCliente();
  const { error } = await supabase.from("taller_apuntes").insert({
    moto_id: motoId,
    fecha,
    clase: CLASES_DE_APUNTE.some((c) => c.clase === clase) ? clase : "otro",
    que,
    km,
    taller: texto(datos, "taller", 120) || null,
    coste,
    nota: texto(datos, "nota", 500) || null,
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/taller`, "layout");
  return { ok: "Apuntado en el cuaderno." };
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
  const { error } = await supabase.from("taller_fechas").insert({ moto_id: motoId, tipo, titulo, vence, nota: texto(datos, "nota", 300) || null });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Fecha guardada. Te avisaremos en el inicio y por correo cuando falte un mes." };
}

export async function quitarDelTaller(slug: string, que: "apunte" | "fecha", id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from(que === "apunte" ? "taller_apuntes" : "taller_fechas").delete().eq("id", id).select("id");
  if (error || !data?.length) return { error: error ? mensajeDeError(error) : "No se encuentra." };
  revalidatePath(`/c/${slug}`, "layout");
  return {};
}
