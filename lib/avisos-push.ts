import "server-only";
import webpush from "web-push";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

// Avisos con la app cerrada (v0.65.0, migración 115). La base de datos apunta a quién avisar (`private.empujes`) y
// llama a `/api/avisos/empujar`; aquí se saca la cola y se manda a cada móvil solo el club. El aviso no lleva texto:
// el móvil (public/sw.js) pregunta luego qué hay sin ver, con su sesión.

type Claves = { publica: string; privada: string };
let guardadas: Claves | null = null;

/** Las claves del servicio de avisos (VAPID). La primera vez se crean y se guardan en la caja fuerte de la base. */
export async function clavesDeAvisos(): Promise<Claves | null> {
  if (guardadas) return guardadas;
  const servicio = crearClienteDeServicio();
  if (!servicio) return null;
  const { data } = await servicio.rpc("claves_de_avisos");
  let claves = data as Claves | null;
  if (!claves?.publica) {
    const nuevas = webpush.generateVAPIDKeys();
    // Si otra llamada las ha creado a la vez, la base devuelve esas y no las nuevas.
    const { data: puestas, error } = await servicio.rpc("guardar_claves_de_avisos", { p_claves: { publica: nuevas.publicKey, privada: nuevas.privateKey } });
    if (error) return null;
    claves = puestas as Claves;
  }
  guardadas = claves;
  return claves;
}

/** Los servicios de avisos de los navegadores (Chrome, Firefox, iPhone y Edge). A ninguna otra dirección se manda nada. */
export const ES_SERVICIO_DE_AVISOS = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)\//i;

/** Manda un aviso y, si el servicio está ocupado o la red falla, lo intenta una vez más. */
async function mandarUno(...datos: Parameters<typeof webpush.sendNotification>) {
  try {
    return await webpush.sendNotification(...datos);
  } catch (fallo) {
    const codigo = (fallo as { statusCode?: number }).statusCode;
    if (codigo && codigo !== 429 && codigo < 500) throw fallo;
    await new Promise((r) => setTimeout(r, 1500));
    return webpush.sendNotification(...datos);
  }
}

type Empuje = { club: string; endpoint: string; p256dh: string; auth: string };

/** Manda lo que haya en la cola. Devuelve cuántos avisos han salido. */
export async function empujarPendientes(): Promise<number> {
  const servicio = crearClienteDeServicio();
  const claves = await clavesDeAvisos();
  if (!servicio || !claves) return 0;
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || "https://jauria.club";
  let mandados = 0;
  // Varias vueltas por si mientras tanto llegan más (la base saca como mucho 500 cada vez).
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    const { data, error } = await servicio.rpc("sacar_empujes");
    const cola = (data ?? []) as Empuje[];
    if (error || !cola.length) break;
    await Promise.all(
      cola.map(async (e) => {
        if (!ES_SERVICIO_DE_AVISOS.test(e.endpoint)) return;
        try {
          await mandarUno({ endpoint: e.endpoint, keys: { p256dh: e.p256dh, auth: e.auth } }, JSON.stringify({ club: e.club }), {
            vapidDetails: { subject: sitio, publicKey: claves.publica, privateKey: claves.privada },
            TTL: 6 * 3600,
            urgency: "normal",
            timeout: 5000,
            topic: e.club.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined,
          });
          mandados++;
        } catch (fallo) {
          const codigo = (fallo as { statusCode?: number }).statusCode;
          // 404/410: ese móvil ya no quiere avisos (los quitó o borró la app).
          if (codigo === 404 || codigo === 410) await servicio.rpc("quitar_suscripcion_avisos", { p_endpoint: e.endpoint });
          else console.warn("Aviso con la app cerrada sin mandar:", codigo ?? (fallo as Error).message);
        }
      }),
    );
  }
  return mandados;
}
