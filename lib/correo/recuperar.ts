import "server-only";
import { createClient } from "@supabase/supabase-js";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

/**
 * Pide a Supabase el correo de «He olvidado mi contraseña» (se llama con `after`, ya contestada la persona). Si falla al
 * mandarlo, prueba otra vez; si tampoco, queda apuntado y la administración se entera. Nunca lanza errores.
 */
export async function mandarRecuperacion(email: string, vuelta: string) {
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const pedir = async () => (await supabase.auth.resetPasswordForEmail(email, { redirectTo: vuelta })).error;
    const error = await pedir();
    // «Solo puedes pedirlo pasados N segundos»: el de antes ya va de camino. (El tope por hora de todo el sitio lleva
    // el mismo código, y ese sí hay que saberlo.)
    const vale = (e: typeof error) => !e || (e.status === 429 && /security purposes/i.test(e.message));
    if (vale(error)) return;
    if (error!.status !== 429) {
      await new Promise((r) => setTimeout(r, 2000));
      // Si a la segunda dice «espera», es que la primera sí salió (al fallar el envío, Supabase no la cuenta).
      if (vale(await pedir())) return;
    }
    console.error(`[correo] recuperar: ${error!.message}`);
    await crearClienteDeServicio()?.from("correos_enviados").insert({ tipo: "recuperar", email, estado: "error", detalle: error!.message.slice(0, 300) });
  } catch (e) {
    console.error(`[correo] recuperar: ${e instanceof Error ? e.message : String(e)}`);
  }
}
