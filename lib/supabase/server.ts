import "server-only";
import { createServerClient } from "@supabase/ssr";
import { OPCIONES_COOKIE } from "@/lib/supabase/cookies";
import { cookies } from "next/headers";

/** Cliente de Supabase con la sesión del visitante (o sin sesión). La RLS decide qué ve. */
export async function crearCliente() {
  const almacen = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: OPCIONES_COOKIE,
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options);
        } catch {
          // Desde una página (no una acción) no se pueden escribir cookies: ya las renueva el middleware.
        }
      },
    },
  });
}
