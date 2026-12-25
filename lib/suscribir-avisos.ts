// Apuntar este móvil a los avisos con la app cerrada (v0.65.0, migración 115). Lo hace solo quien tiene encendido el
// «Aviso en la pantalla del móvil» y ha dado permiso; el aviso lo enseña public/sw.js.

/** ¿Puede este navegador recibir avisos con la app cerrada? (En el iPhone, solo con la app instalada.) */
export function puedeRecibirAvisos() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function aBytes(base64url: string) {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/** Suscribe el móvil (si hace falta) y se lo dice a Jauría. Devuelve si ha quedado apuntado. */
export async function suscribirEsteMovil(): Promise<boolean> {
  try {
    if (!puedeRecibirAvisos() || Notification.permission !== "granted") return false;
    // Sin el ayudante del navegador puesto (en el ordenador de desarrollo no se pone) no hay avisos con la app cerrada.
    const registro = await navigator.serviceWorker.getRegistration();
    if (!registro) return false;
    let suscripcion = await registro.pushManager.getSubscription();
    if (!suscripcion) {
      const respuesta = await fetch("/api/avisos/clave");
      const { clave } = (await respuesta.json()) as { clave: string | null };
      if (!clave) return false;
      suscripcion = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clave) });
    }
    const datos = suscripcion.toJSON();
    // Se trae solo al usarlo: la campana está en todas las pantallas, y casi nunca hace falta.
    const { crearClienteNavegador } = await import("@/lib/supabase/navegador");
    const { error } = await crearClienteNavegador().rpc("guardar_suscripcion_avisos", {
      p_endpoint: datos.endpoint ?? "",
      p_p256dh: datos.keys?.p256dh ?? "",
      p_auth: datos.keys?.auth ?? "",
    });
    return !error;
  } catch {
    return false;
  }
}
