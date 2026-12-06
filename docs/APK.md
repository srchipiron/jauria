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

## La firma (fija desde el 6/12/2026)

Siempre la misma clave, para que una APK nueva se instale **encima** de la vieja (Android exige la misma firma). GitHub
no deja a Claude guardar secretos, así que la clave vive en la **caja fuerte (Vault) de la base de datos de pruebas**
(`vault.secrets`, nombres `apk_almacen` y `apk_clave`): el montaje la lee con `SUPABASE_ACCESS_TOKEN` (el mismo de
publicar) por la API de Supabase. La primera vez que se montó no había ninguna: la creó el propio montaje y la guardó
allí, sin pasar por nadie. **No borrar esos dos secretos**: sin ellos, la próxima APK llevaría otra firma y quien la
tenga tendría que desinstalar y volver a instalar (sin perder nada: todo está en la web).

Si el dueño pone algún día los secretos `APK_ALMACEN_B64` y `APK_CLAVE` en GitHub, se usan esos. Para Google Play no
hace falta: allí firma Google. La APK de antes del 6/12 llevaba una clave de un solo uso: quien la tenga la desinstala
una vez y pone la nueva; desde entonces, las nuevas se ponen encima. Su huella vieja sigue en `assetlinks.json`.

## Para el sitio real

El montaje saca dos: `public/descargas/jauria.apk` (abre `pruebas.jauria.club`, id `club.jauria.pruebas`) y
`public/descargas/jauria-real.apk` (abre `jauria.club`, id `club.jauria.app`), con la misma firma. Cada sitio enlaza la
suya (`lib/apk.ts`, con `NEXT_PUBLIC_ENTORNO=real`) y `assetlinks.json` lleva las dos apps, así que **cuando exista el
sitio real no hay que montar nada**. Son dos apps distintas: se pueden tener las dos a la vez.

## Se actualiza desde dentro (v0.65.2)

Lo de dentro (la web) se actualiza solo siempre. La app en sí casi nunca cambia, pero cuando cambia:
- Al arrancar abre `https://<sitio>/app?apk=<número>` (el número es el `versionCode`: 0.65.2 → 6502). `app/app/route.ts` lo
  guarda en la cookie `jauria_apk` y sigue a la portada.
- El montaje escribe `public/descargas/version.json` con el número de la APK publicada (`lib/apk.ts` → `APK_NUMERO`).
- `components/actualizar-app.tsx` (arriba de las pantallas del socio, **solo a pantalla completa**: en el navegador
  normal nunca) enseña «App nueva · Actualizar» si la instalada es más vieja. «Actualizar» abre
  `intent://actualizar#Intent;scheme=<id>;package=<id>;end`, que lanza `ActualizarActivity` (nativa, en
  `movil/android/app/src/main/java/club/jauria/app`): descarga la APK de su sitio, pide la primera vez «instalar apps de
  esta fuente» (`REQUEST_INSTALL_PACKAGES`) y abre el instalador de Android, que la pone encima (misma firma).
- Las APK de antes de la 0.65.2 no dicen su número ni traen `ActualizarActivity`: se las reconoce por venir de la app
  (`document.referrer` `android-app://club.jauria…`, número 0) y su «Actualizar» baja el archivo con el navegador.

## Avisos y ubicación

La app lleva el permiso de avisos (`POST_NOTIFICATIONS` y `NotificationPermissionRequestActivity`): los avisos de la
web le llegan a la app aunque esté cerrada, en cuanto la web los mande. La ubicación con el móvil bloqueado necesita
algo nativo dentro de la app (ver `docs/TIENDAS.md`).

## Avisos que verá quien la instale

Android avisa de que viene de «origen desconocido» y Play Protect puede decir «app no reconocida». Los pasos para
seguir están en `/instalar#apk`. En iPhone no hay APK: se instala desde Safari.
