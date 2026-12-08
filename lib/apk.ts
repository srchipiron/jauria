// La APK de Jauría para Android, fuera de Google Play (movil/android, docs/APK.md). Abre la misma web: se actualiza sola.
// Cada sitio enlaza la suya: la de pruebas abre pruebas.jauria.club y la del sitio real, jauria.club.
import publicada from "@/public/descargas/version.json";

const REAL = process.env.NEXT_PUBLIC_ENTORNO === "real";
export const APK = REAL ? "/descargas/jauria-real.apk" : "/descargas/jauria.apk";
/** El id de la app en Android (el de la del sitio real es otro: se pueden tener las dos). */
export const APK_ID = REAL ? "club.jauria.app" : "club.jauria.pruebas";
/** El número de la APK publicada (como el versionCode: 0.65.1 → 6501). Lo escribe el montaje de GitHub. */
export const APK_NUMERO: number = publicada.numero;
/** La cookie donde la app dice qué número tiene (la pone `/app`, que es lo que abre la app al arrancar). */
export const COOKIE_APK = "jauria_apk";
/**
 * Desde qué APK la app sabe seguir mandando tu ubicación con el móvil bloqueado (v0.73.0, UbicacionService). Con una más
 * vieja, la web ofrece actualizarla.
 */
export const APK_CON_UBICACION = 7300;

/** El número de la app de Android de este móvil, o null si no se está dentro de ella (solo en el navegador del móvil). */
export function numeroDeLaApp(): number | null {
  try {
    if (!window.matchMedia("(display-mode: standalone)").matches) return null;
    const numero = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_APK}=(\\d+)`))?.[1];
    if (numero) return Number(numero);
    return document.referrer.startsWith("android-app://club.jauria") ? 0 : null;
  } catch {
    return null;
  }
}

/** El enlace que abre una pantalla nativa de la app (`<id>://<pantalla>?…`) con Chrome. */
export function enlaceALaApp(pantalla: string, datos: Record<string, string> = {}) {
  const consulta = new URLSearchParams(datos).toString();
  return `intent://${pantalla}${consulta ? `?${consulta}` : ""}#Intent;scheme=${APK_ID};package=${APK_ID};end`;
}
