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

// Para enseñar que es de fiar (/instalar#segura): lo escribe el montaje (.github/workflows/apk.yml) leyendo la APK ya
// montada, nunca a mano.
/** Huella SHA-256 del certificado con el que se firma (siempre la misma clave). */
export const APK_FIRMA: string = publicada.firma;
/** Huella SHA-256 del archivo que se descarga en este sitio. */
export const APK_SHA256: string = publicada.sha256[REAL ? "jauria-real.apk" : "jauria.apk"];
/** Los permisos que pide la APK, tal como salen de ella. */
export const APK_PERMISOS: string[] = publicada.permisos;
/** El código, público, de donde se monta (la rama del sitio: pruebas sale de `desarrollo`, el real de `main`). */
export const CODIGO = "https://github.com/srchipiron/jauria";
export const CODIGO_APP = `${CODIGO}/tree/${REAL ? "main" : "desarrollo"}/movil/android`;
/** Las librerías que lleva la app (para ver que no hay publicidad ni analítica). */
export const DEPENDENCIAS_APP = `${CODIGO}/blob/${REAL ? "main" : "desarrollo"}/movil/android/app/build.gradle`;
export const MONTAJES = `${CODIGO}/actions/workflows/apk.yml`;

/**
 * Dónde se está mirando la web: dentro de la app de Android, en un Android sin ella (navegador o web instalada), en un
 * iPhone o iPad, u otra cosa (ordenador). Solo en el navegador (useEffect).
 */
export function dondeEstoy(): "app" | "android" | "iphone" | "otro" {
  try {
    if (numeroDeLaApp() !== null) return "app";
    const agente = navigator.userAgent;
    if (/Android/i.test(agente)) return "android";
    if (/iPhone|iPad|iPod/i.test(agente) || (/Macintosh/i.test(agente) && navigator.maxTouchPoints > 1)) return "iphone";
  } catch {
    // Sin navegador: nada.
  }
  return "otro";
}
/**
 * Desde qué APK la app sabe seguir mandando tu ubicación con el móvil bloqueado (v0.73.0, UbicacionService). Con una más
 * vieja, la web ofrece actualizarla. Desde la 0.74.2 la app enseña la salida y tu nombre y pregunta antes de empezar:
 * con una de antes, primero hay que actualizar.
 */
export const APK_CON_UBICACION = 7402;

/** Desde qué APK la app lleva la radio de la ruta con el móvil bloqueado (v0.75.0, RadioService). */
export const APK_CON_RADIO = 7500;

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
