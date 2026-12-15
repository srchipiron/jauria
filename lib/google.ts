import "server-only";

/**
 * ¿Está encendido «Entrar con Google» en el proyecto de Supabase? Lo enciende el dueño en Supabase (Authentication >
 * Sign In / Providers > Google) con la llave de Google: hasta entonces el botón no sale. Se pregunta como mucho cada
 * 5 minutos.
 */
export async function googleActivado(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !clave) return false;
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: clave }, next: { revalidate: 300 }, signal: AbortSignal.timeout(3000) });
    if (!r.ok) return false;
    const ajustes = (await r.json()) as { external?: { google?: boolean } };
    return ajustes.external?.google === true;
  } catch {
    return false;
  }
}

/** Galleta que dice que se fue a Google desde «Entrar» y a dónde volver después (10 minutos). */
export const GALLETA_GOOGLE = "jauria_google";
