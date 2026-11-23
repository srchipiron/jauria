import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente con la clave de servicio: se salta la RLS, así que NO se usa para leer ni escribir datos del club.
 * Solo sirve para lo que un visitante no puede hacer por sí mismo: crear la cuenta de alguien invitado
 * (el registro libre está apagado). Devuelve `null` si el sitio no tiene la clave configurada.
 */
export function crearClienteDeServicio() {
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!clave) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
