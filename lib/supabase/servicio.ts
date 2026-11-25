import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * La clave de servicio tal como está guardada en el alojamiento, limpia de lo que se cuela al pegarla
 * (espacios, saltos de línea o comillas alrededor).
 */
function claveDeServicio() {
  const clave = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim().replace(/^["']+|["']+$/g, "").trim();
  return clave || null;
}

/**
 * Cómo es la clave, para el registro del servidor cuando algo falla: el tipo y la longitud, nunca la clave.
 * Una clave secreta nueva empieza por «sb_secret_»; una antigua es un JWT que empieza por «eyJ».
 */
export function formaDeLaClaveDeServicio() {
  const clave = claveDeServicio();
  if (!clave) return "sin clave";
  const tipo = clave.startsWith("sb_secret_") ? "sb_secret_" : clave.startsWith("sb_publishable_") ? "sb_publishable_ (¡es la pública!)" : clave.startsWith("eyJ") ? "JWT" : "desconocido";
  return `${tipo}, ${clave.length} caracteres${/[\s•…]/.test(clave) ? ", con espacios o puntos tapados" : ""}`;
}

/**
 * Cliente con la clave de servicio: se salta la RLS, así que NO se usa para leer ni escribir datos del club.
 * Solo sirve para lo que un visitante no puede hacer por sí mismo: crear la cuenta de alguien invitado
 * (el registro libre está apagado). Devuelve `null` si el sitio no tiene la clave configurada.
 */
export function crearClienteDeServicio() {
  const clave = claveDeServicio();
  if (!clave) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * ¿Es esta la contraseña de esta cuenta? Se comprueba entrando en una sesión aparte, que no toca la de quien pregunta
 * y se cierra al momento. Entrar con la sesión de verdad la sustituiría por una sin el segundo paso: la administración
 * lo perdía y, además, Supabase no deja cambiar la contraseña a quien tiene el segundo paso sin haberlo hecho.
 */
export async function contrasenaCorrecta(email: string, contrasena: string): Promise<boolean> {
  if (!contrasena) return false;
  const aparte = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await aparte.auth.signInWithPassword({ email, password: contrasena });
  if (error) return false;
  // Solo esta sesión de usar y tirar; las demás de la persona siguen abiertas.
  await aparte.auth.signOut({ scope: "local" });
  return true;
}
