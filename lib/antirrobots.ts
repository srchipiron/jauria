// Control antirrobots (Cloudflare Turnstile) en los formularios públicos: «Quiero unirme» y «Crea tu club o grupo».
// Solo servidor. Variables: `NEXT_PUBLIC_TURNSTILE_SITEKEY` (la ve la pantalla) y `TURNSTILE_SECRET` (solo servidor).
// Sin `TURNSTILE_SECRET` no se comprueba nada (en el ordenador de desarrollo y en las comprobaciones de GitHub).
// Cloudflare tiene claves de prueba que siempre pasan: 1x00000000000000000000AA / 1x0000000000000000000000000000000AA.

const VERIFICAR = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** true si el formulario lo ha mandado una persona (o si el control está apagado). Nunca lanza errores. */
export async function esUnaPersona(datos: FormData): Promise<boolean> {
  const secreto = process.env.TURNSTILE_SECRET;
  if (!secreto) return true;
  const respuesta = datos.get("cf-turnstile-response");
  if (typeof respuesta !== "string" || !respuesta || respuesta.length > 2048) return false;
  try {
    const cuerpo = new URLSearchParams({ secret: secreto, response: respuesta });
    const r = await fetch(VERIFICAR, { method: "POST", body: cuerpo, signal: AbortSignal.timeout(8000) });
    const datosCf = (await r.json()) as { success?: boolean };
    return datosCf.success === true;
  } catch {
    // Si Cloudflare no contesta, mejor dejar pasar a una persona que perderla: siguen el campo trampa y los frenos.
    return true;
  }
}

export const MENSAJE_ANTIRROBOTS = "No hemos podido comprobar que no eres un robot. Espera a que salga la marca verde y vuelve a enviarlo.";
