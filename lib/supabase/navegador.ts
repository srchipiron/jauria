import { createBrowserClient } from "@supabase/ssr";

/**
 * Cliente de Supabase en el navegador. Solo para lo que tiene que ocurrir en el propio móvil:
 * la verificación en dos pasos de la administración. Comparte la sesión (cookies) con el servidor.
 */
export function crearClienteNavegador() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
