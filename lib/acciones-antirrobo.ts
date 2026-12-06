"use server";

import { revalidatePath } from "next/cache";
import { mensajeDeError } from "@/lib/errores";
import { esTelefono, TELEFONO_MAL } from "@/lib/formato";
import { hoyPeninsular } from "@/lib/taller";
import { direccionDelSitio, usuarioActual } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// La ficha antirrobo de una moto y el cartel de «moto robada» (migración 118). Solo el dueño; la base de datos lo
// comprueba (JAU125).

const texto = (datos: FormData, campo: string, largo: number) => String(datos.get(campo) ?? "").trim().slice(0, largo);

export async function guardarFichaAntirrobo(slug: string, motoId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(motoId)) return { error: "No se encuentra la moto." };
  const supabase = await crearCliente();
  const { error } = await supabase.from("motos_antirrobo").upsert(
    {
      moto_id: motoId,
      bastidor: texto(datos, "bastidor", 30) || null,
      color: texto(datos, "color", 40) || null,
      senas: texto(datos, "senas", 300) || null,
    },
    { onConflict: "moto_id" },
  );
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/taller/${motoId}`);
  return { ok: "Ficha guardada. Si un día te la roban, el cartel sale con un toque." };
}

/** «Me la han robado»: activa el cartel y, si se quiere, lo cuenta en el chat de los clubes de la persona. */
export async function marcarRobada(slug: string, motoId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(motoId)) return { error: "No se encuentra la moto." };
  const hoy = hoyPeninsular();
  const fecha = texto(datos, "robada_en", 10) || hoy;
  const donde = texto(datos, "robada_donde", 120);
  const contacto = texto(datos, "contacto", 30);
  const aviso = texto(datos, "aviso", 300);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > hoy) return { error: "La fecha no parece correcta." };
  if (!donde) return { error: "Di dónde estaba: la calle y el pueblo, para que se busque por la zona." };
  if (!contacto || !esTelefono(contacto)) return { error: contacto ? TELEFONO_MAL : "Pon un teléfono para que te avisen si la ven." };

  const supabase = await crearCliente();
  const { data: fila, error } = await supabase
    .from("motos_antirrobo")
    .upsert({ moto_id: motoId, robada_en: fecha, robada_donde: donde, contacto, aviso: aviso || null }, { onConflict: "moto_id" })
    .select("cartel")
    .single();
  if (error || !fila) return { error: error ? mensajeDeError(error) : "No se ha podido guardar." };

  let avisados = 0;
  if (datos.get("avisar") === "on") {
    const yo = await usuarioActual();
    const [{ data: moto }, { data: clubes }, sitio] = await Promise.all([
      supabase.from("motos").select("nombre").eq("id", motoId).maybeSingle(),
      supabase.from("miembros").select("club_id").eq("usuario_id", yo?.id ?? "").eq("activo", true),
      direccionDelSitio(),
    ]);
    const enlace = `${sitio}/robada/${fila.cartel as string}`;
    const mensaje = `🚨 Me han robado la moto${moto?.nombre ? `: ${moto.nombre}` : ""}. Fue en ${donde}. Si la veis, llamadme al ${contacto}. Compartid el cartel, por favor: ${enlace}`;
    for (const { club_id } of (clubes ?? []) as { club_id: string }[]) {
      const { error: errorChat } = await supabase.from("chat_mensajes").insert({ club_id, canal: "general", texto: mensaje });
      if (!errorChat) avisados++;
    }
  }
  revalidatePath(`/c/${slug}/taller/${motoId}`);
  return {
    ok: avisados
      ? `Cartel listo y avisado en ${avisados === 1 ? "el chat de tu club" : `los chats de tus ${avisados} clubes`}. Pásalo por WhatsApp y denuncia el robo en la Guardia Civil o la Policía.`
      : "Cartel listo. Pásalo por WhatsApp y denuncia el robo en la Guardia Civil o la Policía.",
  };
}

export async function marcarRecuperada(slug: string, motoId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(motoId)) return { error: "No se encuentra la moto." };
  const supabase = await crearCliente();
  const { error } = await supabase.from("motos_antirrobo").update({ robada_en: null }).eq("moto_id", motoId);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/taller/${motoId}`);
  return { ok: "¡Qué alegría! El cartel ya no se ve. Si avisaste en el chat, cuéntalo allí." };
}
