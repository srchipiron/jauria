import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { mandar } from "./reintento";
import { correoHtml, correoTexto, type Correo } from "./diseno";

// Manda correos desde la app por SMTP: en local, al buzón de pruebas del Supabase de Jauría (127.0.0.1:56325, se ven
// en http://127.0.0.1:56324); en la nube, por Brevo (smtp-relay.brevo.com:587, la misma clave SMTP que usa Supabase).
//
// Variables (servidor): CORREO_SMTP_HOST, CORREO_SMTP_PUERTO, CORREO_SMTP_USUARIO, CORREO_SMTP_CLAVE y
// CORREO_REMITENTE («Jauría <no-responder@jauria.club>») y CORREO_RESPONDER (a quién van las respuestas: hola@jauria.club). Sin CORREO_SMTP_HOST no se manda nada (se anota «omitido»).
//
// Cada correo se anota en `correos_enviados`: el mismo (tipo + referencia + email) no se manda dos veces, y no se pasa
// del tope del día (Brevo gratis da 300; se deja margen para los de la cuenta, que manda Supabase).
// Nunca lanza errores: un correo que falla no puede romper lo que estaba haciendo la persona.

export const TOPE_DIARIO = Number(process.env.CORREO_TOPE_DIARIO ?? 220);
/** Los que van a mucha gente a la vez. Paran en `TOPE_DIARIO`; los demás (altas, invitaciones, cambios de una salida…)
 *  tienen 50 más: así una salida nueva de un club grande no deja sin su correo a quien se está dando de alta. */
const A_MUCHOS = new Set(["salida_nueva", "resumen", "arranque", "sin_salida"]);
/** «Hay correos que no han salido»: uno al día y pasa del tope (si no, el del tope no podría avisar de sí mismo). */
const SIN_TOPE = new Set(["admin_correo"]);
/** Los que alguien está esperando: si no se puede mirar cuántos van, salen igual. */
const ESPERADOS = new Set(["invitacion", "confirmar_alta", "confirmar_correo"]);

let transporte: Transporter | null = null;
function elTransporte() {
  const host = process.env.CORREO_SMTP_HOST;
  if (!host) return null;
  if (!transporte) {
    const puerto = Number(process.env.CORREO_SMTP_PUERTO ?? 587);
    const usuario = process.env.CORREO_SMTP_USUARIO;
    transporte = nodemailer.createTransport({
      host,
      port: puerto,
      secure: puerto === 465,
      // Sin esto, un servidor que no contesta deja esperando dos minutos a quien está dándose de alta.
      dnsTimeout: 5_000,
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 45_000,
      auth: usuario ? { user: usuario, pass: process.env.CORREO_SMTP_CLAVE ?? "" } : undefined,
      // En local el buzón de pruebas no tiene certificado.
      tls: host === "127.0.0.1" || host === "localhost" ? { rejectUnauthorized: false } : undefined,
    });
  }
  return transporte;
}

/** La dirección del sitio para los enlaces de los correos (sin barra al final). */
export function sitioDeCorreos(desde?: string) {
  const fija = process.env.NEXT_PUBLIC_SITE_URL ?? desde;
  if (fija) return fija.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3002";
}

export type Envio = {
  para: string;
  asunto: string;
  correo: Correo;
  /** Qué correo es (`invitacion`, `salida_nueva`…) y de qué (id de la salida…): con el email, no se repite. */
  tipo: string;
  ref?: string;
  usuarioId?: string | null;
  /** Enlace para darse de baja en un toque (cabecera List-Unsubscribe: Gmail y el iPhone enseñan «Darse de baja»). */
  bajaDirecta?: string;
};

/** Dominios que no existen (los de las cuentas inventadas de pruebas): mandarles correo solo da rebotes, y muchos
 *  rebotes hacen que Brevo deje de entregar también los de verdad. */
export function esDireccionInventada(email: string) {
  const dominio = email.split("@")[1] ?? "";
  return /(^|\.)(test|example|invalid|localhost|local)$/.test(dominio) || /(^|\.)example\.(com|org|net)$/.test(dominio);
}

export type Resultado = "enviado" | "error" | "omitido";

export async function enviarCorreo(e: Envio): Promise<Resultado> {
  const servicio = crearClienteDeServicio();
  const email = e.para.trim().toLowerCase();
  const anotar = async (estado: Resultado, detalle?: string) => {
    if (!servicio) return;
    const fila = { tipo: e.tipo, ref: e.ref ?? null, usuario_id: e.usuarioId ?? null, email, estado, detalle: detalle?.slice(0, 300) ?? null };
    const { error } = await servicio.from("correos_enviados").insert(fila);
    if (!error) return;
    // Sin apuntar, mañana saldría otra vez: se prueba una vez más y, si no, que quede en el registro.
    const { error: otraVez } = await servicio.from("correos_enviados").insert(fila);
    if (otraVez) console.error(`[correo] ${e.tipo} (${estado}) sin apuntar: ${otraVez.message}`);
  };
  try {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "omitido";
    // En local el buzón de pruebas lo recoge todo; fuera, a una dirección inventada no se manda nada.
    const host = process.env.CORREO_SMTP_HOST;
    if (esDireccionInventada(email) && host !== "127.0.0.1" && host !== "localhost") return "omitido";
    if (servicio) {
      const repetidos = servicio.from("correos_enviados").select("id", { count: "exact", head: true })
        .eq("tipo", e.tipo).eq("email", email).eq("estado", "enviado");
      const [{ count: repetido, error: sinRepetidos }, { count: hoy, error: sinHoy }] = await Promise.all([
        e.ref ? repetidos.eq("ref", e.ref) : repetidos.is("ref", null),
        servicio.from("correos_enviados").select("id", { count: "exact", head: true })
          .eq("estado", "enviado").gte("creado_en", new Date(Date.now() - 24 * 3600_000).toISOString()),
      ]);
      // Sin saber si ya salió o cuántos van hoy, mejor no mandarlo que repetirlo o pasarse.
      if ((sinRepetidos || sinHoy) && !ESPERADOS.has(e.tipo)) {
        await anotar("error", "no se ha podido mirar si ya había salido");
        return "error";
      }
      if ((repetido ?? 0) > 0) return "omitido";
      if (!SIN_TOPE.has(e.tipo) && (hoy ?? 0) >= TOPE_DIARIO + (A_MUCHOS.has(e.tipo) ? 0 : 50)) {
        await anotar("omitido", "tope diario");
        return "omitido";
      }
    }
    const t = elTransporte();
    if (!t) {
      await anotar("omitido", "sin servidor de correo");
      return "omitido";
    }
    await mandar(t, {
      from: process.env.CORREO_REMITENTE ?? "Jauría <no-responder@jauria.club>",
      // Quien responde a un correo de la app escribe a la única dirección que se atiende (si no, se perdía).
      replyTo: process.env.CORREO_RESPONDER ?? "hola@jauria.club",
      to: email,
      subject: e.asunto,
      html: correoHtml(e.correo),
      text: correoTexto(e.correo),
      headers: e.bajaDirecta
        ? { "List-Unsubscribe": `<${e.bajaDirecta}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
        : undefined,
    });
    await anotar("enviado");
    return "enviado";
  } catch (error) {
    const texto = error instanceof Error ? error.message : String(error);
    console.error(`[correo] ${e.tipo}: ${texto}`);
    await anotar("error", texto).catch(() => undefined);
    return "error";
  }
}
