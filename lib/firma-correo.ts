import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// La firma que llevan los enlaces de invitación que van por correo: quien la trae ha abierto ese correo, así que la
// dirección es suya. El enlace a secas (el del QR o el de WhatsApp) no la lleva, y su correo se confirma aparte.

/** Firma de «este enlace se mandó a esta dirección». Vacía si el sitio no tiene la clave de servicio. */
export function firmaDelCorreo(token: string, email: string): string {
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!clave) return "";
  return createHmac("sha256", clave).update(`correo:${token}:${email.trim().toLowerCase()}`).digest("hex").slice(0, 32);
}

export function firmaDelCorreoVale(token: string, email: string, firma: string | null): boolean {
  const buena = firmaDelCorreo(token, email);
  if (!buena || !firma || firma.length !== buena.length || !/^[0-9a-f]+$/.test(firma)) return false;
  return timingSafeEqual(Buffer.from(buena), Buffer.from(firma));
}
