# Jauría para Android fuera de Google Play (APK)

5/12/2026. Pedido por el dueño: «un APK que sea la web… que quien quiera se lo baje y lo instale, fuera de Google
Play, y que se actualice igual que Jauría».

## Qué es

Una **Trusted Web Activity** (TWA): una app de Android que abre `https://pruebas.jauria.club` a pantalla
completa con el Chrome del móvil, más unas piezas nativas que la web abre cuando hacen falta (ver «Lo nativo»). No lleva la app dentro: carga la web. Por eso **se actualiza sola**: cada cambio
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
  normal nunca) enseña «Hay una versión nueva de la app · Actualizar» si la instalada es más vieja («Ahora no» lo calla un día, en `localStorage`). «Actualizar» abre
  `intent://actualizar#Intent;scheme=<id>;package=<id>;end`, que lanza `ActualizarActivity` (nativa, en
  `movil/android/app/src/main/java/club/jauria/app`): descarga la APK de su sitio, pide la primera vez «instalar apps de
  esta fuente» (`REQUEST_INSTALL_PACKAGES`) y abre el instalador de Android, que la pone encima (misma firma).
- Las APK de antes de la 0.65.2 no dicen su número ni traen `ActualizarActivity`: se las reconoce por venir de la app
  (`document.referrer` `android-app://club.jauria…`, número 0) y su «Actualizar» baja el archivo con el navegador.
- **La pantalla de actualizar (v0.89.26).** Sigue el tema del móvil (colores `pantalla_*` en `values` y `values-night`,
  los de la web) y enseña los tres pasos (descargar, permitir la primera vez, «Actualizar» y «Abrir») con la barra y
  los MB. Baja a `jauria.apk.parte` y solo al acabar la renombra; antes de abrir el instalador comprueba con
  `getPackageArchiveInfo` que es la misma app y con un `versionCode` mayor (si no, «Ya tienes la versión más nueva»).
  Si ya hay una válida en la caché (Android cierra la app en algunos móviles al dar «Permitir de esta fuente»), no se
  descarga otra vez. Al volver del instalador sin actualizar **no** lo reabre (antes `onResume` lo abría en bucle): solo
  sigue sola al volver de los ajustes del permiso. No se recrea al girar (`configChanges`).

## Avisos

La app lleva el permiso de avisos (`POST_NOTIFICATIONS` y `NotificationPermissionRequestActivity`): los avisos de la
web le llegan a la app aunque esté cerrada, en cuanto la web los mande.

## Lo nativo (v0.73.0): la web abre piezas de la app

Pedido por el dueño el 8/12/2026: «el apk no deja de ser la web en un APK». Se queda la TWA (con ella siguen los avisos
de la web, que dentro de un WebView no existen) y se le suman piezas nativas que la web abre con un enlace
`intent://<pantalla>?…#Intent;scheme=<id>;package=<id>;end` (`enlaceALaApp` en `lib/apk.ts`), como `ActualizarActivity`.
La web sabe qué app tiene el móvil por la cookie `jauria_apk` (`numeroDeLaApp`); con una más vieja que
`APK_CON_UBICACION` (7300) ofrece «Actualizar la app».

- **Ubicación con el móvil bloqueado** (`UbicacionActivity` + `UbicacionService`): en una salida, dentro de la app «Compartir mi ubicación» es el botón de
  `components/movil-bloqueado.tsx` (dentro de `EnDirecto`, en lugar del de la pantalla), que pide un pase a la base de datos
  (`pase_de_ubicacion`, migración 123: vale para esa persona y esa salida, caduca a las 14 h de la salida, allí solo
  se guarda su huella) y abre `<id>://ubicacion?pase=…&titulo=…`. La pantalla nativa (transparente) pide el permiso de
  ubicación (y el de avisos en Android 13+) y arranca un servicio en primer plano de tipo `location`, con su aviso fijo
  «Jauría · compartiendo tu ubicación» y «Parar». Cada 20 s manda la última posición del GPS a `/app/ubicacion`
  (`app/app/ubicacion/route.ts`), que la guarda con la clave de servicio (`ubicacion_con_pase`, con las reglas de
  siempre de `ubicaciones`). La respuesta dice si sigue: al acabar la salida, con «Ya estoy en casa», con «Dejar de
  compartir» (que llama a `quitar_pase_de_ubicacion`), si pasaron lista y no fuiste o si ya no estás en el club,
  contesta que no y el servicio se para solo. Sin cobertura o con «Al ralentí», reintenta. No pide la ubicación «todo
  el tiempo» (`ACCESS_BACKGROUND_LOCATION`): con el servicio en primer plano arrancado con la app delante basta.
- **Atajos del icono** (`JauriaApp`): mantener pulsado el icono → Salidas, Chat, Peligros. Abren `/ir/<sitio>`
  (`app/ir/[sitio]/page.tsx`), que sigue a ese sitio de tu primer club.
- **Canal de avisos** «Ubicación en la salida» (importancia baja, sin globo).
- **Icono y arranque al día**: el montaje los saca de `public/iconos/icono-512.png` con `scripts/iconos-android.mjs`
  antes de montar, y los deja en la rama con las APK.
- **Para Google Play**: el montaje saca también `jauria-real.aab` (la del sitio real) en el resultado «jauria-apk».
  `targetSdk 35`, el servicio declara `foregroundServiceType="location"` y `FOREGROUND_SERVICE_LOCATION`. En la ficha
  de Play habrá que explicar el uso de la ubicación en primer plano (un vídeo corto del botón y el aviso) y poner la
  dirección de `/privacidad`.

### Sin la app y «Por qué es segura» (v0.73.0)

Pedido por el dueño: «pon que si no instalas el apk no va a poder funcionar bien ese sistema… pon también que es
totalmente segura y demuéstralo». `components/sin-la-app.tsx` (con `dondeEstoy()` de `lib/apk.ts`: la app, un Android
sin ella, un iPhone u otro) dice en un Android sin la app que con el móvil bloqueado no se comparte la ubicación y los
avisos pueden llegar tarde, con «Instalar la app de Android» y «Por qué es segura». Sale en «Avisos», junto a «Compartir
mi ubicación» y en «Modo en ruta». En el iPhone dice lo que vale allí (instalarla desde Safari, pantalla negra); dentro
de la app o en un ordenador, nada.

`/instalar#segura` (`app/instalar/segura.tsx`) lo enseña todo comprobable: los permisos que pide de verdad, la firma, la
huella del archivo, el código y los montajes. Los datos los escribe el montaje en `public/descargas/version.json`
(`firma`, `sha256` de cada APK y `permisos`, sacados con `aapt2 dump permissions` de la APK ya montada) y salen también
en su registro (`sha256sum`). Un permiso nuevo sale en la página con su nombre tal cual hasta que se le ponga
explicación en `PERMISOS`. Antes de decir algo más ahí, comprobarlo (las dependencias de `build.gradle`, por ejemplo:
hoy `androidbrowserhelper`, `locationdelegation`, que trae `play-services-location`, y `androidx.core`).

Probarlo: en el móvil con la APK nueva, una salida de hoy en pruebas a la que vayas → «Compartir mi
ubicación» → bloquear el móvil → desde otro móvil, la salida enseña tu posición moviéndose.

## Cómo se prueba antes de publicar (v0.73.2)

La 0.73.0 salió con «Estoy aquí» roto dentro de la app (Chrome le pasaba la ubicación a la app y nadie contestaba) y
nadie lo vio hasta que el dueño la probó. Desde la 0.73.2, `.github/workflows/apk.yml` no deja la APK en la rama sin
pasar dos filtros:

1. **Lint de Android** (`gradle lintRelease`, configurado en el bloque `lint` de `movil/android/app/build.gradle`): un
   error de verdad para el montaje y la lista completa sale en el registro. El primer día encontró que el actualizador
   usaba `getContentLengthLong`, que no existe antes de Android 7 (se colgaría al actualizar en Android 5 y 6).
2. **Un móvil Android emulado** (`reactivecircus/android-emulator-runner`, Android 14 con Chrome de Google Play) que
   corre `movil/android/prueba/probar.sh`:
   - instala `jauria.apk`, le da ubicación y avisos (`pm grant`) y le pone una ubicación simulada (`adb emu geo fix`,
     Almería);
   - quita las pantallas de bienvenida de Chrome y abre la app como lo haría alguien desde el icono;
   - por DevTools (`probar.mjs`), **desde la propia página de la app**, mira que va a pantalla completa (sin barra de
     dirección: `assetlinks.json` verificado), que `getCurrentPosition` devuelve la posición simulada en menos de 30 s
     y que los avisos están permitidos;
   - abre `club.jauria.pruebas://ubicacion?pase=prueba-falsa` (un pase que no vale) y mira que no se cuelga;
   - la abre con el móvil en tema claro y en oscuro y mira (`barras.mjs`) que las barras de Android de arriba y abajo
     llevan el fondo de la página (`#F4F0EA` y `#0B0908`);
   - al final, que `adb logcat -b crash` no tenga nada de `club.jauria`.

Si algo falla, el paso sale en rojo con una línea en español que dice qué, y las capturas y registros se suben como
«prueba-apk» en la ejecución. **Cualquier pieza nueva que la web pida a la app (cámara, micro, otro permiso, otro
enlace `club.jauria…://`) se añade a esta prueba en la misma petición.**

## Avisos que verá quien la instale

Android avisa de que viene de «origen desconocido» y Play Protect puede decir «app no reconocida». Los pasos para
seguir están en `/instalar#apk`. En iPhone no hay APK: se instala desde Safari.
- **Radio de la ruta con el móvil bloqueado (v0.75.0, `RadioActivity` + `RadioService`, migración 131).** En la radio de
  la salida, dentro de la app, «Radio con el móvil bloqueado» (`components/radio-en-la-app.tsx`) pide un pase de radio
  (`pase_de_radio`: los pases viven en `private.pases_de_ubicacion` con `para` = `radio`; no quita el de la ubicación)
  y abre `<id>://radio?pase=…`. La pantalla nativa enseña de quién es el pase, pide el micrófono (y los avisos) y
  arranca un servicio en primer plano de tipo `microphone|mediaPlayback` con su aviso fijo («Hablar»/«Mandar» y
  «Apagar»). Cada 3 s pregunta a `/app/radio` (`radio_con_pase`) por las voces nuevas de los demás (sin bloqueados) y
  las pone en cola con `USAGE_ASSISTANCE_NAVIGATION_GUIDANCE` (baja la música). Hablar: «Hablar» del aviso o el botón
  de pausa del casco (`MediaSession`; el botón va a la última app que sonó); graba AAC en MP4 (30 s como mucho), con el
  micrófono del intercomunicador si hay Bluetooth SCO, y lo sube a `/app/radio` (multipart; `voz_con_pase` lo guarda en
  el chat de la salida a tu nombre). Pitido al empezar, al mandar y grave si falla. Se para sola cuando la web dice que
  no sigue (fin de la salida, «Ya estoy en casa», «Apagar la radio de la app» en la pantalla). `APK_CON_RADIO` = 7500.
  **Sin probar en un móvil de verdad**: sobre todo el botón del casco y el micrófono por Bluetooth.
