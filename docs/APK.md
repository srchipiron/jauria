# Jauría para Android fuera de Google Play (APK)

5/12/2026. Pedido por el dueño: «un APK que sea la web… que quien quiera se lo baje y lo instale, fuera de Google
Play, y que se actualice igual que Jauría».

## Qué es

Una **Trusted Web Activity** (TWA): una app de Android mínima que abre `https://pruebas.jauria.club` a pantalla
completa con el Chrome del móvil. No lleva la app dentro: carga la web. Por eso **se actualiza sola**: cada cambio
publicado en pruebas lo tiene al momento quien tenga la APK. No cuesta nada (sin Google Play, sin cuentas).

- Proyecto: `movil/android` (Gradle, `com.google.androidbrowserhelper`). Nombre «Jauría», id `club.jauria.pruebas`,
  icono y pantalla de arranque sacados de `public/iconos`. Los enlaces de pruebas abren la app y sale en «Compartir»
  para mandarle un GPX desde otra app (igual que la web instalada).
- Montaje: `.github/workflows/apk.yml`, en las máquinas de GitHub (traen Java y Android). Se lanza solo al cambiar
  `movil/android`. El resultado («jauria-apk») trae `jauria.apk`, `huella.txt` y `version.txt`.
- Descarga: `public/descargas/jauria.apk`, enlazada desde `/instalar#apk` y la portada.
- `public/.well-known/assetlinks.json`: la huella de la firma. Con ella Android sabe que la app y la web son lo
  mismo y quita la barra de dirección. Sin ella (o con otra huella) funciona igual, pero con una barra arriba.

## La firma

GitHub no deja a Claude guardar secretos. Así que, mientras el dueño no ponga una clave, **cada montaje firma con
una clave nueva que no se guarda**. No pasa nada porque la APK casi nunca hay que volver a montarla: solo si cambian
el icono, el nombre o la dirección. Si se vuelve a montar:
- se añade la huella nueva a `assetlinks.json` (sin quitar la vieja);
- quien tenga la APK vieja no puede «actualizarla» con la nueva (Android pide la misma firma): la desinstala y pone
  la nueva. Su sesión y sus datos están en la web, no se pierde nada.

Si algún día se quiere una clave fija, el dueño pone dos secretos en GitHub (`APK_ALMACEN_B64`, `APK_CLAVE`) y el
montaje los usa. Para Google Play no hace falta: allí firma Google.

## Para el sitio real

Cuando exista, se monta otra con `-Pjauria.host=jauria.club -Pjauria.id=club.jauria.app` y su `assetlinks.json` en
el sitio real. Es otra app: la de pruebas se queda para pruebas.

## Avisos que verá quien la instale

Android avisa de que viene de «origen desconocido» y Play Protect puede decir «app no reconocida». Los pasos para
seguir están en `/instalar#apk`. En iPhone no hay APK: se instala desde Safari.
