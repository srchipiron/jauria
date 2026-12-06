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
