// La APK de Jauría para Android, fuera de Google Play (movil/android, docs/APK.md). Abre la misma web: se actualiza sola.
// Cada sitio enlaza la suya: la de pruebas abre pruebas.jauria.club y la del sitio real, jauria.club.
export const APK = process.env.NEXT_PUBLIC_ENTORNO === "real" ? "/descargas/jauria-real.apk" : "/descargas/jauria.apk";
