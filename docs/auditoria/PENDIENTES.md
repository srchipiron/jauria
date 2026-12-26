# Pendientes de la auditoría

Lista viva de lo que encuentran las auditorías (habilidad `auditar`). Lo arreglado se tacha con su versión; lo que deja de
tener sentido se quita. Ordenado por gravedad dentro de cada apartado.

## Para el dueño

Lo que solo puede hacer Javi. Se apunta aquí una frase cuando hace falta algo suyo.

- **Copia de la base de datos (22/12/2026, lo primero):** no se está haciendo ninguna. Faltan un cubo privado en Cloudflare y tres claves en GitHub: `docs/COPIAS.md` → «Ponerla en marcha» (10 minutos, gratis).
- **Clave de Brevo en Vercel (25/12/2026, 3 minutos, gratis):** para que las bajas de correo lleguen solas a Brevo. En Brevo → «SMTP y API» → «Claves API», crear una (`xkeysib-…`, no la de SMTP) y ponerla en Vercel → `jauria-pruebas` → Settings → Environment Variables como `BREVO_API_CLAVE`. Se ve si está en `/admin/correos`. Volver a publicar y comprobarlo lo hace Claude.
- **Ruteros Sabinal (22/12/2026):** sus dos invitaciones (la de presidente y la de jefe de ruta) caducaron el 15/12 sin usarse, y no hay nadie dentro. Javi tiene que crear otra en `/admin/clubes` → Ruteros Sabinal → «Nueva invitación de presidente» y mandársela.
- Nombre en redes (9/12/2026, `docs/captacion/nombre.md`): hechos y comprobados desde fuera YouTube, Telegram y X (@jauriamoto); Instagram ya era nuestro. Facebook y TikTok no se ven sin cuenta: confirmar sus enlaces para ponerlos al pie de la portada. @jauria de Telegram sigue libre.
- De dónde llega la gente (9/12/2026, v0.85.1): en `/admin/metricas` → «De dónde llegan». Para próximos anuncios, enlazar con `?de=sitio` (p. ej. `https://pruebas.jauria.club/?de=instagram`) y así se cuenta aunque la app no diga de dónde viene.
- Altas a prueba de trolls (10/12/2026, v0.85.2): los clubes nuevos nacen privados y «Sin revisar». Javi tiene que mirarlos en `/admin/clubes/<id>` (le llega correo) y darles «Está bien» o «Rechazar». La lista «Por revisar» ya sale arriba de `/admin` (v0.88.0) y el filtro de nombres feos vale también para los nombres y motes de las personas (migración 153; el de clubes se afinó en la 0.86.1).
- Estreno (1/3/2027, `docs/captacion/estreno.md`): montar el sitio real si se quiere anunciar `jauria.club`; crear la página de Facebook (desde tu cuenta) y TikTok (desde el móvil) como @jauriamoto; ir subiendo 1-2 publicaciones por semana a Instagram desde diciembre.
- Freno del mapa en Cloudflare (11/12/2026, opcional y gratis): en Cloudflare, zona `jauria.club` → Security → WAF → «Rate limiting rules», crear la regla gratis: si la dirección contiene `mapa-pruebas.jauria.club`, más de 300 peticiones en 10 s de la misma IP → bloquear 10 s. La clave que tiene Claude no puede tocarlo. El Worker ya no gasta nada en trozos fuera de España ni en fotos pedidas desde otras webs; esto frena además a quien pida a lo loco.
- Google (v0.80.0): `jauria.club` ya está verificado en Google por DNS (dos registros `google-site-verification`,
  vistos el 20/12/2026), y eso cubre también `pruebas.jauria.club`. Falta mirar en Search Console que el mapa
  `https://pruebas.jauria.club/sitemap.xml` está mandado y pide «Solicitar indexación» de la portada y de `/clubes`; y
  darlo de alta en Bing Webmaster Tools (puede copiarlo de Google).
- Mensajes listos para clubes en `docs/captacion/clubes.md`: mandarlos tú y apuntar quién contesta. Tienes 50 mensajes listos (10 Almería, 10 Granada, 10 Málaga, 10 Murcia, 10 Jaén); comprueba cada enlace.
- La firma de la app de Android, también la del sitio real, está guardada en la caja fuerte de la base de pruebas (#131).
  Funciona, pero conviene que antes de estrenar la pases a un sitio solo tuyo (los secretos de GitHub `APK_ALMACEN_B64`
  y `APK_CLAVE`, que la app ya usa si existen) y guardes una copia aparte: si se pierde, la app no se puede actualizar.

## Errores abiertos

- ~~Prueba de recorrido que falla a veces (Excel de cuotas y «La han leído»)~~ (arreglado el 23/12 en #351, antes de apuntarse): las dos veces caía detrás de otra prueba que fallaba y borraba las cuotas de prueba; ahora crea la suya, y la del botón «Marcar pagada» admite un píxel.

De la segunda auditoría del 22/12/2026 (lo demás, arreglado en 0.89.64; ver `docs/memoria/historia.md`):

- **App de Android, sin probar en un móvil** · La radio con el móvil bloqueado puede dormirse (falta un `WakeLock`
  parcial en `RadioService`); si se da solo la ubicación aproximada, se comparte sin decirlo; sin posición,
  `UbicacionService.mandar()` no pregunta a la web si sigue; `HABLAR` devuelve `START_REDELIVER_INTENT` (podría grabar
  al revivir). Va aparte porque toca rehacer la app y probarla.
- **Avisos** · ~~Quien viene de otro club recibe el correo si la salida se cancela o cambia, pero no la campana ni el
  aviso del móvil~~ (25/12: migración 180). ~~Con muchos correos, la tarea diaria puede no caber en 60 s~~ (25/12: tiene 5 minutos y una repesca).
- **React #418** · Sigue sin causa: sale en 1,5–2 % de las cargas con muchas peticiones a la vez.
- **Decide el dueño** · Alguien de la junta puede quitarse sus propias faltas; la inscripción pagada de quien se da de
  baja se queda apuntada (la devuelve quien organiza).

De la auditoría completa del 17/12/2026 (detalle en `2026-12-17-completa.md`):

- **Mejora** · ~~«Ábrela a todo el mundo» prometía que se apuntaran de otros clubes~~ (texto corregido en 0.89.53). ~~Un
  «Voy» de un toque para quien ya tiene cuenta en otro club~~ (hecho en 0.89.73).
- **Leves** · `/actas`, `/socios/<id>`, `/cuentas`, `/junta/libro-socios` y
  `/salidas/<id>/inscritos` dan 404 según el papel y `/logros` manda al inicio sin decir nada (un mensaje común
  «esto no es para tu papel»); (22/12: las que daban 404 ya lo explican dentro del club; y `/logros` también desde el 23/12); ~~un apunte de las cuentas
  no se corrige~~ (arreglado 23/12, 0.89.66); ~~cargo o nombre largo sin espacios desborda `/junta` e invitaciones~~ (arreglado 21/12);~~dos normas con el mismo número~~ (arreglado 21/12);
  ~~nevera con nombres repetidos y su aviso de «ya está» parece de repetido~~ (arreglado 22/12); ~~en una ruta libre ya pasada, «Pasa lista
  primero (arriba)» sin nada arriba~~ (arreglado 21/12); ~~el día de la salida «Prepara la salida» empuja hacia abajo «Estoy aquí»~~ (arreglado 22/12); ~~«Ya no
  voy» sin confirmar~~ (hecho en 0.89.52); ~~el logro «Jefe de ruta» en un grupo~~ (arreglado 22/12: «Abre camino»);
  la contraseña temporal de la administración no obliga a cambiarla.

- **Leve (14/12, Toni)** · Una mejora de la regla de solicitudes de entrada, contada a Juanjo.
- **Leve (casi todo arreglado en 0.84.7, migración 139)** · En una salida que hay que abrir, durante la primera hora
  (hasta que la base de datos pasa lista sola), el resumen y los puntos cuentan como que fue a quien está apuntado aunque
  no haya llegado; al pasar la lista se corrige solo, también los votos (los puntos de la moto del día ya miran `fue`).
  Lo que confundía de verdad, que pudiera votar la moto del día quien no había llegado, ya no pasa: en esa hora solo votan,
  y solo se vota a, quienes han llegado (`private.votos_moto_reglas` y la pantalla de la salida). **No** vale poner
  `fue = false` nada más empezar: la ubicación en directo y la radio piden `fue is not false` y dejaría fuera a quien va
  con retraso. Lo que queda es solo de esa hora y se arregla solo; no merece tocar `manada`, `puntos_de` y
  `resumen_de_salida`.

De la auditoría completa del 1/12/2026 (detalle en `2026-12-01-completa.md`).


- **Sin repetir** · (17/12: un nombre que empieza por emoji lo daba siempre, arreglado en 0.89.44; si era eso, no volverá.) Error de React #418 (texto distinto entre servidor y móvil) visto una vez en `/junta/entrada`,
  `/calendario` y `/carne`.
  Mirado el 2/12 (Toñi, sin reproducirlo): `/junta/entrada`, `/calendario` y `/carne` comparten el marco del club. Se
  revisó a mano que ninguna pieza de cliente del marco lea fechas, `localStorage`, `window` o `Math.random` al pintar
  (todo va en `useEffect`) y que las fechas del servidor usen siempre la zona peninsular: no se vio ninguna causa. Pasos
  siguientes si vuelve: abrir esas tres pantallas con la consola del navegador y mirar qué texto cambia (el aviso de React
  lo dice en desarrollo), y descartar traductores o extensiones del móvil.

## Mejoras propuestas (decide el dueño o se hacen cuando toque)



- **Funciones por club (0.86.0):** si otros clubes piden más cosas propias, meterlas como columna en
  `lib/funciones.ts` y solo si de verdad se van a usar. Javi pidió no complicar la app. (Aforo, escáner, aceptar
  normas y versión de una falta ya entraron en la 0.86.0.) El escáner no va en iPhone (Safari no trae lector de
  códigos): si lo piden, meter una librería que lea con la cámara.

- **Pagos (hecho en 0.77.0, migración 133):** queda, si hace falta, el aviso en la campana además del correo, poner
  padrino a mano a un club dado de alta sin petición (la función `admin_poner_padrino` ya está) y, el 1/05/2027,
  mirar en pruebas que los cortes saltan bien (web reducida, directo, inscripciones, tope de 15). Antes, en abril de
  2027, pasar en local el ensayo: `bash scripts/ensayo-mayo.sh` (la app y la base creen que es el 15/06/2027).
- Traer el revisor de seguridad de Supabase al repositorio (`supabase/splinter`) para pasarlo entero en local los sábados (5/12).
- **Repetir la ruta** en el resumen de una salida terminada: el trazado de cada uno sobre el mapa, a cámara rápida. Solo con quien compartió su ubicación; pensar antes qué se guarda (hoy las posiciones se borran a las 6 h).


- **Ideas de Family Bike (otra app de rutas, vista el 15/12/2026 a petición del dueño):** entrar con Google (hecho
  el 15/12), ~~«la ruta de la semana» en la portada sacada de salidas abiertas ya hechas~~ (hecho en 0.89.33), ~~guardar rutas como «pendiente»~~ (hecho en 0.89.42) o
  «hecha» (cuando haya más rutas abiertas; los filtros por km y dificultad ya están, v0.89.34; «Usar ruta» es «Hacerla con», v0.89.35), y un contador
  «ya somos N moteros» cuando la cifra impresione. El muro de pegatinas ya está (v0.89.24), con
  revisión de la administración antes de salir.
  Segunda mirada (15/12/2026, la misma web, que ahora se llama «Byte and Ride»): todo gira en un catálogo de 71 rutas
  que se ven sin entrar, cada tarjeta con el trazado dibujado en un mapa pequeño, buscador y filtros por provincia, km,
  duración y dificultad; solo piden cuenta al pulsar «Usar ruta». Jauría en `/rutas` solo enseña lo que está por venir.
  Ideas: (1) ~~en `/rutas`, «Rutas que ya se hicieron»~~ (hecho en 0.89.25): las salidas abiertas y oficiales ya pasadas que tengan trazado,
  con su mapa pequeño, km y club, para que la página no se quede vacía y Google tenga qué enseñar (antes, pensar si el
  club quiere su trazado a la vista y no enseñar el punto de encuentro exacto); (2) ~~el trazado también en las tarjetas~~ (hecho en 0.89.29)
  de las que están por venir. Tienen 55 usuarios; ninguna función de club, chat ni directo.
- **Ideas de MisRutas (navegador de otro motero, vista el 24/12/2026 a petición del dueño):** ~~ruta circular propuesta~~ y
  ~~cuántas curvas tiene~~ (hechas en 0.89.74). Quedan: GPX «reducido» (500 puntos) y «como ruta» para GPS antiguos; «evitar este
  sitio» al dibujar (Valhalla, que ya se usa para «Sin autovías», lo admite con `exclude_locations`); y pintar en el mapa el trozo más revirado.
  Su guía de usuario, con una captura por paso, es un buen modelo para la nuestra.
- **Google (15/12/2026, hecho):** entrar (v0.89.10), registrarse desde la invitación o el enlace (v0.89.19) y sin código
  del móvil al entrar con Google (v0.89.21), todo en pruebas. **Falta:** que el dueño lo pruebe con una cuenta de Google
  de verdad (sobre todo crear la cuenta desde un enlace) y, al montar el sitio real, añadir `https://jauria.club` a los
  orígenes autorizados de JavaScript del cliente de Google.

## Seguridad

- Supabase avisa de que la **protección de contraseñas filtradas** está apagada. Desde la v0.89.56 la app lo comprueba por su cuenta (`lib/contrasenas.ts`, gratis); el aviso de Supabase seguirá saliendo hasta pasar a Pro, y entonces se puede encender también allí.
- **Para el dueño (21/12), ajustes de GitHub que no se pueden tocar desde las sesiones:** encender «Secret scanning» y «Push protection» (Settings → Advanced Security), «Dependabot alerts», y una regla para `desarrollo` y `main` que no deje forzar ni borrar la rama. Detalle en `docs/auditoria/seguridad-2026-12-21.md`.

- Quitar `'unsafe-inline'` de las normas de contenido del navegador: exige nonces y que todas las páginas se generen
  al momento (más lentas). Decidir antes del sitio real.

## Arreglado

- v0.89.87 (migración 182): un nombre hecho de caracteres que no se ven ya no vale, ni en el perfil ni en «Voy» sin cuenta; y el mes ya no sale partido en el cuadro «Calendario» del inicio (26/12). Prueba 164 y banco de ataques.
- v0.89.76: del 1 al 14 de enero, «Clasificación» enseña cómo ha quedado el año que termina (el palmarés no lo tiene hasta el 15); y los empates a puntos van en el mismo puesto también en «Tú», el resumen del año y el palmarés (25/12). Pruebas en `e2e/calculos.spec.ts`.
- 24/12 (sin versión pública): en la página pública de una salida, el botón para hacerla con tu club o grupo ya no se sale en el móvil.
- 24/12 (sin versión pública): en móviles muy estrechos, la portada y la web de un club ya no se desplazan de lado.
- v0.89.69 (migración 174): una salida sin el punto en el mapa ya no se cancela por eso; lo pone quien la creó al pulsar «Estoy aquí» (24/12). pgTAP 156 y recorrido.
- 24/12 (sin versión pública): en un grupo o club sin estrenar, el inicio ya no ofrece crear la primera salida también debajo de «¿Cuándo salís?».
- v0.89.68: el enlace de «Avisa a tu gente» de una salida borrada lleva al inicio (daba «Por aquí no hay carretera»), y a quien entra nuevo también si ya pasó o se canceló; crear una salida sin elegir día lo dice en rojo (24/12). Pruebas en el recorrido.
- 23/12 (sin versión pública): el texto del buscador de clubes ya no sale cortado en el móvil.
- v0.89.65: quitar un pago (cuotas e inscritos) pregunta antes; en inscritos, «Marcar pagada» en vez de «Sin pagar», y el botón se lee entero en el móvil; el Excel de cuotas pone «42,50 €» (23/12). Pruebas en el recorrido.
- 22/12 (sin versión pública): en un grupo, el logro «Jefe de ruta» se llama «Abre camino» (ahí no hay jefes). Prueba en el recorrido.
- v0.89.58: al pasar de «Entrar» a «¿Se te ha olvidado la contraseña?», el email escrito ya sale puesto; Mi taller dice «ni la junta» / «ni quien lo lleva» (22/12). Pruebas en el recorrido.
- 21/12 (sin versión pública ni migración): no se deja poner una norma con un número que ya tiene otra («Ya hay una norma con el número 1. El primero libre es el 2.»). Se comprueba al guardar, no en la base de datos: dos juntas a la vez aún podrían repetirlo. Prueba en el recorrido de normas.
- 21/12 (sin versión pública): un cargo o un nombre larguísimo sin espacios ya no ensancha `/junta`, `Socios` ni la ficha; los botones «Dar de baja a …» y «Bloquear a …» cortan el nombre con «…» (los de `Formulario`, en toda la app). Las invitaciones ya no desbordaban. Prueba en el recorrido.
- 21/12 (sin versión pública): en una ruta libre que hay que abrir, la primera hora después de salir ya no dice «Pasa lista primero (arriba)» (no hay nada arriba: esa lista la pasa sola la base de datos a la hora); dice que se pasa sola. Prueba en el recorrido.
- 21/12 (sin versión pública): en las cuotas, el botón de quien no ha pagado dice «Marcar pagada» (antes «Pendiente», y al tocarlo marcaba pagada). Prueba en el recorrido.
- 21/12 (sin versión pública): en una salida solo para ciertas motos, el tipo de la tuya se elige allí mismo (o se añade la moto si no hay ninguna), sin ir a Mis motos donde había quien la repetía. Prueba en el recorrido.
- 21/12 (sin versión pública): el medidor ya no apunta `NEXT_REDIRECT` como error. Salía al escribir el código del móvil (`/entrar/codigo`, `trasElCodigo` llamada desde el componente): la navegación va bien, pero el navegador lo ve como «promesa sin recoger». Eran los 3 avisos «promesa» de 15/12 y los 3 de hoy. Prueba en el recorrido de métricas.
- v0.89.57: en el móvil, la salida enseña su nombre, día, hora y punto de encuentro antes que los avisos de la DGT y de peligros; el nombre vuelve a la primera pantalla (21/12). Prueba en el recorrido.
- 21/12 (v0.89.56, migración 168): revisión de seguridad a fondo pedida por el dueño. Envíos de otra web frenados, cookies `Secure`, contraseñas flojas o filtradas fuera, enlace de entrada que caduca a los 90 días, vigilancia de actividad rara en la administración, librerías sin fallos conocidos y `npm audit` en las comprobaciones. Informe: `docs/auditoria/seguridad-2026-12-21.md`.

- 20/12 (sin versión pública): las cuotas enseñan el año en sus fechas («Antes del 31 mar 2027», «Pagada el…», y el recordatorio al grupo). Prueba en el recorrido.
- 20/12 (sin versión pública): en «Entrar», «¿Se te ha olvidado la contraseña?» pasa de arriba del todo a justo debajo del formulario, donde sale el aviso de contraseña incorrecta. Prueba en el recorrido de contraseña olvidada.
- 20/12 (sin versión pública): la página pública de una salida dice «Solo Trail y Naked» cuando tiene tipos de moto marcados (antes solo lo decía la de dentro). Prueba en el recorrido.
- 20/12 (sin versión pública, solo prueba): al reportar una salida, el recorrido comprueba que antes de enviar se dice que quien organiza verá que lo mandas tú (v0.89.52 lo puso sin prueba). Turno de día, salida de reserva «una prueba que falta».
- v0.89.54: el cuadro «Mi taller» del inicio ya no dice «Vacío» si se ha subido algún papel de la moto (20/12).
- v0.89.53: quien se da de alta con Google queda de verdad sin contraseña (la 0.89.52 no le servía; migración 167); «Ábrela a todo el mundo» ya no promete que se apunten de fuera; dos detalles de seguridad leves.
- v0.89.52: quien entró solo con Google puede borrar su cuenta y ponerse contraseña (migración 166); reportar dice antes que quien organiza ve quién lo manda; «Ya no voy» pregunta.
- v0.89.51: «Privacidad» dice que cualquiera puede activar el código del móvil y dónde.
- v0.89.50: las rutas abiertas, en tu calendario (toda España o por provincia).
- v0.89.49: al guardar una salida recién creada sale «Cambios guardados», no otra vez «Salida creada».
- v0.89.47: «Repetirla otro día» en una salida ya hecha, con todo puesto menos el día.
- v0.89.45: el Inicio avisa cuando vuelve una ruta que guardaste.
- v0.89.44: aviso a quien va si cambia el día, la hora o el punto de encuentro, o vuelve una cancelada; nombres con emoji (error #418); anular una invitación devuelve la solicitud; «Tu cuenta» sin club; buscador de la ayuda; y leves de la auditoría completa del 17/12.
- v0.89.43: una ruta ya hecha avisa si el club la vuelve a hacer (también en tus guardadas).
- v0.89.42: «Guardar para hacerla otro día» en las rutas abiertas; salen en «Rutas abiertas».
- v0.89.40: «Prepara la salida» ofrece abrirla a todo el mundo con un toque.
- v0.89.39: en un grupo, «Llévate tus datos» sin cuotas; «Entrar para hacerla con mi club o grupo».
- v0.89.38: la póliza y el permiso de circulación de Mi taller salen en «Tengo un problema en ruta».
- v0.89.37: los papeles de la moto (póliza, permiso de circulación…) se guardan en «Mi taller», solo para su dueño.
- v0.89.36: sin cuenta, la página de una ruta abierta ya hecha ofrece entrar para hacerla con tu club o crear el vuestro.
- v0.89.35: en la página de una ruta abierta de otro club, «Hacerla con <tu club>» crea una salida vuestra con ese trazado.
- v0.89.34: «Rutas que ya se hicieron» se filtra también por dificultad (fácil, media, exigente).
- 16/12 (sin versión pública): el medidor tampoco apunta el «Script error.» a secas (el aviso sin dónde ni qué que da el navegador cuando falla un script de otro origen: extensiones, traductores). Salió una vez, sin sesión, a las 03:04. Prueba en el recorrido de métricas.
- v0.89.32: a quien es de la junta pero no administra el club, la sede, la nevera, el material, las normas o el buzón apagados le dicen que se lo pida a quien administra el club (mejora de la auditoría del 16/12).
- v0.89.28: «Material» en «Perfil»; el aviso al abrir la sede dice la hora de cierre de verdad.
- v0.89.23: el panel de la junta dice «Quieren entrar» (no «Solicitudes de la web») y «Ya es simpatizante y quiere ser socia», «Ya es amigo y quiere ser miembro»… según el género y si es club o grupo; el correo a la junta, igual.
- v0.89.22: en el directo, «X ha dejado de compartir» sin alarma (idea del foro del 10/12).
- v0.89.17: la junta ve si la persona invitada ya ha abierto la invitación («Abierta» o «Sin abrir»).
- 14/12 (sin versión pública ni migración): quien organiza una salida sin punto en el mapa y está apuntado recibe un solo correo la víspera (el aviso de «sin punto»), no ese y el recordatorio. Sin prueba automática: el cron de correos no está en las comprobaciones (no hay `CRON_SECRET`); probar a mano con `CRON_SECRET=prueba-local` y el buzón local.
- 14/12 (sin versión pública): al poner la contraseña de un club nuevo, la presidencia lee «Lo llevas tú.» a secas, sin «como Presidente» (la pantalla de unirse solo enseña el papel a quien llega por invitación). Prueba en el recorrido de crear un grupo.
- v0.89.6: «Quiero ser socio» deja una sola petición pendiente por persona, con el email de su cuenta.
- v0.89.5: el botón que pone el punto del mapa con tu posición se llama «Mi posición» (antes «Estoy aquí», como el de
  llegar, y el día de la salida salían los dos en la misma pantalla); el cuadro «Mi taller» del inicio dice «Vacío» si
  no hay nada apuntado.
- v0.89.4: un club que se hace privado sale del mapa del sitio al momento; la frase de la nevera en «Privacidad».
- 11/12 (sin versión pública): el medidor ya no apunta como error lo que mete el propio navegador del móvil en la página
  (`window.__firefox__`, el modo lectura de Firefox en iPhone): eran 7 avisos de una sola sesión del 9/12, no de Jauría.
- 11/12 (sin versión pública, de administración; migración 153): el filtro de nombres feos vale también para el nombre y el mote
  de las personas (en «Mi perfil» da JAU156; al dar de alta la cuenta no la rompe: queda «Sin nombre»). Para personas no mira
  las palabras pegadas dentro de otras (frenaba «Pollán», «Nazario»).
- v0.88.4: la racha no cuenta como «no saliste» los meses de antes de entrar; los correos de una salida sin «apuntado».
- v0.86.3: en un grupo, la ayuda sin preguntas de club y con sus temas; sin «Lo que usa el grupo» vacío; sede, nevera, normas y buzón llevan al inicio.
- v0.80.1: la pantalla de una invitación con email dice que ya se le ha mandado por correo (no se la mandan dos veces).
- v0.75.0: la radio de la ruta sigue con el móvil bloqueado en la app de Android (oír, y hablar con el botón del casco o el aviso), y guía «Hablar en ruta con el móvil bloqueado» (también Zello o WhatsApp para el directo).

- v0.74.6: aviso (campana y correo de la tarde) a quien lleva una salida que hay que abrir y sigue sin punto en el mapa.
- v0.74.5: el simpatizante o aspirante que pasa a socio se entera (campana, móvil y correo).
- v0.73.4: el inicio no pide la foto dos veces a quien acaba de llegar; el cartel de moto robada dice «la app que usa»
  el club.
- 7/12 (sin cambio de versión): el aviso de rezagado ya no intenta vibrar antes de que se toque la pantalla ni con «menos
  movimiento» (el navegador lo bloqueaba y lo apuntaba como error en la consola).
- v0.68.1: el aviso de rezagado sin nadie que abra se mide desde quien lleva la salida (antes, en salidas pequeñas sin
  papeles, no saltaba nunca).
- v0.65.1: al crear una salida sin el punto en el mapa, aviso en rojo de que sin él no se podrá abrir y se cancelaría
  sola (antes decía «Si quieres»); «Apunta tu moto» hecho si se dijo la moto al crearse la cuenta.
- v0.63.20: «Quiero ser socio» donde el simpatizante choca con «solo para los socios» (chat, socios, La Manada,
  resumen); el papel entero en la cabecera del móvil («Simpatizant» salía cortado).
- Migración 107: los topes de motos, avisos a la administración y denuncias ya no se saltan con muchas peticiones a la vez (lo encontró Toni el 5/12).
- v0.63.18: los primeros pasos del inicio dicen «ya sales a rodar», sin género.
- v0.63.19: «Lo que se mueve en tu club» ya no invita a apuntarse a quien va o la organiza: le dice «Vas a … con N más» (y «¿Te vienes?» a los demás).
- v0.63.16: cada reto cumplido sale en su mes (en España salía el día 1 del siguiente, y los de diciembre se iban a la
  temporada siguiente del historial) y dice «Reto de noviembre: …»; «Va Rosa» en el texto de los correos.
- Migración 105: la clasificación de toda Jauría ya no nombra los clubes privados (lo encontró Toni el 4/12).
- v0.63.12: «Cuándo salimos» en la web pública sin salidas abiertas (migración 101) y qué cuenta en «En Jauría» para un grupo.

- v0.63.3: en un grupo, quien no lleva el grupo ve «Proponer la salida» en el botón (antes «Crear la salida»).
- v0.63.2: en un grupo, «En Jauría» dice «tu grupo» y la ayuda de la Liga ya no dice «entre 10 en un grupo y entre 5
  en un grupo».
- v0.63.1: «Como el móvil» dice cómo está el móvil ahora, sin marcar un instante la opción que no es y siguiendo al
  botón de arriba (la mejora del 3/12); en los grupos, «En masculino/En femenino» y la ayuda sin socias ni presidentas;
  «Liga de clubes y grupos»; el logro «El alma de la manada».
- v0.62.10: comprobaciones de accesibilidad en la prueba de recorrido (contraste y nombres de botones, enlaces y campos en
  entrar, inicio, salidas, una salida, perfil y la web del club, en tema oscuro y claro); botones de compartir, verde de
  «éxito» y opción elegida del tema claro con contraste suficiente. Lo que queda por mirar con el mismo revisor: el resto
  de pantallas (junta, chat, La Manada, administración) y los correos.
- v0.62.9: los papeles en femenino («Socia», «Presidenta», «Jefa de ruta») para quien lo elige en Perfil.
- v0.62.7: «Recordarlo a todos en el grupo» en Cuotas: un solo mensaje de WhatsApp para el grupo, sin nombres.
- v0.62.6: los avisos en amarillo se leen en el tema claro; /clubes sin resultados habla de clubes y grupos.
- v0.62.5: la junta retira también la foto de las otras motos de alguien («Retirar la foto» en «Sus otras motos» de
  la ficha, con confirmación; borra el fichero y queda en el registro de moderación).
- v0.62.4: tope diario de puntos en las salidas sin quien organiza (200 por persona y día, ajustable en /admin/manada).
- v0.62.3: los documentos adivinan su tipo por el nombre del fichero.
- v0.62.1: los leves de la auditoría completa (26): salidas en marcha e inscripciones, «no fue» ya no cuenta como
  que va, «Estoy aquí» no vale en otra salida en 3 horas (JAU088), documentos, enlace de entrada, chat de junta,
  encuestas, vCard vacío, administración (roles y planes con nombre, buscador, año gratis, logros, historial,
  laboratorio, confirmaciones, `/admin` sin sesión), «Hasta pronto», borrar la cuenta, correo de respuesta a un
  aviso, `/resumen` del simpatizante y los datos de ejemplo.
- v0.61.4: lista de espera también en las salidas con inscripción (y aviso de hueco al quitarse una inscripción);
  «Quitar mi inscripción» ya no sale con la ruta empezada y dice el motivo de verdad.
- v0.61.1: «Pedir parada» en ruta (la mejora del 2/12); Excel de cuotas sin simpatizantes ni en clubes sin cuotas;
  «La han leído N de M» sin contar al autor; «Anular invitación» con confirmación.

- v0.60.7: la Liga pública solo con salidas de quien organiza; a la junta la nombra solo la presidencia (también al
  invitar); un solo cupo en las salidas con inscripción; el resumen de la ruta con una salida por persona y día también
  a la misma hora; «Tengo un problema en ruta» avisa de que lo lee todo el club (ya estaba en `/privacidad`).

- v0.60.5 (auditoría completa del 1/12): «Quiero unirme» y «Crea tu club» por la API sin control antirrobots; la
  limpieza de solicitudes viejas que no borraba ninguna; la junta cambiándose el cargo; «1.200» en cuotas; el carné del
  QR en un club sin cuotas; la foto que se perdía al pulsar «Guardar» mientras se preparaba; la administración en el móvil (título, cabecera, «En boxes» con confirmación); logros y
  avisos con palabras de grupo; textos en masculino; el nombre del club partido en el menú del ordenador.
- v0.60.2: los leves del 1/12 (fecha ya vencida en «Mi taller», casilla del cuaderno, vitrina que se llena sola,
  «Si bloqueas a esta persona», exclusivos sin «100 %») y las mejoras propuestas: fechas vencidas arriba y en rojo,
  y cómo dejar que el móvil recuerde la contraseña nueva.
- v0.60.1: tras recuperar la contraseña ya no queda frenado «Entrar» (media); casilla de km menores solo con km
  apuntados; «Hasta pronto» sin «otros clubes» si no queda ninguno.
- v0.59.2: salida «solo socios» explicada al simpatizante; textos neutros; sin aviso a quien canceló su salida;
  sin «Vas 1º» con todo el grupo a cero; «Hoy» y «Mañana» en el calendario.
- v0.59.1: quien crea una salida limitada por tipo de moto queda apuntado (antes se cancelaba sola: grave); salida
  pasada sin «quedan N plazas»; «quien la propone» en los grupos; «1 apuntado».

- v0.55.0: salidas que se quedaban como hechas sin hacerse (abrir la ruta en el punto de encuentro, cancelación sola,
  solo cuenta quien llegó, unirse por el camino); «Ya estoy en casa» y resumen de la ruta; Mi taller por km y cuaderno
  para imprimir.
- v0.54.0: «Quiero ser socio» del simpatizante; enlaces que se tocan en las salidas y el chat; marca «Con inscripción»
  en las tarjetas; ayuda que encuentra palabras con faltas; en la administración, lista de los últimos usuarios sin
  buscar y la invitación de presidente por correo a quien pidió el club (las denuncias ya llevaban a su club).
- v0.53.0: freno propio en «Entrar»; formularios sin cuenta solo por el servidor (con el control antirrobots);
  correo comprobado para quien entra por el enlace abierto; métricas limpias; la galería no gasta el cupo del club;
  Liga con tope diario; `script-src-attr 'none'`; quitar de la lista; sin puntos negativos; el rango se recalcula al
  deshacer; registro con nombres; invitaciones de presidente con lista y «Anular»; sin «Salida nueva» al simpatizante.
- v0.52.0: mapas nuevos.

- v0.51.0: club desactivado con su mensaje; papeles de un grupo sin confusión («Ayuda a llevarlo», «La propone»);
  tabla de clubes en la administración; corregir apuntes de Mi taller; el simpatizante se inscribe en salidas abiertas.

- v0.50.1: inscripción repetida por teléfono; encuestas que se vuelven a abrir; fotos que no caben, con aviso; «hecho»
  que se quedaba pegado; km del taller por debajo del anterior; web sin apartados vacíos; coordenadas y apartados sin
  texto, con aviso; ficha sin «Presidenta/Presidente» repetido; «Lo he leído» del autor; carné y cuota con fecha pasada;
  quien ya no es del club ve por qué; contraseña corta avisada por la app, no por el navegador.

- v0.50.0: «+N puntos» solo en salidas que los dan; salida cancelada sin «Vas a esta salida»; «Quiero unirme» repetido
  no se guarda; bienvenida sin repetir al volver y sin género; año de fundación en el futuro, matrícula larguísima o
  repetida y dos ITV en la misma moto, con aviso; «Liga de clubes y grupos», «tu club o grupo» en la baja y Excel sin
  «Cargo» en un grupo; ejemplo de «Otra web». Mejoras: avisos de gente nueva para la junta (campana y correo), lista
  de espera en salidas completas y «Hecha: renovar» en Mi taller.

- v0.49.2: tres trampas de puntos en los grupos (salida comodín cambiando la fecha, Liga y meta de km sin la regla del
  día de antelación, creador que se borra la cuenta) y las salidas de quien deja de organizar siguen contando;
  apuntarse con cualquiera de tus motos; cartel solo para quien organiza; «1.200 €» y «38.000 km» en Mi taller y
  fechas imposibles; borrarse de una salida quita la inscripción; salidas a más de 3 años; teléfonos con 0034;
  mensaje de cuenta suspendida al entrar; confirmaciones al cambiar o cerrar el enlace de entrada, descartar
  solicitudes, retirar fotos o textos, cerrar encuestas y quitar «Lo lleva»; el correo «Lo que se mueve» no llega a
  quien acaba de entrar ni a quien ha entrado hace poco; los correos se contestan a hola@jauria.club.

- v0.49.0: de grupo a club ya no puntúan las salidas de última hora; enlace público de una salida privada; botones de
  la invitación con email largo.
- v0.46.1 y v0.46.2: ver `CLAUDE.md` («Auditoría por roles»).
