import "server-only";
import { createHash } from "node:crypto";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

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

let clienteGuardado: { id: string | null; hasta: number } | null = null;

/**
 * El identificador del cliente de Google (no es secreto: va en cada enlace a Google). Hace falta para el botón propio
 * de Google en «Entrar», que deja la pantalla de Google a nombre de Jauría y no de la dirección de Supabase. Sale de
 * `NEXT_PUBLIC_GOOGLE_CLIENT_ID` o, si no está, de a dónde manda Supabase al pedir entrar con Google (así no hay que
 * copiarlo en ningún sitio). Se guarda una hora.
 */
export async function clienteDeGoogle(): Promise<string | null> {
  const puesto = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (puesto) return puesto;
  if (clienteGuardado && clienteGuardado.hasta > Date.now()) return clienteGuardado.id;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return null;
  let id: string | null = null;
  try {
    const r = await fetch(`${url}/auth/v1/authorize?provider=google`, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(3000) });
    const destino = r.headers.get("location");
    const valor = destino ? new URL(destino).searchParams.get("client_id") : null;
    id = valor && /^[\w.-]+\.apps\.googleusercontent\.com$/.test(valor) ? valor : null;
  } catch {
    id = null;
  }
  // Si falla, se vuelve a probar en 5 minutos.
  clienteGuardado = { id, hasta: Date.now() + (id ? 60 : 5) * 60 * 1000 };
  return id;
}

/**
 * ¿Es una cuenta del enlace abierto cuyo correo aún no se ha confirmado? Esa cuenta la pudo crear otra persona con un
 * correo ajeno: Google no entra en ella (entraría en la cuenta de otro). Sin la clave de servicio, por si acaso, tampoco.
 */
export async function correoSinConfirmar(usuarioId: string): Promise<boolean> {
  const servicio = crearClienteDeServicio();
  if (!servicio) return true;
  const { data, error } = await servicio.from("correo_verificado").select("verificado_en").eq("usuario_id", usuarioId).is("verificado_en", null).maybeSingle();
  return error ? true : !!data;
}

/**
 * Quién dice Google que es la persona, a partir de la prueba firmada que le ha dado al navegador. La comprueba Google
 * (`tokeninfo`: firma y caducidad) y aquí, que es para Jauría (nuestro cliente), que el correo está comprobado y que
 * lleva el nonce de esta vez. Hace falta para crear la cuenta antes de abrir la sesión (Supabase no crea cuentas
 * solas: el registro libre está apagado).
 */
export async function quienDiceGoogle(prueba: string, nonce: string): Promise<{ email: string; nombre: string } | null> {
  const cliente = await clienteDeGoogle();
  if (!cliente) return null;
  try {
    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(prueba)}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const d = (await r.json()) as Record<string, string | undefined>;
    const resumen = createHash("sha256").update(nonce).digest("hex");
    const buenEmisor = d.iss === "https://accounts.google.com" || d.iss === "accounts.google.com";
    if (d.aud !== cliente || !buenEmisor || d.email_verified !== "true" || !d.email || d.nonce !== resumen) return null;
    if (Number(d.exp ?? 0) * 1000 < Date.now()) return null;
    const email = d.email.toLowerCase();
    const nombre = (d.name || [d.given_name, d.family_name].filter(Boolean).join(" ") || email.split("@")[0] || "").trim().slice(0, 120);
    return { email, nombre };
  } catch {
    return null;
  }
}
