# Jauría en Google Play y en la App Store

Plan para llevar Jauría a las tiendas (26/11/2026). Lo que ya está hecho, lo que falta en la app y lo que tiene que hacer el dueño.

## La idea

**Una sola app, hecha con Capacitor, para Android e iOS.** Por dentro enseña la web de Jauría (`https://jauria.club`), así que todo lo que se arregla en la web llega solo a la app, sin pasar otra vez por las tiendas. A eso se le suma lo nativo que una web no puede hacer:

| Función nativa | Para qué | Sin ella (web) |
|---|---|---|
| Avisos push | Que llegue «salida nueva», «te han escrito», «cancelada»… con la app cerrada | **Hecho en la web (v0.65.0)**: Android y iPhone instalada; la app de las tiendas puede usar los mismos |
| Ubicación en segundo plano durante la salida | Que se te vea en el mapa con el móvil en el bolsillo | Solo con la pantalla de la salida abierta |
| Radio de la ruta nativa (fase 3) | Hablar con el grupo con el móvil bloqueado y un botón Bluetooth en el manillar | Solo con la pantalla abierta |
| Enlaces que abren la app | Las invitaciones y el enlace de entrada abren la app, no el navegador | Abren el navegador |

**Por qué Capacitor y no solo «meter la web»:** Apple rechaza las apps que son solo una web metida en una caja (norma 4.2, «funcionalidad mínima»), y en 2026 lo aplica con dureza. Con avisos, ubicación en segundo plano y la radio, Jauría hace cosas que la web no puede, que es lo que piden. Para Android se podría hacer más rápido una «TWA» (la web en pantalla completa), pero sin esas funciones; como también las queremos en Android, una sola herramienta para las dos es más barato de mantener.

## Lo que ya está hecho

- **APK para Android fuera de Google Play (v0.64.16, `docs/APK.md`):** una TWA que abre pruebas, se descarga en `/instalar#apk` y se actualiza sola. Con firma fija y los avisos con la app cerrada (v0.65.0).
- **Lo nativo en Android (v0.73.0, `docs/APK.md` → «Lo nativo»):** la ubicación con el móvil bloqueado durante la salida (servicio en primer plano con su aviso y «Parar», con un pase por salida en vez de la sesión), atajos del icono (Salidas, Chat, Peligros), su canal de avisos, icono y arranque sacados de la web, y el `.aab` de la del sitio real, que es lo que se sube a Google Play. **Esta APK es ya la base de la de Google Play**: cuando exista la cuenta, se sube ese `.aab`.

### Por qué en Android una TWA con piezas nativas y no Capacitor (8/12/2026)

En Android se queda la TWA y se le añaden piezas nativas que la web abre con un enlace (`intent://…`), en vez de pasar ya a Capacitor:
- Dentro de un WebView (lo que usa Capacitor) **no existen los avisos de la web**: habría que montar Firebase (cuenta del dueño y su clave en el servidor) antes de cambiar, o quien tiene la APK se quedaría sin avisos. Con la TWA los avisos siguen como hoy.
- Google Play acepta las TWA (es lo que recomienda Google para webs instalables) y la ubicación con el móvil bloqueado ya es algo que la web sola no puede: la norma de «funcionalidad mínima» es de Apple, no de Google.
- Lo que ya hay sigue igual: cada cambio de la web llega solo, la firma es la misma y la APK nueva se pone encima.
- Para iPhone sí hará falta Capacitor (Apple no tiene TWA), cuando haya cuenta de Apple. Entonces las piezas de Android se pueden pasar a plugins.
- Icono con el lobo en todos los tamaños, también el «adaptable» de Android (`npm run iconos`).
- Pantalla «Sin conexión» en vez de la página de error del navegador (`public/sw.js` y `/sin-conexion`). Las tiendas lo miran.
- Página pública `/borrar-cuenta`: Google pide una dirección web donde se explique cómo borrar la cuenta y los datos. En la app ya se puede («Perfil» → «Borrar mi cuenta»), que Apple exige.
- Denunciar y bloquear en el chat, las fotos, los perfiles y las salidas: Apple lo exige a las apps con contenido de los usuarios.
- Política de privacidad (`/privacidad`, con la ubicación y los mensajes de voz), aviso legal y cookies: **borradores**, falta el titular.

## Lo que falta en la app (lo hace Claude cuando toque)

1. iPhone: proyecto de Capacitor (`movil/ios`) apuntando a `https://jauria.club`, con Apple Push y la ubicación con el móvil bloqueado (Android ya la tiene, v0.73.0).
2. Enlaces que abren la app en iPhone (`apple-app-site-association`; Android ya los tiene con `assetlinks.json`).
3. La radio nativa con el botón del manillar (fase 3 de la voz).
4. Capturas de pantalla para las fichas y el texto de las fichas (abajo hay un borrador).

## Lo que tiene que hacer el dueño

### Antes de nada (decisiones)

- **El sitio real tiene que existir antes** que la app: las tiendas no pueden enseñar el sitio de pruebas (datos de mentira y sin parte legal). Ver `docs/DESPLIEGUE.md`.
- **El titular** (quién firma la app): aparece en las tiendas. Con una cuenta personal sale **tu nombre** como desarrollador. Con una cuenta de empresa sale la empresa, pero Google y Apple piden un número D-U-N-S (gratis, tarda hasta un mes) y hace falta una empresa.
- **El dinero:** Apple cobra **99 $ al año** y Google **25 $ una vez**. Choca con la regla de la hucha (nada de tu bolsillo antes de mayo de 2027): decidir si se adelanta o se espera a los primeros cobros.

### Las cuentas (las creas tú; Claude no puede crear cuentas ni pagar)

1. **Google Play Console** (https://play.google.com/console): cuenta de desarrollador, 25 $, verificación de identidad con DNI.
2. **Apple Developer Program** (https://developer.apple.com/programs/): 99 $/año, con tu Apple ID y la verificación en dos pasos activada.
3. **Firebase** (gratis): de momento no hace falta (en Android los avisos van por la web, con la TWA). Solo si algún día Android pasa a Capacitor.

### Para iPhone hace falta un Mac

La app de iPhone solo se puede montar con Xcode, que solo funciona en Mac. Opciones sin comprar un Mac:
- **Codemagic** (servicio en la nube, plan gratuito con unos 500 minutos de Mac al mes): monta la app desde GitHub.
- Las comprobaciones automáticas de GitHub con un Mac en la nube (los minutos de Mac gastan 10 veces más del plan gratuito).

### La prueba cerrada de Google (14 días)

Las cuentas personales nuevas de Google tienen que pasar una **prueba cerrada con al menos 12 personas durante 14 días seguidos** antes de poder publicar. Esas 12 personas pueden ser los de tu grupo y de Sabinal: se apuntan con su email de Google, se instalan la app de prueba y la usan de verdad (si no la abren, Google puede no contarla).

### Las fichas de las tiendas (borrador)

- **Nombre:** Jauría · Rodar en grupo
- **Descripción corta (80 letras):** Salidas, chat, rangos y carné para tu motoclub, tu grupo o tus amigos moteros.
- **Categoría:** Social (Google) · Redes sociales (Apple). Alternativa: Viajes.
- **Edad:** 12+ o 13+ (hay chat entre usuarios, con denunciar y bloquear).
- **Cuenta de prueba para quien revisa:** un usuario de un club de ejemplo en el sitio real (Apple y Google lo piden porque sin cuenta no se ve nada).
- **Seguridad de los datos (Google) / Privacidad (Apple):** email, nombre, fotos, ubicación (solo si se comparte), voz (solo si se habla por la radio), mensajes; nada se vende ni se usa para publicidad; todo cifrado en el viaje; se puede pedir borrarlo (`/borrar-cuenta`).

## Orden propuesto

1. Sitio real y titular (antes de Sabinal, ya estaba previsto).
2. Crear las cuentas de Google y Apple cuando decidas el gasto.
3. Android: subir el `.aab` que ya sale del montaje a la prueba cerrada de Google con 12 personas (14 días). iPhone: proyecto de Capacitor y TestFlight.
4. Enlaces que abren la app en iPhone.
5. Publicar. La radio nativa (fase 3) puede llegar en una actualización.

Fuentes: [Google Play, prueba cerrada para cuentas personales](https://support.google.com/googleplay/android-developer/answer/14151465) · [Apple, norma 4.2](https://developer.apple.com/forums/thread/812889) · [Android, Trusted Web Activities](https://developer.android.com/develop/ui/views/layout/webapps/guide-trusted-web-activities-version2).
