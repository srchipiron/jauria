# CLAUDE.md — Jauría

**Jauría · la app para rodar en grupo.** (Antes «la app de tu motoclub»; el dueño la quiere para el mayor número de gente: clubes, grupos y amigos.) Herramienta para que un motoclub lleve el club desde un solo sitio: web pública, espacio privado de los socios, roles, noticias, chat y salidas. Cada club la administra por su cuenta; una sola instalación para todos los clubes.

El plan completo, la competencia y las decisiones están en `docs/PLAN.md`. Léelo antes de proponer o construir nada.

## Estado

Fase 1 (23/11/2026): **base y prototipo para enseñar a una junta**. Hay web pública del club, entrada con email y contraseña, inicio del socio, salidas con «me apunto», panel de la junta (noticias, salidas, solicitudes y socios) y la página «Cómo instalarla». Todo en local; sin dominios comprados ni nada publicado.

Además (23/11/2026, solo en local, ver «Paso 3»): alta de socios por invitación, editar y cancelar salidas, directorio y fichas de socios con «Mi perfil», y mapa con punto de encuentro y ruta desde GPX.

Fuera todavía: cuotas, documentos, avisos push, subdominios por club (hoy `/c/<club>`), cobros, IA, recuperar contraseña olvidada (necesita correo), ajustar permisos por rol o por persona desde la app (la base de datos ya lo admite), y carné con QR.

## Decisiones firmes

- Primero **web instalable**; el salto a las tiendas (envoltorio) viene después.
- Club piloto: **Sabinal (Almería)**.
- Dirección: `jauria.club`, cada club en `nombre.jauria.club`.
- Interfaz y documentación en **español**; hablar al dueño siempre en español y sin jerga técnica.
- Cuantos menos clics mejor: no esconder pantallas en desplegables.

## Propuesto, sin confirmar

- Tecnología: es la que ya está montada (abajo). El dueño no la ha confirmado expresamente.
- Alcance y precios de la primera versión: ver `docs/PLAN.md`.
- Reparto de permisos por rol: el de `docs/PLAN.md`, con un cambio: la **junta también puede crear salidas** (para que el panel sirva entero con un usuario de junta). Cada club puede tener el suyo.
- El simpatizante no puede apuntarse a salidas desde la app (ve lo mismo que la web pública).

## Forma de trabajo (aprobada por el dueño el 23/11/2026)

Tres sitios separados; ningún cambio llega a los socios sin pasar antes por pruebas, y los datos reales no se mezclan con los de ejemplo.

| Sitio | Para qué | Datos | Estado |
|---|---|---|---|
| Ordenador del dueño | Construir y probar | Ficticios | Montado |
| Pruebas (internet, `https`) | Verla en el móvil, enseñarla, probar antes de publicar | Ficticios | Montado: `https://pruebas.jauria.club` (y `https://jauria-pruebas.vercel.app`) |
| Real | Lo que usan los socios | Reales | Sin montar |

Camino de un cambio: ordenador → GitHub (repositorio privado) → comprobaciones automáticas (`.github/workflows/comprobaciones.yml`: tipos, pruebas de base de datos, construcción y recorrido en móvil) → pruebas → visto bueno del dueño → real. Rama `desarrollo` para pruebas y `main` para real. Los cambios de base de datos van siempre por migraciones, nunca tocando la base real a mano.

Servicios propuestos: GitHub; Supabase en la nube con dos proyectos (pruebas en plan gratuito, real en Pro, región europea); alojamiento en Vercel (**decidido el 25/11/2026: se queda en Vercel**, gratuito hasta cobrar y Pro desde mayo de 2027; Fly.io y los demás descartados, ver `docs/DESPLIEGUE.md`; antes: Render era la alternativa: el dueño lo conoce y le gusta; se descartó montarlo el 23/11 para decidir esto con calma); correo con Resend o Brevo; dominio `jauria.club`. **Nada de esto está contratado ni creado todavía.** Las cuentas y contraseñas las crea el dueño.

Orden: 1) GitHub y comprobaciones automáticas · 2) sitio de pruebas · 3) pantallas de alta de socios y recuperar contraseña · 4) sitio real y parte legal (aviso legal, privacidad, contrato de tratamiento de datos con cada club) antes de que entre Sabinal.

Paso 1 hecho (23/11/2026): repositorio privado `https://github.com/srchipiron/jauria` (remoto `origin`, rama `desarrollo`); las comprobaciones automáticas pasan en GitHub (unos 3 minutos). Todavía no existe la rama `main`: se crea al montar el sitio real. En este equipo no está la herramienta `gh`; el resultado de las comprobaciones se mira en la pestaña «Actions» del repositorio. GitHub exigirá verificación en dos pasos en la cuenta a partir del 31/12/2026: la tiene que activar el dueño.

Paso 2, sitio de pruebas (23/11/2026):
- **Base de datos, hecha.** Supabase en la nube: organización «Jauría» (plan gratuito) y proyecto `jauria-pruebas` (referencia `xaqslurfikonzbesmyru`, Europa, `https://xaqslurfikonzbesmyru.supabase.co`). Tiene la estructura y los datos de ejemplo. Comprobado desde fuera: lo público se ve sin sesión, lo privado no, y un socio de ejemplo entra.
- Los usuarios de ejemplo de pruebas tienen **otra contraseña**, distinta de la local: está en `.env.pruebas` (fuera de git), junto con la dirección y la clave pública del proyecto.
- El registro libre está apagado en ese proyecto (Authentication > Sign In / Providers), como en local.
- La carga se hizo pegando el SQL en el editor de Supabase, así que **el proyecto no tiene historial de migraciones**. Cuando se automatice con `supabase db push`, antes hay que marcar las dos migraciones como aplicadas (`supabase migration repair --status applied …`).
- La contraseña de la base de datos la generó Supabase y no está guardada en ningún sitio; se cambia en los ajustes del proyecto si hace falta.
- El plan gratuito pausa el proyecto tras una semana sin uso: se reactiva desde el panel de Supabase.
- La conexión directa de Claude con Supabase (MCP) solo alcanza a la organización «Mbl-test», no a «Jauría».
- **Alojamiento, hecho.** Vercel, cuenta del dueño «ramix10-6319» (plan Hobby, gratuito: no admite uso comercial, vale solo mientras sean pruebas). Proyecto `jauria-pruebas`, conectado a GitHub con acceso solo al repositorio `jauria`. Dirección: **`https://jauria-pruebas.vercel.app`**. Variables puestas en Vercel: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (la clave pública). Esa dirección está puesta como «Site URL» en Supabase.
- Cada subida a la rama `desarrollo` se publica sola en pruebas. **Vercel no espera a las comprobaciones de GitHub**: publica aunque fallen. Pendiente de decidir si se encadena (publicar solo si pasan).
- Comprobado desde fuera (23/11/2026): portada, web de los dos clubes, entrar, instalar, manifest e iconos responden; lo de socios no sale sin sesión; las pantallas privadas mandan a entrar; en la versión publicada no salen los botones de usuarios de ejemplo. **Sin comprobar:** entrar con un usuario y la instalación en un móvil real (lo prueba el dueño).

Paso 2 terminado.

Paso 3 (a medias, 23/11/2026):
- **Alta de socios por invitación, hecha en local.** La junta crea la invitación en el panel (nombre, rol y email opcional), pasa a una pantalla con el enlace, «Enviar por WhatsApp», «Copiar» y un QR, y la persona invitada abre el enlace (`/c/<club>/unirse/<secreto>`), se crea la cuenta y queda dentro. Quien ya tiene cuenta por otro club la acepta con ella. Las solicitudes de la web se pueden «Invitar» (como aspirante) o «Descartar». No hace falta servicio de correo.
- El registro libre sigue apagado: la cuenta del invitado la crea el servidor con la **clave de servicio** (`SUPABASE_SERVICE_ROLE_KEY`, solo en `lib/supabase/servicio.ts`) y solo con una invitación válida delante.
- **Editar y cancelar salidas, hecho en local.** Quien organiza salidas tiene «Editar o cancelar la salida» en el detalle. Cancelar la deja a la vista como cancelada y conserva los apuntados; se puede volver a poner en pie. Al crear una salida se pasa a esa pantalla.
- **Fichas de socios, hecho en local.** Menú de abajo: Inicio · Salidas · Socios · (Junta) · Perfil («Cómo instalarla» pasa a estar dentro de Perfil). «Socios» es el directorio; cada socio tiene su ficha; «Perfil» es donde cada uno pone sus datos. En la ficha, quien gestiona socios cambia el rol y el cargo o da de baja (la baja no borra la cuenta; para volver se le invita de nuevo). Teléfono y contacto de emergencia van aparte (`perfiles_reservados`): ver «Base de datos».
- **Mapa, punto de encuentro y ruta, hecho en local.** En «Editar salida»: marcar el punto tocando el mapa, con «Estoy aquí» o pegando coordenadas; importar un GPX (se lee en el propio móvil y se aligera a 1500 puntos como mucho) y, si se quiere, un enlace a la ruta en otra app. En el detalle: mapa con el punto y la ruta, enlaces para llegar con Google Maps, Waze y Apple Maps, descarga del GPX y el enlace a la otra app. En la web pública, las salidas abiertas con punto llevan «Cómo llegar».
- **Web del club a su gusto, hecho.** Quien administra el club tiene «Web del club» en el panel (`/junta/web`): logo, foto grande de portada, color (8 propuestos u otro), nombre, lema, «quiénes somos», localidad, año, y contacto y redes (email, teléfono, Instagram, Facebook, otra web). La portada pública enseña la foto de fondo, el logo y los contactos.
- **Noticias con fotos, hecho.** Hasta 6 fotos por noticia (la primera hace de portada), «fijarla arriba», párrafos y enlaces que se pueden tocar. Las tarjetas enseñan foto, título y principio del texto y llevan a la noticia completa (`/c/<club>/noticias/<id>`, vale para la web pública y para socios). En el panel hay «Noticias publicadas» para corregir, cambiar fotos o borrar.
- Las fotos se reducen en el propio móvil antes de subir (1600 px, unos 300 KB) y van al **almacén de Supabase, cubo público «club»**, como `<id del club>/<nombre al azar>`. **El cubo es público**: una foto se abre con su dirección aunque la noticia sea solo de socios (la dirección no se puede adivinar). No usarlo para documentos reservados; cuando lleguen los documentos del club harán falta un cubo privado y enlaces firmados.
- **«Lo he leído», hecho.** En la noticia completa el socio pulsa «Lo he leído»; en el inicio las que no ha marcado llevan «Sin leer». Quien publica noticias ve «La han leído N de M» y quiénes. Abrir la noticia no la marca: es voluntario.
- **Límites de imágenes, hecho.** El servidor reprocesa siempre cada imagen antes de guardarla (`lib/fotos-servidor.ts`, con `sharp`): fotos a 1600 px, portada a 1920 px, logo a 512 px, todo en WebP y sin datos ocultos (una foto de móvil de 4 MB queda en unos 100 KB). El cubo no admite más de 1 MB por fichero ni otro formato que WebP. Cada club tiene un tope (`clubes.limite_imagenes`, 300 de partida) que solo cambia Jauría; «Web del club» enseña cuántas lleva.
- El mapa usa **Leaflet con las teselas públicas de OpenStreetMap** (gratis, sin clave). Vale para pruebas y poco uso; para el sitio real con tráfico hay que pasar a un proveedor de teselas (su política de uso lo pide). No hay buscador de direcciones.
- **Estado del sitio de pruebas (23/11/2026, tarde):** su base de datos tiene aplicadas las migraciones 1 a 6 y los datos de ejemplo de fichas y ruta, y **ya tiene historial de migraciones** (registrado a mano en `supabase_migrations.schema_migrations`, las 6 como aplicadas). **Le faltan las migraciones 7 y 8**, y el código publicado sigue siendo el antiguo (el de después del paso 2): en local hay commits sin subir.
- **Para publicar sin pegar nada a mano (pedido por el dueño):** en Supabase, proyecto `jauria-pruebas` > Settings > Integrations, hay dos conexiones que tiene que autorizar él con un clic cada una (son ventanas emergentes que Claude no puede abrir ni manejar): **«Connect GitHub»** (aplica las migraciones del repositorio al subir; elegir `srchipiron/jauria`, rama `desarrollo`, carpeta de trabajo la raíz) y **«Install Vercel integration»** (Supabase mantiene las claves en Vercel, incluida `SUPABASE_SERVICE_ROLE_KEY`). El 23/11 por la tarde aún no estaban conectadas. Sin ellas: las migraciones se aplican pegando el SQL en el editor (el dueño pega y Claude ejecuta; los textos cortos sí los puede poner Claude en el editor) y la clave secreta la pega el dueño en Vercel.
- **No subir a `desarrollo` sin que la base de pruebas tenga las migraciones**: Vercel publica al momento y fallarían las pantallas nuevas.
- **Pendiente del paso 3:** recuperar contraseña (necesita servicio de correo).

- **Foto del socio y foto de su moto, hecho en local.** Se suben desde «Mi perfil». La cara sale en redondo (componente `Avatar`) en la cabecera, el directorio, «quién va» y el panel; la moto, en grande en la ficha. Son **opcionales**: mientras falte alguna, el inicio lo recuerda con un aviso (el dueño planteó hacer obligatoria la de la moto; sin decidir). Cada socio sube a su carpeta del almacén (`u/<su id>/`, 6 ficheros como mucho) y `perfiles.foto_ruta` / `moto_foto_ruta` solo admiten rutas propias (JAU052).
- La integración de Supabase en Vercel **no sirve para enlazar el proyecto que ya existe**: su asistente solo ofrece crear una base de datos nueva (de pago). Se cerró sin contratar nada. La clave secreta en Vercel la pega el dueño a mano, una vez.
- **Tipos de moto, hecho en local.** `perfiles.moto_tipo` (trail, naked, deportiva, custom, turismo, scooter, enduro, clásica, otra), que se elige en «Mi perfil» con todos a la vista. Cada tipo tiene su dibujo (`components/icono-moto.tsx`; son siluetas sencillas, mejorables en el rediseño). Una salida puede limitarse a ciertos tipos (`salidas.tipos_moto`, vacío = cualquiera): quien no tiene ese tipo, o no ha dicho el suyo, no puede apuntarse (JAU025) y la pantalla se lo explica.
- **Versión y novedades, hecho.** Al pie de todas las pantallas (`components/pie.tsx`) sale «Jauría vX.Y.Z», el entorno (**desarrollo**, **pruebas** o **final**) y un enlace a `/novedades`. La versión y los textos están en `lib/novedades.ts`. El entorno se saca de `NEXT_PUBLIC_ENTORNO` (`local`, `pruebas` o `real`); si no está, con la base local es «desarrollo» y en cualquier otro caso «pruebas»: **el sitio real tiene que llevar `NEXT_PUBLIC_ENTORNO=real`**. En Vercel se enseña además el commit publicado.
- **Mote, hecho.** `perfiles.mote`: si está puesto, es lo que se enseña en vez del nombre (saludo, cabecera, directorio, «quién va», lecturas, ranking); usar siempre `nombreVisible()` de `lib/tipos.ts`. En la ficha salen los dos.
- **Firmas de las noticias, hecho.** Cada noticia enseña «Publicada por…» y «Modificada por… el…» (`noticias.editada_por` y `editada_en`, que pone la base de datos; fijar arriba no cuenta como modificar). Lo ven los miembros del club; **quien entra desde fuera no ve nombres de socios** (decisión de privacidad de Claude, sin confirmar con el dueño, que pidió que lo vieran «todos»).
- **Ranking, hecho.** `/c/<club>/ranking`, enlazado desde «Socios»: 10 puntos por salida celebrada a la que se fue y 1 por cada 10 km de ruta; «este año» o «desde siempre». «Ir» es la lista si se pasó; si no, estar apuntado (v0.15.0).
- **Al sitio de pruebas le faltan ahora las migraciones 7 a 11** y los datos de ejemplo nuevos del final de `seed.sql` (tipos de moto, motes y tres salidas ya celebradas).

- **Rediseño visual (v0.7.0), hecho en local.** Clases propias en `app/globals.css`: `fondo-club` (resplandor del color del club), `titular` (titulares gruesos, inclinados y en mayúsculas), `franjas`, `brillo` y `aparece`. Menú de abajo flotante, tarjetas y botones con más cuerpo, recuadro de fecha tipo dorsal, próxima salida destacada en el inicio con «faltan N días». `components/fondo-generico.tsx` es la portada genérica (un dibujo con el color del club) para clubes sin foto. La portada de Jauría enseña los clubes como tarjetas con su imagen y saca un buscador a partir de 7 clubes (enseña 24 como mucho). Página de ayuda en `/c/<club>/ayuda` (roles y consejos), enlazada desde «Perfil».
- Sin comprobar a ojo tras los últimos retoques: las tarjetas de clubes de la portada y la portada genérica.

- **Chat (v0.8.0), hecho en local.** `chat_mensajes` con dos canales por club: `general` (quien tiene `privado.ver`) y `junta` (quien tiene `socios.gestionar`). Pantalla `/c/<club>/chat` en el menú de abajo; el canal de junta va con `?canal=junta`. **No usa realtime**: la pantalla pide los mensajes nuevos cada 4 segundos a `chat/mensajes` (`components/chat.tsx`). Cada uno borra los suyos y quien gestiona socios modera. Faltan, y hacen falta antes de ir a las tiendas: denunciar mensajes, bloquear usuarios, avisos de mensajes nuevos, chat por salida y privados.
- **Cartel de la salida (v0.9.0), hecho en local.** `salidas.cartel_ruta` (imagen del club, JAU050). Se sube en «Editar o cancelar la salida» → «Subir cartel»; sale en grande en la salida y de fondo en la próxima salida del inicio. Quien tiene `salidas.organizar` ya puede subir imágenes al almacén del club.
- **Galería de la salida (v0.10.0), hecho en local.** `salida_fotos`: cuando la salida ya ha empezado, cualquier miembro con `privado.ver` sube fotos (6 de cada vez, 12 por persona y salida, 200 por persona y club). Los ficheros van a la carpeta del club como `g.<id del socio>.<al azar>.webp` y cuentan para el tope del club. Cada uno borra las suyas; quien organiza salidas, cualquiera.
- **La moto del día (v0.10.0), hecho en local.** `votos_moto_del_dia`: quienes fueron a la salida votan la moto de otro asistente (un voto, que se puede cambiar). Cada uno ve solo su voto; el recuento sale de `public.moto_del_dia(salida)`. Interpretación de Claude de «la moto del día en las rutas»; sin confirmar con el dueño. No suma puntos al ranking.
- **Calendario del club (v0.10.0), hecho en local.** `/c/<club>/calendario?mes=AAAA-MM`, enlazado desde «Salidas». Un mes a la vista con las salidas de cada día; es por donde se llega a las salidas ya celebradas (galería y moto del día).
- **Datos prácticos de la salida (v0.10.0), hecho en local.** `salidas.comida`, `precio`, `repostaje`, `vuelta`, `llevar` (texto libre) y `dificultad` (facil, media, exigente). Se ponen en «Editar la salida» y salen en la salida como «Datos prácticos».
- **Ubicación en directo (v0.11.0), hecho en local.** `ubicaciones`: una fila por persona y salida con su última posición. En la salida, desde 2 horas antes hasta 14 después, quien va pulsa «Compartir mi ubicación» (`components/en-directo.tsx`): el móvil pide permiso y la pantalla manda la posición cada minuto y pide las de los demás cada 30 segundos (`salidas/[id]/ubicaciones`). La ven solo los apuntados y quien organiza; a las 3 horas deja de enseñarse y al dejar de compartir se borra. **Límite de ser una web:** solo funciona con la pantalla de la salida abierta y el móvil encendido (se pide al móvil que no apague la pantalla); seguir en segundo plano necesita la app de las tiendas. Sin probar en un móvil real en marcha. Es un dato personal sensible: tiene que salir en la política de privacidad antes del sitio real.
- **Administración de Jauría (v0.12.0).** `/admin`, solo para quien está en `private.administradores` (se añade a mano en el editor SQL; la app no puede tocar esa tabla). A cualquier otro `/admin` le da «no existe». Clubes (lista con socios, presidencia, imágenes y avisos; crear club con la invitación de su presidente; ficha con datos, dirección, activo, tope de imágenes, nueva invitación de presidente, gente del club con rol y alta/baja, y borrar el club escribiendo su dirección), Usuarios (buscar por email, nombre o mote; en qué clubes está; poner una contraseña temporal, que se enseña una vez) y Avisos. Todo pasa por funciones `public.admin_*` que empiezan con `private.exigir_admin()`: comprueba (si no, JAU090) y **actúa como sistema el resto de la transacción** (vacía la sesión), así que las reglas de los socios no le estorban. Las contraseñas y el borrado de imágenes del almacén los hace `lib/acciones-admin.ts` con la clave de servicio, después de comprobar `soy_admin()`. Desde la ficha de un club, «Entrar en el club para arreglar»: la administración tiene en **todos los clubes activos todos los permisos menos apuntarse** (migración 19, en `private.puede` y `private.clubes_con`), y en las pantallas del club sale como «Administración de Jauría». En los clubes donde además es socio también tiene todo. Quien administra y no es de ningún club entra directo a `/admin`; si es de alguno, tiene «Administración de Jauría» en «Perfil». En local: `admin@jauria.test`. En pruebas: el dueño.
- **Invitación de presidente:** solo la crea la administración (al crear un club o desde su ficha). Quien la acepta entra ya como presidente (marca `jauria.canje` en `invitacion_aceptar`). Desde un club no se puede invitar como presidente (JAU030).
- **Avisar de un problema (v0.12.0).** `incidencias`: en «Perfil» → «Avisar de un problema o pedir ayuda» (`/c/<club>/avisar`) cualquiera manda un aviso a la administración de Jauría (no a su junta) y ve la respuesta allí mismo. Como mucho 10 abiertos por persona (JAU092).
- **«Organiza» y chat de dudas de cada salida (v0.12.0).** El detalle de la salida dice quién la organiza (`salidas.creado_por`, con enlace a su ficha). Debajo, «Dudas sobre la salida»: el chat con canal `salida` y `salida_id` (migración 18), que leen y escriben quienes ven lo privado del club, vayan o no; moderan quien gestiona socios y quien organiza salidas.
- **Repaso general (v0.13.0, 23/11/2026).** Dos revisiones (seguridad y pantallas). Migración 20, «refuerzos»:
  - En un club solo se entra aceptando una invitación (JAU043): antes una junta podía meter a cualquiera y leerle el teléfono.
  - Las invitaciones de presidente solo las ve la administración.
  - La ubicación solo la ve y la comparte quien sigue en el club, y las posiciones de más de un día se borran.
  - Galería: 40 fotos por persona y club.
  - «Quiero unirme» con freno (JAU044).
  - Los perfiles de quien se dio de baja dejan de verse.
  - Sin sesión no se usa el esquema `private`.
  - Permisos de tabla justos. **Ojo: desde la 20, las tablas nuevas de `public` nacen cerradas para `anon` y `authenticated` (default privileges); cada migración tiene que hacer sus `grant`.**
  En la app:
  - La invitación con email exige ese email.
  - Cabeceras de seguridad en `next.config.ts`.
  - Confirmación antes de dar de baja o borrar una noticia.
  - Las salidas que han empezado siguen a la vista 12 h («En marcha»).
  - La ubicación no manda posiciones de hace más de 2 min, aguanta cortes de GPS y se deja de compartir al salir de la salida (a los demás se les enseña la de los últimos 20 min).
  - El chat no salta al abrir una salida, y en el móvil Intro hace salto de línea.
  - El saludo usa el mote entero.
  - Quien está en varios clubes cambia de uno a otro desde «Perfil».
  - «Entrar» explica qué hacer si se olvida la contraseña.
  - `NEXT_PUBLIC_SITE_URL` (opcional): si está puesta, los enlaces de invitación la usan en vez de las cabeceras de la petición; conviene ponerla en el sitio real.
- **Lo pendiente de la revisión, hecho (v0.14.0, 24/11/2026).** Migración 21:
  - **La administración exige verificación en dos pasos.** La sesión tiene que ser `aal2` (código de una app tipo Google Authenticator); `private.es_admin()` lo comprueba.
    - `public.estado_admin()` dice si administra y si le falta el código: el marco de `/admin` enseña entonces `components/verificacion-en-dos-pasos.tsx`, que da de alta la app con un QR la primera vez y luego pide el código.
    - Con solo la contraseña, la cuenta de administración es una cuenta normal.
    - En local está encendido en `config.toml` (`[auth.mfa.totp]`); en la nube viene encendido.
    - Si el dueño pierde el móvil: se borra su factor en Supabase > Authentication > Users y vuelve a darse de alta.
  - **Registro** (`private.registro_admin`): cada función `admin_*` que cambia algo deja su anotación, también la contraseña temporal. Se ve en la portada de `/admin`. Lo que la administración cambia dentro de un club con las pantallas normales no queda anotado.
  - Sin sesión solo se leen las columnas públicas de clubes, noticias y salidas (`COLUMNAS_NOTICIA`; sin quién escribió o creó). **Ojo: una columna nueva en esas tablas no la ve quien no ha entrado hasta que se le dé `grant select (columna) … to anon`.**
  - Quien organiza salidas solo sube y borra carteles (ficheros `cartel.…`) y retira fotos de galería.
  - Votar la moto del día y borrar fotos avisan si fallan (`?aviso=` en la salida).
  - La noticia completa lleva el menú de abajo para los socios.
  - `ES_UUID` y `COLORES_DE_CLUB` viven en `lib/tipos.ts`.
  - La prueba de recorrido da de alta el segundo paso calculando el código (`codigoDelMovil` en `e2e/recorrido.spec.ts`).
  **Queda:** registrar también lo que la administración cambia dentro de los clubes.
- **Pasar lista, calendario y ayuda con buscador (v0.15.0, 24/11/2026).** Migración 22:
  - `asistencias.fue` (nulo = no se ha pasado lista, cuenta como que fue). Solo la pone `public.pasar_lista(salida, fueron[])`: quien tiene `salidas.organizar`, cuando la salida ya ha empezado (JAU074, JAU075). Se marca la lista entera de una vez y se puede corregir.
  - El ranking y la moto del día cuentan `fue is not false`. Si al pasar lista alguien no fue, sus votos dados y recibidos se borran (disparador `z_tras_lista`).
  - En la salida: sección «Pasar lista» para quien organiza; «Quién fue (N de M)» y «no fue» atenuado.
  - «Añadir a mi calendario»: `salidas/[id]/salida.ics` (evento con avisos el día antes y 2 h antes; dura 6 h por defecto).
  - Ayuda con buscador por palabras (`lib/ayuda.ts` con las preguntas y `components/buscador-ayuda.tsx`): sin tildes ni mayúsculas, todas las palabras tienen que salir. **Al añadir una función, añadir su pregunta.**
  - El chat de dudas de una salida pide mensajes cada 15 s (el general, cada 4).
  - Una sola lista de roles: `ORDEN_ROL` de `lib/tipos.ts`.
- **Avisos de lo no visto y comentarios en las noticias (v0.16.0, 24/11/2026).** Migración 23:
  - Comentarios: canal `noticia` de `chat_mensajes` (`noticia_id`). Los leen y escriben quienes tienen `privado.ver`; moderan `socios.gestionar` y `noticias.publicar`. Salen al final de la noticia completa (`#comentarios`) con el mismo componente `Chat`.
  - `chat_vistos` (usuario, canal, `ref` = club, salida o noticia, `visto_en`): lo pone `public.marcar_visto(canal, ref)` al abrir el chat, la salida o la noticia, al escribir y en cada consulta de `chat/mensajes` (que ahora toma `sobre=` en vez de `salida=`).
  - `public.mis_avisos(club)`: una fila por conversación con algo nuevo de otros (`general`, `junta`, `salida`, `noticia`, `comentarios`), solo de los últimos 30 días y, en los chats, de después del alta. Dudas de salidas: las que sigue (va, organiza o ha escrito). Comentarios: noticias que abrió, escribió o comentó. Noticia nueva: ni abierta ni marcada como leída. Solo para los clubes de uno.
  - `preferencias_avisos` (una fila por persona, vale para todos sus clubes; sin fila, todo encendido menos `en_pantalla`).
  - En la app (`components/avisos.tsx`, `lib/avisos.ts`): campana en la cabecera con el total → `/c/<club>/avisos` (lista, «Darlo todo por visto» y qué avisar); números en Inicio, Salidas y Chat del menú de abajo; número en el icono de la app instalada (`setAppBadge`); aviso en la pantalla (`Notification`) si se pide y el móvil lo permite, solo con la app abierta en segundo plano. Se pide cada 30 s y al cambiar de pantalla. **Sin avisos push:** con la app cerrada no llega nada.
- **Grupos, encuestas, cuotas, carné, cara nueva y refuerzos (v0.17.0, 24/11/2026).** Migraciones 24 a 26:
  - **Grupos** (`clubes.tipo`: `club` o `grupo`, lo elige quien administra en «Web del club»). En un grupo los roles se llaman distinto (`nombresDeRol(tipo)` y `palabras(tipo)` en `lib/tipos.ts`: «Lo lleva», «Organiza», «Miembro»…) y el miembro tiene el permiso nuevo **`salidas.proponer`**: crea salidas desde «Salidas» → «Proponer una salida» (`/salidas/nueva`) y lleva solo las suyas (editar, cancelar, pasar lista). **No usar `salidas.organizar` para esto**: abre teléfonos, emergencia y ubicaciones de todos (hallazgo de la auditoría).
    - **Solo de clubes (v0.34.0, pedido por el dueño):** cuotas, documentos y comercios amigos. `esClub(tipo)` de `lib/tipos.ts` los quita de Perfil, inicio, panel, menú del ordenador, carné, web pública y ayuda (`SOLO_DE_CLUBES` en la pantalla de ayuda), y sus pantallas mandan al inicio en un grupo. Los textos de las pantallas usan `palabras(tipo)` (miembros, grupo, quien lo lleva): **no escribir «socios», «club» ni «junta» a mano en pantallas que vea un grupo.** Las piezas comunes (`TarjetaSalida`, `TarjetaNoticia`, `Chat`, `ChatConCanales`, `CalendarioClub`, `MetaDelClub`, `CamposConfigInscripcion`, `ProveedorDeAvisos`) llevan `tipo` opcional; `tituloDeAviso(a, tipo)` renombra los avisos de chat; la ayuda de un grupo pasa sus textos por `paraGrupo` (sustituciones en `ayuda/page.tsx`, porque `lib/ayuda.ts` está escrito para clubes). En un grupo, lo que propone un miembro nace oficial: «Proponer una salida», sin aviso de ruta libre. La base de datos no impide cuotas en un grupo (solo se esconden). Prueba de recorrido: «en un grupo de amigos no salen cuotas…» (pasa `ejemplo-norte` a grupo y lo deja como estaba).
    - **Segunda pasada club/grupo (v0.34.1):** los mensajes de la base de datos escritos para clubes que también ve un grupo (JAU031, 032, 042, 043, 044, 047, 060, 076, 103) se enseñan con un texto neutro de `NEUTROS` en `lib/errores.ts` (la regla no cambia; **al añadir un error que vea un grupo, escribirlo neutro o añadirlo ahí**). Migración 48: al pasar un club a grupo (`z_al_ser_grupo`), sus rutas libres pasan a oficiales. En un grupo no se ofrecen los roles aspirante ni simpatizante, ni el cargo; las solicitudes de la web se invitan como miembro. Los correos dicen «club o grupo».
    - **Entrada abierta con enlace (v0.34.0, migración 47, pedido por el dueño):** `enlaces_entrada` (una fila por club: `token`, `activo`, `rol`, `usos`). Cerrado = solo invitación personal (lo de siempre, y lo de partida); abierto = un enlace único `/c/<club>/entra/<token>` para el WhatsApp del grupo. Quien lo abre se crea la cuenta (`registrarmeConEnlace`, con la clave de servicio, como el alta por invitación) o usa la suya (`unirmeConEnlace`), en `lib/acciones-entrada.ts`. En un grupo entra como miembro (`socio`); en un club, como `aspirante`. Funciones: `enlace_entrada_abrir(club, nuevo)` (cambiar = nuevo token, el viejo deja de valer), `_cerrar`, `_ver` (sin sesión) y `_aceptar` (marca `jauria.canje`). Quien ya estuvo y se fue o fue dado de baja no vuelve por el enlace (JAU039); freno de 30 entradas por hora (JAU048). Pantalla: «Junta» → «Invitar» → «Entrada con enlace» (`/junta/entrada`: WhatsApp, copiar, QR, cambiar y cerrar).
  - **«Crea tu club o grupo»** (`/crear`, pública): guarda en `peticiones_alta` (freno JAU045 y campo trampa); la administración las ve en `/admin` y «Darlo de alta» rellena `/admin/clubes/nuevo?peticion=<id>`. `admin_crear_club` admite `p_tipo`.
  - **Encuestas** (`encuestas`, `encuesta_votos`, `votar_encuesta`, `resultados_encuesta`): las crean `noticias.publicar`, `salidas.organizar` o `salidas.proponer`; votan quienes tienen `privado.ver`; el voto se cambia hasta que cierra. `/c/<club>/encuestas`; la primera sin votar sale en el inicio.
  - **Cuotas** (`cuotas`, `cuota_pagos`): las lleva `socios.gestionar`; cada uno ve las suyas. `/c/<club>/cuotas`. No se cobra desde la app.
  - **Carné digital**: `miembros.carne_token` (64 hex); **nadie lo lee de la tabla** (desde la 25, `miembros` se lee por columnas, sin esa): cada uno pide el suyo con `mi_carne(club)`. `/c/<club>/carne` con QR → `/carne/<token>` (pública, `ver_carne`: nombre, mote, foto, club, rol, alta y «al día» = sin cuotas vencidas sin pagar).
  - **Avisar por WhatsApp** en cada salida (enlace `wa.me` con el texto de la salida).
  - **Cara nueva**: letras Barlow y Barlow Condensed (`next/font`, servidas por la app), base de 17 px, más contraste, botón pequeño de 44 px, clases `canto`, `asfalto` y `tinta` en `globals.css`, portada de venta (WhatsApp contra Jauría) e inicio con accesos rápidos. Pensado para socios de 45-65 años (estudio de edad: motorista medio de 42 años; socio de club estimado en 45-55, sin dato oficial).
  - **Refuerzos (auditoría de seguridad, migración 26 y código):** `invitacion_aceptar` exige el email de la invitación (JAU041); la cuenta creada al aceptar se borra si al final no entra; ubicaciones borradas cada 15 min si tienen más de 6 h (**pg_cron**, tarea `jauria-borrar-ubicaciones`); freno de 10 mensajes por 30 s (JAU046); `marcar_visto` solo con referencias que existen y se ven; cargo de 60 letras como mucho; imágenes de 24 Mpx como mucho y solo JPEG/PNG/WebP/HEIF/AVIF; `.ics` sin saltos colados; cabeceras CSP, HSTS y Permissions-Policy en `next.config.ts`.
  - **Queda de la auditoría (antes de vender):** cubo privado con enlaces firmados para fotos de personas y noticias de socios, y borrar `u/<id>/` al dar de baja; verificar el email de quien se registra (necesita correo); CAPTCHA (Turnstile) en «Quiero unirme» y «Crea tu club»; revisar en el panel de Supabase de la nube la longitud mínima de contraseña, «Secure password change» y límites de ritmo; dar de alta el segundo paso del dueño en el sitio real; pasar a Next 16 (aviso de `postcss` dentro de Next, riesgo bajo); registrar lo que la administración cambia dentro de los clubes; que los aspirantes no vean ubicaciones (decisión de producto); apagar `graphql_public`.
- **«En boxes», recuperar contraseña y plan del sitio real (v0.17.0, 24/11/2026).** Migración 27:
  - **Modo actualización** (`estado_sitio`, una fila; `admin_mantenimiento`). Se enciende y apaga en `/admin` con mensaje y «volvemos en N minutos». El middleware (`lib/supabase/middleware.ts`) lo mira cada 15 s por servidor y, si está encendido, enseña `/mantenimiento` («Estamos en boxes», rueda girando, 503) a todos menos a la administración (`soy_admin`); `/entrar`, `/admin` y `/mantenimiento` siguen abiertos. La pantalla pregunta cada 20 s (`/mantenimiento/estado`) y recarga sola al volver.
  - **Recuperar contraseña**: «¿Se te ha olvidado la contraseña?» en «Entrar» → `/recuperar` (`pedirRecuperacion`, siempre la misma respuesta) → correo → `/auth/confirmar` (`verifyOtp` con `token_hash`, solo destinos internos) → `/nueva-contrasena` (`ponerContrasenaNueva`, cierra las demás sesiones). Plantillas con la imagen de Jauría en `supabase/templates/` (recuperar, cambio de email, confirmar, código), enlazadas en `config.toml`, junto con `secure_password_change` y un correo por minuto. GraphQL apagado. **Tras cambiar `config.toml`: `npm run db:stop` y `npm run db:start`.** En local los correos se ven en `http://127.0.0.1:56324`.
  - **Sitio real**: plan completo, con costes, en `docs/DESPLIEGUE.md` (Vercel Pro + Supabase Pro en Frankfurt + Brevo + `jauria.club`, unos 47 $/mes). `.github/workflows/publicar.yml` publica tras las comprobaciones: migraciones primero (`supabase db push`) y después Vercel; `desarrollo` → pruebas y `main` → real (con aprobación del dueño). No hace nada hasta que el dueño ponga los secretos.
- **La Manada, carné holográfico, «me interesa», compartir y velocidad (v0.18.0, 24/11/2026).** Migraciones 28 y 29:
  - **`public.manada(club, año)`**: puntos de cada miembro calculados al momento (no se guardan): 100 por salida celebrada a la que fue (`fue is not false`), 1 por km, 150 por organizar una que se celebró con 2 o más, 10 por foto de galería (5 por salida) y 50 por moto del día. Devuelve también rutas, km, organizadas, fotos, motos del día, madrugadas (antes de las 9) y los meses con salida. Solo para quien tiene `privado.ver`.
  - **Rangos e insignias** en `lib/manada.ts` (sirve en servidor y pantalla): 7 rangos, de Cachorro (0) a Leyenda (8.000), cada uno con su color; 10 insignias (Primera ruta, Diez salidas, Madrugador, Mil y Cinco mil km, Fiel e Incansable por meses seguidos con `racha()`, Guía, Fotógrafo y Moto del día); `puntosDeSalida(km)`.
  - **Pantallas:**
    - `/ranking` pasa a ser «La Manada»: tu rango con barra de progreso, racha, insignias, clasificación por temporada o de siempre con el escudo de cada uno, y cómo se ganan los puntos.
    - Tarjeta de rango en el inicio y «+N puntos» en la próxima salida y bajo «Me apunto».
    - `SubidaDeRango` celebra en grande al subir; lo recuerda el propio móvil (localStorage).
    - Escudo de rango en SVG: `components/insignia-rango.tsx`.
  - **Carné holográfico** (`components/carne-holografico.tsx` y clases `carne*` en `globals.css`):
    - Por delante: foto de la moto de fondo, foto del socio, logo del club, escudo de rango y una lámina holográfica (arcoíris con máscara de lobos) más un reflejo que siguen la inclinación del móvil (ver «Carné rehecho» más abajo).
    - Por detrás: el QR, si está al día y «desde» con año (`fechaConAnio`). Se gira con un toque.
  - **Velocidad:**
    - `vercel.json` con `regions: ["dub1"]`: antes la app corría en Washington (`iad1`) y la base de pruebas está en Irlanda (`eu-west-1`), con unos 80 ms por consulta. **El sitio real conviene crearlo también en Irlanda (eu-west-1) para que valga el mismo `dub1`** (si se crea en Frankfurt, cambiar a `fra1`).
    - `usuarioActual()` y el middleware usan `getClaims()` en vez de `getUser()`, que comprueba la sesión sin preguntar al servidor de cuentas si el proyecto firma con claves asimétricas.
    - `exigirSocio` hace sus consultas a la vez; el inicio y la salida, también (v0.18.1).
    - **Sin `loading.tsx`** (probado y quitado en v0.18.1): con React 19.3 el esqueleto de carga dejaba copias ocultas de la pantalla a medio cambiar (las pruebas veían cada cosa dos veces) y en el móvil la salida tardaba en aparecer. **No volver a ponerlo** sin pasar la prueba de recorrido entera.
    - **Medido el 24/11 desde España:** la base de pruebas tarda unos 110 ms (casi todo el viaje a Irlanda) y las páginas 180-300 ms completas. Las sesiones se firman con claves ES256, así que `getClaims` no pregunta al servidor de cuentas. **Conclusión: los servicios gratuitos no son el cuello de botella con este uso.** Pasar a pago (Vercel Pro y Supabase Pro) toca por uso comercial y para que no se pause, no por velocidad. Un servidor propio no sería más rápido a esta escala y añadiría mantenimiento y riesgo.
  - **Nada recarga la página para cambiar algo dentro de ella** (v0.18.1, petición del dueño): la clasificación de La Manada (`components/clasificacion.tsx`), los canales del chat (`components/chat-con-canales.tsx`) y el mes del calendario (`components/calendario-club.tsx`, que carga ±24 meses) cambian en el propio móvil; la dirección se actualiza con `history.replaceState`. **Regla para lo que venga: pestañas, filtros y «anterior/siguiente» dentro de una pantalla, con estado en la pantalla, no con enlaces `?algo=`.**
  - **Carné rehecho (v0.18.1).** Un bucle `requestAnimationFrame` suaviza el gesto y escribe las variables (`--x`, `--y`, `--rx`, `--ry`, `--h`, `--hs`, `--sx`, `--sy`); React no se entera de cada movimiento. Fuentes: `deviceorientation` (relativa a la postura con que se sostiene el móvil, que se reajusta despacio; ±14º cruzan la tarjeta), `devicemotion` de reserva, arrastrar el dedo (más de 8 px es arrastre y no gira; la tarjeta lleva `touch-action: none`) y el ratón. Sin gesto 3 s, la luz pasea sola. Capas, todas en modo `screen` para que se vean sobre oscuro: `carne-foco` + `carne-lamina` (lobos en arcoíris alrededor de la luz), `carne-franja`, `carne-brillo`, `carne-canto` (borde tornasolado), `carne-sello` (sello redondo con el lobo) y `carne-escudo` (`hue-rotate`). El giro va en `carne-giro`, aparte de la inclinación. **Ojo: los Chrome nuevos tienen `DeviceOrientationEvent.requestPermission` aunque no haga falta**: se escucha siempre desde el principio y el botón «Que brille al moverlo» solo sale si en 0,9 s no llega movimiento (el iPhone); el permiso se pide en el `click` de la tarjeta.
  - **Estilos de Leaflet en `app/layout.tsx`**, no en `components/mapa.tsx`: importados en el componente, al abrir una salida en el móvil la pantalla esperaba a esa hoja de estilos hasta 13 s. **No importar CSS desde componentes de pantallas concretas.**
  - **«Me interesa»** en las salidas (migración 28, `salida_interesados`; se quita solo al apuntarse, disparador `z_quita_interes`). Botón bajo «Me apunto» y lista «Les interesa (N)».
  - **Portada:** tabla honesta «Frente a tu grupo de siempre» (WhatsApp, Telegram y Facebook contra Jauría, con sí / a medias / no) y el inicio reordenado: primero la próxima salida, después tu rango, tu voto, los accesos y las noticias.
  - **Descartado a propósito (24/11):** un muro tipo Facebook en el inicio y reacciones con emojis. Duplicaban los avisos y las noticias, llenaban el inicio y eran ruido para socios de 45-65 años. Lo de Facebook, WhatsApp y Telegram se usa para **compararse** en la portada, no para copiarlo.
  - **Página pública de cada salida abierta** (`/c/<club>/salida/<id>`, en singular; quien es del club pasa a la de dentro): datos, mapa, ruta, «Quiero ir» (lleva a «Quiero unirme» con el mensaje ya escrito, `?vengo=`) y botones de compartir. La web pública del club enlaza ahí sus salidas abiertas.
  - **Vistas previas (Open Graph)** para Facebook y WhatsApp: `opengraph-image.tsx` de la salida pública y de la web del club, con `lib/vista-previa.tsx` (tarjeta de 1200×630 con el color del club; sin fotos, porque el generador no admite WebP). `metadataBase` en `app/layout.tsx` (usa `NEXT_PUBLIC_SITE_URL` o la dirección de Vercel).
  - **Compartir** (`components/compartir.tsx`: Facebook, WhatsApp, Telegram, copiar enlace y el menú del móvil) en la salida (si es abierta, apunta a la pública), la noticia pública y la web del club.
- **Radio de la ruta (v0.35.0, migración 49, fase 1 de «hablar en grupo», pedido por el dueño el 25/11/2026).** Estudio: tipo Midland BTTalk; fase 2 = canal en directo (WebRTC, LiveKit: gratis unos 5.000 minutos al mes, choca con la hucha), fase 3 = app de tiendas (Apple PushToTalk) para el móvil bloqueado. Fase 1, hecha: mensajes de voz del chat de dudas de la salida (`chat_mensajes.audio_ruta` y `audio_ms`, solo canal `salida`, JAU057 si el audio no está en la carpeta del club). `components/radio-de-ruta.tsx` sale en la salida a la misma hora que la ubicación en directo y solo para quien va (`conProblema`): mantener pulsado para hablar (o un toque para empezar y otro para mandar, con guantes), «Encender la radio» desbloquea el sonido con un toque y mira lo nuevo cada 2,5 s (los de los demás suenan solos, en cola; la pantalla no se apaga). El audio sube por `salidas/[id]/voz` (POST, 600 KB y 30 s como mucho, webm/mp4/ogg): primero el mensaje con la sesión (la base decide) y después el fichero al almacén (`<club>/v.<uuid>.<ext>`). CSP con `media-src` y `Permissions-Policy` con `microphone=(self)` en `next.config.ts` (**tras cambiar `next.config.ts`, reiniciar `npm run dev`**). Prueba de recorrido con micrófono de mentira (`launchOptions` en `playwright.config.ts`). **Sin probar en móviles de verdad**: un audio grabado en Android (WebM) podría no sonar en iPhones antiguos. Al borrar un mensaje de voz, el fichero se queda en el almacén. **Ruta de prueba en pruebas:** «Ruta de prueba: radio y ubicación» en `pa-onde-vamos`, con Javi y Mariano (Wolf) apuntados.
- **Preparar las tiendas (v0.35.1, 26/11/2026, pedido por el dueño).** Plan y lista de lo que tiene que hacer el dueño en `docs/TIENDAS.md`: una sola app con **Capacitor** (Android e iOS) que enseña `https://jauria.club` y añade avisos push, ubicación en segundo plano, la radio nativa y enlaces que abren la app (Apple rechaza las webs metidas en una caja, norma 4.2). Hecho ya: `public/sw.js` (solo enseña `/sin-conexion` si no hay red; no guarda nada más; se pone en marcha con `RegistrarSw` en `app/layout.tsx`, **solo en la versión publicada**; al cambiarlo, subir `VERSION`; fuera del filtro de `middleware.ts`), `/borrar-cuenta` (pública, la pide Google) y los mensajes de voz contados en `/privacidad`. Pendiente del dueño: sitio real y titular, cuentas de Google (25 $) y Apple (99 $/año, choca con la hucha), un Mac en la nube para iPhone (Codemagic) y la prueba cerrada de Google (12 personas, 14 días). Al borrar un mensaje de voz (o la cuenta o el club, por `rutasDe`) se borra también su audio.
- **Web del club editable a fondo (v0.36.0, migración 50, pedido por el dueño: «que den su web de Jauría en vez de su web real»).** En `clubes`: `web_secciones` (orden y cuáles salen: salidas, noticias, comercios, quienes, bloques, galeria, sede, contacto, unirme; nulo = el orden de siempre; `seccionesDeLaWeb()` y `SECCIONES_WEB` en `lib/tipos.ts`), `web_boton` (texto del botón grande), `web_galeria` (12 fotos como mucho, JAU050) y `sede_nombre`/`sede_lat`/`sede_lon` («Dónde estamos», con mapa y botones para llegar). Tabla `web_bloques` (apartados propios con título, texto y foto; 10 por club, JAU058; los lee cualquiera en clubes activos). Editor en «Web del club» (`components/orden-de-la-web.tsx`, `components/elegir-punto.tsx`, `junta/web/bloque/[id]`) con acciones en `lib/acciones-web.ts`; la web pública (`app/c/[club]/page.tsx`) sigue ese orden y no pide lo que está apagado. Las secciones vacías no salen aunque estén encendidas. Falta: reordenar los apartados propios entre sí; dirección propia (`nombre.jauria.club`).
- **Puntos solo de quien fue (v0.36.2, migración 51, lo encontró el dueño probando).** El reto «Vota la moto del día» solo cuenta votos de quien fue a quien fue (como la moto del día), y las fotos de galería solo dan puntos y cuentan para el reto «fotos» si su autor fue (`fue is not false`): en `private.progreso_retos`, `manada` y `mis_puntos` (copiadas de las migraciones 35 y 36 con ese único cambio). **Al tocar algo de puntos, todo lo que dependa de una salida tiene que mirar `fue is not false`.**
- **Mapa único en directo (v0.36.1, 26/11/2026, pedido por el dueño).** La salida tiene **un solo mapa**: fuera de la ventana del directo, `Mapa` con el punto y la ruta; dentro (2 h antes a 14 h después, para quien va u organiza), `EnDirecto` en esa misma sección (ya no hay otra aparte). Cada uno con su cara o su inicial (`PersonaEnElMapa` en `components/mapa.tsx`: `foto`, `apagado` = más de 5 min sin señal, en gris; `elegido`), tocarlo (o tocarlo en la lista) abre su tarjeta: moto, «señal hace…», distancia a ti, «Ver su ficha» (ahí su teléfono, si lo enseña o si organizas) e «Ir hasta él» (Google Maps / Waze). «Centrar en mí» y «Ver a todos» con la prop `vista` del mapa. Posición cada 15 s y lectura cada 10 s (antes 60 y 30); `compartirUbicacion` usa `getClaims`. `salidas/[id]/ubicaciones` devuelve también `foto` (ruta del almacén) y `moto`. **Sigue siendo web:** con Maps delante o el móvil bloqueado se para (ver `docs/TIENDAS.md` y la idea del APK propio de Android).
- **Radio del grupo en otra app (v0.37.0, migración 52, pedido por el dueño: hablar gratis con el móvil bloqueado).** Una web no sigue con el micrófono y el sonido con el móvil bloqueado; WhatsApp sí. `radio_del_club` (una fila por club: `enlace`, `cambiado_por`, `cambiado_en`; tabla aparte porque `clubes` la lee cualquiera): solo enlaces `https` de `call.whatsapp.com`, Zello, `t.me`, Discord o Meet (`ES_ENLACE_DE_RADIO` en `lib/radio.ts`, el mismo patrón que el `check`). La leen quienes tienen `privado.ver`; la ponen `socios.gestionar` o `salidas.organizar` en «Junta» → «Radio del club» (`/junta/radio`, `lib/acciones-radio.ts`, con los pasos para crear el enlace de llamada en WhatsApp). En la salida, en la ventana del directo y para quien va, botón grande «Entrar en la radio del club» encima de la radio de Jauría (que queda para mensajes de voz). Sin probar con una llamada de verdad en ruta.
- **Métricas de uso propias (v0.37.0, migración 53, pedido por el dueño: «saber cómo mis amigos usan la app… y mejorar la app diariamente»).** Sin servicios de fuera. `public.metricas` (nadie la lee ni la escribe directamente; 90 días, pg_cron `jauria-borrar-metricas`): tipo `vista` (pantalla normalizada `/c/:club/salidas/:id` y lo que tardó), `accion` (`radio_hablar`, `ubicacion_compartir`, `ubicacion_tocar_persona`, `formulario_error`…), `error` (`js`, `promesa`, texto limpio de urls, ids y emails) y `rendimiento` (preparado, sin uso todavía), con versión y dispositivo. Nunca mensajes, fotos ni posiciones. Se escribe solo por `public.registrar_metricas(jsonb)` (20 por llamada, freno de 300 por persona y 600 sin sesión cada 10 min; lo que no vale se descarta sin error) desde `/api/metricas` (siempre 204). En la app: `lib/medir.ts` (`medir(nombre, detalle)`, `anotar`), `components/medidor.tsx` (en `app/layout.tsx`; manda cada ~10 s y al esconder la app). Interruptor «Ayudar a mejorar Jauría» en Perfil (`components/ayudar-a-mejorar.tsx`, localStorage `jauria:sin-medir`); contado en `/privacidad`. En el ordenador de desarrollo no se manda nada salvo con `jauria:medir-en-local` = 1 (lo usa la prueba de recorrido). Lectura: `public.admin_metricas(días)` y la pantalla `/admin/metricas` (24 h, 7 y 30 días).
- **Mejora diaria automática (26/11/2026, pedida por el dueño).** Tarea programada de Claude «jauria-mejora-diaria» (cada día a las 7:35, mientras la app de Claude esté abierta; se gestiona en «Scheduled» de la barra lateral): lee `public.metricas` de pruebas con `npx supabase db query --linked`, escribe `docs/metricas/AAAA-MM-DD.md` y, solo si una cifra lo justifica y el arreglo es pequeño (sin tocar seguridad, puntos, pagos ni datos personales), hace **una** mejora, pasa typecheck, `test:db` y e2e y, solo con todo en verde, la publica en pruebas. Si hay cambios sin guardar de otra sesión, solo escribe el informe. Nunca toca el sitio real.
- **Puesta en marcha, salud de los clubes y rendimiento (v0.38.0, migración 54, 26/11/2026; para el plan de negocio).** En abril de 2027 cada club confirma si paga (con menos de 6 no se cobra): hay que conseguir clubes activos y saber cuáles lo son.
  - «Pon en marcha tu club» (`components/puesta-en-marcha.tsx`): en el inicio, para `club.administrar`, una lista de pasos con barra (logo, 4 o más miembros, primera salida, primera noticia —solo clubes—, portada y «quiénes somos», radio del grupo); cada paso lleva a donde se hace y desaparece al completarlos todos. **Ojo:** `miembros` se cuenta por `usuario_id` (no deja leer todas sus columnas).
  - `public.admin_salud_clubes()` (solo administración; no escribe): por club, miembros y altas del mes, salidas en 30 días y a la vista, mensajes, noticias, personas en la app en 7 y 30 días (de `metricas`), último movimiento, plan, fundador y estado (`activo`: salida celebrada en 30 días o 3+ personas en la app; `arrancando`: creado hace menos de 30 días; `parado`). Pantalla `/admin/salud` con «Camino a mayo de 2027» (clubes activos de pago frente a los 6 que hacen falta). Ojo en las pruebas: `exigir_admin()` vacía la sesión, así que se llama una vez y se guarda el resultado.
  - El medidor manda ya `rendimiento`: `lcp <pantalla>` (cuándo se ve lo principal de la primera pantalla) y `toque <pantalla>` (el toque que más tardó en responder en cada pantalla, desde 40 ms), con `PerformanceObserver`. Salen en `/admin/metricas` → rendimiento y los lee la tarea diaria.
- **Cambiar la contraseña (v0.11.0), hecho en local.** En «Perfil»: pide la actual y la nueva (8 caracteres como mínimo) y cierra la sesión en los demás dispositivos. Recuperar una contraseña olvidada sigue pendiente del servicio de correo.
- **Sitio de pruebas al día (24/11/2026, noche): v0.18.0 publicada** (commit `38b88a9`; antes, v0.17.0 en `d4dadf3` y `1ee2f9c`).
  - Base de datos: migraciones 1 a 29 (con pg_cron funcionando).
  - La app corre en Dublín (`dub1`), junto a la base: la web del club responde en unos 0,3-0,5 s.
  - Configuración de Auth subida con `supabase config push --project-ref xaqslurfikonzbesmyru`, que usa `[remotes.pruebas]` de `config.toml` para no pisar su dirección: contraseña de 8 como mínimo, cambio seguro de contraseña, `/auth/confirmar` permitido, sin GraphQL y 5 MB por fichero.
  - **Correo, en marcha (25/11/2026):** Brevo (plan gratuito, 300 al día), cuenta del dueño. `jauria.club` autenticado (en Cloudflare: TXT `brevo-code`, CNAME `brevo1/2._domainkey` sin proxy y TXT `_dmarc`). En Supabase de pruebas, SMTP propio: `smtp-relay.brevo.com:587`, remitente `no-responder@jauria.club` («Jauría»); la clave SMTP la pegó el dueño en el panel (no está en `config.toml`). Plantillas de Jauría subidas con `config push` (`[auth.email.smtp]` no se declara en `config.toml`, así que `config push` no lo toca). Para el sitio real: otra clave SMTP y lo mismo en su proyecto.
  - **Correo de entrada (25/11/2026):** Cloudflare Email Routing (gratis) reenvía `hola@jauria.club` y `redes@jauria.club` (la de las redes sociales) al Gmail del dueño. MX de Cloudflare en `jauria.club` y SPF `v=spf1 include:_spf.mx.cloudflare.net include:spf.brevo.com ~all`. Para probar una clave SMTP sin enseñarla: `scripts/probar-smtp.ps1`. **Ojo al pegar claves:** la primera vez se pegó lo que había antes en el portapapeles.
  - **Redes sociales (25/11/2026):** nombre **@jauriamoto** en todas (`jauria`, `jauria.club` y `jauriaclub` están cogidos en Instagram). Instagram creada con `redes@jauria.club`; Meta la bloqueó al crearla (cuenta nueva desde un navegador sin historial) y la devolvió tras la apelación el mismo día. TikTok, YouTube y X: libres, mejor crearlas el dueño desde su móvil. Facebook: la página se crea desde la cuenta personal del dueño.
  - **Imagen de marca (25/11/2026, v0.33.1):** el lobo en facetas de `lib/lobo.ts` es el icono de la app (`npm run iconos` lo saca de ahí y escribe `public/icono.svg`), el `Simbolo` de `components/marca.tsx`, el pie de las vistas previas (`lib/vista-previa.tsx`) y la cabecera de los correos (`{{ .SiteURL }}/iconos/icono-192.png`; tras cambiar las plantillas, `supabase config push`). Imágenes de redes en `docs/redes/`: perfil oscuro y naranja, portadas de Facebook, X y YouTube, y publicación, historia y rangos de Instagram. Se rehacen con `node docs/redes/generar.mjs` (Playwright y letras de Google Fonts). Los rangos de esa imagen son los de partida: si se cambian en `/admin/manada`, rehacerla.
  - Los clubes de ejemplo (`demo`, `ejemplo-norte`) están desactivados en pruebas; el activo es `pa-onde-vamos`.
- **Sitio de pruebas al día (23/11/2026, noche).** Su base de datos tiene las migraciones 1 a 16. Los datos de ejemplo son los antiguos (sin motes, tipos de moto ni salidas celebradas): no se han recargado.
- **Las migraciones a pruebas las aplica Claude** con la herramienta de Supabase de este equipo: el dueño dio acceso con `npx supabase login` (alcanza a toda su cuenta de Supabase; usarla solo contra `jauria-pruebas`) y la carpeta está enlazada (`supabase link --project-ref xaqslurfikonzbesmyru`). Orden al publicar: primero `npx supabase db push` y después `git push`. No hace falta contraseña de la base de datos ni pegar SQL. Para SQL suelto (datos, no estructura) sigue valiendo el editor de Supabase.
- **Vercel bloquea los commits firmados con un email que no sea de la cuenta de GitHub.** Por eso el email de git de este repositorio es `36317679+srchipiron@users.noreply.github.com` (antes era el del trabajo del dueño y Vercel los rechazaba con «Deployment Blocked»).
- **Club real del dueño en pruebas:** «Pá onde vamos? Tú tira!!», en `/c/pa-onde-vamos`, creado por SQL. Presidente: Mariano Serrano. El dueño (Javi Alvarez) es **socio** sin cargo, a petición suya, y **administra Jauría** en pruebas (`private.administradores`). Decisión del dueño, avisado de que pruebas no tiene parte legal.
- **`SUPABASE_SERVICE_ROLE_KEY` puesta en Vercel** (la clave secreta nueva, `sb_secret_…`). Comprobado el 23/11 que el alta por invitación funciona en el sitio publicado. Si vuelve a fallar, el registro de Vercel (nivel error) dice el motivo y la forma de la clave, sin enseñarla.

- **Rangos a la vista, para que se extienda y versión de ordenador (v0.18.1, 24/11/2026).**
  - La Manada enseña los 7 rangos como niveles de juego (`components/camino-rangos.tsx`): conseguidos, el tuyo con barra, bloqueados con «te faltan N puntos · unas N salidas» y cuánta gente hay en cada uno.
  - **Para que se extienda:** `/c/<club>/rango/<nivel>` (pública, sin datos de nadie: escudo, rango, club y «Quiero unirme» / «Crea el tuyo») con su vista previa; se comparte con «Presume de rango» en La Manada y en la celebración de subida. «Trae a un amigo» en Perfil (la web del club con `#unirme`). Pie de las páginas públicas con «¿Tienes club o grupo? Pide el tuyo» (`components/hecho-con-jauria.tsx`).
  - Encuestas: quien no puede crearlas ve un aviso con «Pedirlo por el chat».
  - **Lema: «la app para rodar en grupo»** (antes «la app de tu motoclub»), en todas partes.
  - **Ordenador (`lg`, 1024 px o más):** en las pantallas del club, menú fijo a la izquierda (`BarraLateral` en `components/barra-inferior.tsx`, con lo principal y «Más»: La Manada, calendario, encuestas, carné, cuotas y ayuda), sin cabecera ni menú de abajo, y la pantalla a `max-w-3xl`. La portada va a lo ancho: dos columnas con un móvil dibujado (`components/movil-de-muestra.tsx`), tabla de comparación de verdad y rejillas de 3 y 4. Lo del móvil no cambia.

- **Estudio de La Manada (24/11/2026):** `docs/MANADA.md`. Qué falla en puntos y rangos y propuesta por fases (temporadas con podio, rival a la vista, retos del mes, «Estoy aquí», km con tope, estrellas, Liga de clubes). **Fases 1 y 2 hechas en v0.19.0 (migración 30):** `manada` con km con tope de 200 por salida, organizar 150 + 10 por asistente (hasta 100) y retos del mes (75 cada uno; `private.retos_del_mes` rota 3 de un catálogo de 5; `private.progreso_retos`; `public.mis_retos`); `public.mis_puntos` (historial); en la app, `components/manada-piezas.tsx` (TuRival, RetosDelMes, UltimosPuntos, Palmares), estrellas pasado Leyenda (`nombreConEstrellas`), liga con medallas y días que quedan, palmarés de las temporadas cerradas con fichaje del año (se calcula al momento, nada guardado) y rival y retos en el inicio. **Fases 3 y 4 hechas en v0.20.0 (migración 31):** `llegadas` y `public.estoy_aqui` (a menos de 300 m, de 2 h antes a 1 h después; +25 si antes de la hora; la posición no se guarda; `components/estoy-aqui.tsx` en la salida y 📍 en «Quién va»); `solicitudes.traido_por` (el enlace de «Trae a un amigo» lleva `?de=<usuario>`; un disparador lo borra si no es del club) y +200 cuando la persona traída va a su primera salida (`private.traidos`, solo en la clasificación de siempre); `clubes.meta_km` y `public.km_del_club` (barra en el inicio); `clubes.en_liga` y `public.liga_clubes` (pública, solo datos de clubes, mínimo 3 miembros para el reparto; en la portada y en La Manada). Ambos se ponen en «Web del club». **Ojo: `meta_km` y `en_liga` no están en `COLUMNAS_CLUB`** (quien no ha entrado no puede leerlas); se piden aparte. Faltan los avisos al adelantar.
- **Auditoría del 25/11/2026 (migración 32 y código):** salidas sin trampas de puntos (JAU026, JAU027); regla de lectura del chat sin función por fila y avisos acotados a 30 días en el filtro; índice `chat_mensajes (autor_id, creado_en)`; encuestas (JAU104 y solo quien sigue en el club); `manada` cuenta quién fue a cada salida una vez; el aviso de una salida va en una cookie de 30 s (no en `?aviso=`); «Entrar» distingue demasiados intentos (429); cuotas con «hoy» peninsular; ubicación en directo aguanta cortes y el modo privado; el marco del club pide avisos a la vez que la sesión; el chat solo marca visto al abrir o si llega algo; `cache()` en las páginas públicas de salida y rango. **Pendiente de la auditoría:** `ver_carne` usa `current_date` (UTC) y enseña a quien se dio de baja; borrar mensajes no se ve en las pantallas abiertas de otros; encuestas con una consulta por encuesta; ~~cambiar la contraseña a la administración le quita el segundo paso~~ (arreglado en v0.32.0); los estilos de Leaflet siguen en el layout raíz a propósito (ver «Sin `loading.tsx`»).

- **Salidas oficiales y rutas libres (v0.21.0, migración 33, pedido por el dueño el 25/11/2026).** `salidas.oficial` (por defecto true). Quien no tiene `salidas.organizar` solo crea salidas libres (`oficial = false`, lo fuerza el disparador `a3_oficial`); nadie cambia `oficial` a mano (JAU028). **El socio de un club tiene ahora `salidas.proponer`** (antes solo en grupos), así que propone rutas libres y lleva las suyas; las encuestas siguen sin ser para él (la regla de crear encuestas exige grupo para `proponer`). Moderación: quien organiza salidas edita o cancela cualquiera. Una libre da puntos (y km de club y de liga) solo si `oficial` o si tiene 3 o más `llegadas`: `public.oficializar_salida` la hace oficial si quien pulsa organiza salidas, fue (`fue is not false`) y ya se pasó lista. En la app: «Crear una salida oficial» / «Proponer una ruta libre», aviso ámbar en la salida, la nueva y la pública, insignia «Libre · no oficial» y «Hacer oficial (da puntos)». **También en los grupos**: lo que propone un miembro es libre hasta que lo haga oficial quien organiza o 3 «Estoy aquí».

- **Comunidad, «En boxes» jugable y ajustes de La Manada (v0.22.0, 25/11/2026).**
  - `/rutas` (pública): las salidas abiertas, oficiales y futuras de todos los clubes, con mapa (`components/mapa-puntos.tsx`, chinchetas del color de cada club) y filtros en la propia pantalla por provincia, tipo de moto y fecha (`components/rutas-abiertas.tsx`). Las libres no salen, para no poner el nombre de un club en algo que no organiza.
  - `/clubes` (pública): mapa y lista de clubes con filtro por provincia y buscador (`components/directorio-clubes.tsx`). La provincia la escribe cada club a mano; `lib/provincias.ts` la reconoce (sin tildes, nombres en otras lenguas) y la pone en el centro de su provincia con un pequeño desplazamiento fijo por club. **Pendiente:** que cada club marque su punto exacto.
  - Enlaces: portada (dos tarjetas y botón arriba), «Salidas» → «Otros clubes» y el menú lateral del ordenador.
  - `/mantenimiento`: `components/boxes-interactivo.tsx` (gas mantenido, marchas automáticas, chispas en `canvas`, rueda que se gira con el dedo, punta guardada en el móvil).
  - **Ajustes de La Manada (migración 34):** `ajustes_manada` (una fila: `rangos` jsonb con 7 rangos y `puntos` jsonb); la leen todos; solo la cambia `admin_guardar_ajustes_manada` (JAU094, anotado en el registro). `manada` y `mis_puntos` leen de ahí (CTE `aj`). En la app, `ajustesManada()` (`lib/ajustes-manada.ts`, con `cache`) y `rangoDe(puntos, aj)`, `puntosDeSalida(km, aj)`; `RANGOS` de `lib/manada.ts` es solo el valor de partida. Pantalla `/admin/manada`. **Ojo:** los retos del mes (catálogo y 75 → ahora `reto`) siguen fijos en `private.retos_del_mes`, y el número de rangos es fijo (7).

- **Repaso general (v0.23.0, migración 35, 25/11/2026; pedido por el dueño: «que no encuentren ningún bug… ni trucos en los puntos»).** Tres revisiones (moderación, puntos y recorridos). Lo hecho:
  - **Puntos:** `private.salida_cuenta(salida)` = oficial, o libre con 3 o más «Estoy aquí» de quienes fueron **y** propuesta 24 h antes. Las libres confirmadas así dan puntos por ir, **pero los km (ranking, meta del club, liga y reto «larga») solo cuentan en las oficiales** (si no, tres amigos en un bar con un GPX de 200 km). `fueron` cuenta una salida por persona y día. Moto del día: ganadora con 2 votos o más y sin empate (los votos de quien no fue se ignoran, ya no se borran; fuera `z_tras_lista`). Fotos y votos por fecha de creación. «Traído» cuenta una vez por persona. La liga solo cuenta miembros actuales que no sean simpatizantes.
  - **Salidas:** una que ya ha empezado no cambia de estado, ruta ni punto (y el punto no se mueve si alguien ha llegado), ni se borra (JAU029, salvo la administración). Rutas con saltos de más de 30 km o más de 1500 km no valen (JAU024). En un **grupo**, lo que propone un miembro **nace oficial**; en un club, la ruta libre nunca es «abierta» (no sale en la web pública ni en `/rutas`). El cartel tiene que ser un fichero `cartel.` (JAU050). `cancelada_en`. Galería, votos y pasar lista: 14 días (JAU078); pasar lista añade a quien vino sin apuntarse y no desmarca a quien marcó «Estoy aquí».
  - **Personas:** a la junta solo la cambia o da de baja quien administra el club (JAU032). `public.salir_del_club`; al irse o ser dado de baja se borran sus apuntes futuros y «me interesa» y cambia `carne_token`. Al volver se conserva el `alta_en` original. `ver_carne` no enseña foto ni mote de quien ya no es del club y «al día» cuenta en hora de Madrid y solo cuotas posteriores al alta.
  - **Moderación:** `public.moderar_perfil` (junta del club o administración; JAU033; anotado en `registro_moderacion`) retira foto, foto de moto o textos y la app borra el fichero con la clave de servicio. `denuncias` (mensaje, foto, perfil, salida, noticia, encuesta; 20 abiertas por persona, JAU047): las ven la junta del club y la administración, nunca el denunciado. `bloqueos`: quien bloquea deja de ver los mensajes y fotos del otro, que no lo sabe. Solicitudes: la junta las borra al descartarlas (solo pendientes) y un cron (`jauria-borrar-solicitudes`) borra las cerradas de más de 90 días **menos las aceptadas con `traido_por`** (son los puntos de quien las trajo).
  - **En la app:** banderita de denunciar en mensajes y fotos, «Denunciar» en ficha, salida y noticia; «Junta» → «Denuncias» (`components/denuncias-del-club.tsx`); en la ficha, «Retirar su foto / la de su moto / sus textos» y «Bloquear»; en «Perfil», «Dejar el club» y «Borrar mi cuenta» (contraseña + casilla; el único presidente no puede). `/admin/usuarios`: retirar, suspender (`ban_duration`) y borrar cuenta (escribiendo su email), todo anotado; `/admin/avisos`: denuncias abiertas de cada club. Avisos `salida_nueva` y `cancelada`. Invitación desde «Quiero unirme»: botones a su WhatsApp y a su correo. `entrar` acepta `siguiente` (solo enlaces de invitación). Menús sin Chat ni Socios para quien no ve lo privado. Ayuda: denunciar, bloquear, retirar fotos, irse, borrar la cuenta, plazos de 14 días y contraseña olvidada.
  - **Hecho después (v0.25.0, migración 37):**
    - Palmarés fijo: `palmares_temporadas` y `palmares` (puestos 1 a 3 y 0 = fichaje). `public.palmares_del_club(club)` guarda las temporadas cerradas que falten la primera vez que alguien del club lo mira tras el 1 de enero (con los puntos de ese momento) y devuelve las 5 últimas; de quien ya no es del club, el nombre sin foto. Las tablas no se leen por detrás.
    - Rango más alto: `miembros.rango_max` (1 a 7), que solo sube, solo desde `public.manada_con_rango(club)` (la clasificación de siempre más `rango_max`, que de paso lo sube; un disparador impide cambiarlo a mano, también a la junta). `rangoDe(puntos, ajustes, rangoMax)` enseña el mayor. Inicio, La Manada y carné piden `manada_con_rango` en vez de `manada(club, null)`.
    - «Denunciar esta encuesta» bajo cada encuesta de otro.
    - El chat pide `chat/mensajes?vivos=1`: además de los nuevos, los ids que siguen entre los 60 últimos, y la pantalla quita los borrados (si no se puede mirar, `vivos` llega nulo y no quita nada).

- **Laboratorio, simulación y juego con sonido (v0.24.0, migración 36, 25/11/2026; pedido por el dueño).**
  - **Laboratorio** (`/admin/laboratorio`, solo fuera del sitio real: `entorno() !== "real"`): crea usuarios de prueba (nombre, mote, club, rol, fotos dibujadas —ambas, solo cara, solo moto o ninguna— y tipo de moto; o varios al azar), les da puntos y «Entrar como» (enlace mágico con la clave de servicio + `verifyOtp`; cierra la sesión de la administración). Emails `@lab.jauria.test`. `private.laboratorio` marca quién es de prueba (y `app_metadata.laboratorio`, que pinta la franja amarilla «Usuario de prueba» en el marco del club). `public.puntos_extra` y `admin_dar_puntos` (JAU095: solo a usuarios del laboratorio y en un club suyo); `manada` los suma (por temporada según `creado_en`) y `mis_puntos` los enseña como `ajuste`. Dibujos en `lib/laboratorio.ts` (sharp desde SVG).
  - **Simulación** (`simulacion/`): club ficticio «Lobos del Cabo (simulación)» (`/c/lobos-del-cabo`) en el sitio de pruebas con 14 personajes (`personajes.json`). `motor.mjs` (`montar`, `estado`, `ejecutar`, `visitar`) entra como cada uno con su contraseña de prueba (`.env.simulacion`, fuera de git) y hace las cosas por las mismas reglas que la app (sin clave secreta; las cuentas se crean aceptando invitaciones en la web publicada). Cada ronda la decide una tarea programada de Claude siguiendo `INSTRUCCIONES.md`. Registros en `simulacion/registros/` (fuera de git): uno por personaje, `todo.jsonl`, `errores.jsonl`, capturas y `observaciones.md`. **Del 25 al 28/11/2026; después se analiza con el dueño.**
  - **«En boxes»**: física con velocidad como estado (vueltas = velocidad × desarrollo, corte de 70 ms al cambiar), sonido sintetizado con Web Audio (forma de onda de un ciclo de motor según cilindros y orden de encendido) y 8 motos (`components/boxes-interactivo.tsx`). Sin probar a oído en un móvil.
  - La prueba de recorrido «un socio sube su foto…» falla a veces al pulsar «Quitar foto» (va y viene; repetirla sola).

- **Sitio real, en marcha (25/11/2026).** El dueño decide seguir con el nombre **Jauría** aunque jauria.com (aparcado, «en venta»), .net, .dev (pentesting) y .co (distribuidora musical) estén cogidos: ninguno es de motos. Libres al comprobarlo: jauria.club, .es, .app, .bike, .eu, .io, jauriamoto.com. Compra en **Cloudflare** (el dueño crea la cuenta y paga; Claude hace el resto): `jauria.club` 15,20 $/año y `jauria.app` 8,20 $ el primer año (14,20 después). Cloudflare no vende `.es` (habría que comprarlo en otro sitio, p. ej. DonDominio). **Marca:** en TMview (25/11) hay 54 «Jauría» en el mundo, **ninguna en la OEPM ni en la EUIPO**; en Europa solo una francesa de bebidas vencida en los 80. Registrarla en la OEPM (clases 9 y 42, unos 150 € por clase) cuando se sepa el titular.
  - **Comprados (25/11/2026, cuenta de Cloudflare del dueño):** `jauria.club` y `jauria.app`, activos y con renovación automática; DNS en Cloudflare. **`https://pruebas.jauria.club` ya sirve el sitio de pruebas** (CNAME `pruebas` → Vercel, sin proxy naranja; el certificado lo pone Vercel). En Supabase de pruebas, «Site URL» = `https://pruebas.jauria.club` y direcciones permitidas las dos `/auth/confirmar` (la nueva y la de vercel.app, que sigue funcionando). **Desde el 25/11/2026 (v0.33.1):** `jauria.club` y `www.jauria.club` están en el proyecto de Vercel de **pruebas** (CNAME `@` y `www` → Vercel, sin proxy; `www` redirige a la raíz desde Vercel). El middleware enseña en la raíz `/muy-pronto` («Muy pronto», con «Pruébala ya» → pruebas) y manda cualquier otra ruta de `jauria.club` a la misma en `pruebas.jauria.club`; no se aplica con `NEXT_PUBLIC_ENTORNO=real`. **Al montar el sitio real: quitar `jauria.club` y `www` del proyecto de pruebas en Vercel y añadirlos al real.** `jauria.app` y `www.jauria.app`: registros A `192.0.2.1` con proxy naranja (solo para que Cloudflare reciba la visita) y regla de redirección de Cloudflare «jauria.app a jauria.club» (301, `https://*jauria.app/*` → `https://jauria.club/${2}`, conserva los parámetros).
  - **Titular: sin decidir** («aún no lo sé»). `lib/legal.ts` (`TITULAR`, `titularCompleto()`) y las páginas públicas `/aviso-legal`, `/privacidad` y `/cookies` (borradores escritos a partir de lo que guarda la app, con huecos marcados y aviso de borrador), enlazadas desde el pie de todas las pantallas. **En el sitio real `crearClubAdmin` se niega mientras falte el titular.** Si se añade una tabla con datos de personas, contarlo en `/privacidad`. Revisión por un profesional antes de Sabinal.

- **Fotos en un almacén aparte (v0.29.0, migración 38, 25/11/2026; decidido con el dueño).** Los ficheros salen del almacén de Supabase (que en el plan gratuito se quedaría corto de tráfico) y van a **Cloudflare R2** (10 GB gratis y sin coste por servirlas). En el ordenador, al almacén S3 del Supabase local (mismo código).
  - `public.imagenes` (una fila por foto: `ruta`, `creada_por`, `creada_en`) lleva las reglas que antes tenía `storage.objects` (mismas funciones `private.puede_con_imagenes`, `es_mi_fichero`…); los topes (`imagenes_de_club`, 6 por socio, 40 de galería) cuentan sus filas. Una fila no se cambia (JAU053). Al borrar un club se van sus filas. **En el almacén de Supabase ya no sube nadie** (sus reglas se quitaron).
  - Subir (`lib/fotos-servidor.ts`): el servidor rehace la imagen con sharp (WebP, `effort` 6) en **dos tamaños**, `<ruta>.webp` y `<ruta>.p.webp` (640 px); registra la fila **con la sesión de quien sube** (si la base de datos se niega, no se guarda nada) y luego escribe los dos ficheros por S3 (`lib/almacen.ts`, con `aws4fetch`). Borrar: `borrarFotos` (fila y ficheros), `quitarFicheros`, `rutasDe({usuario}|{club})`, `guardarImagenComoSistema` (laboratorio).
  - Enseñar: `urlDeFoto(ruta, "pequena")` en listas, tarjetas, avatares y logos pequeños; la grande al abrir o a lo ancho. Base: `NEXT_PUBLIC_FOTOS_URL` (dominio público del cubo de R2) o, si no está, el cubo público del Supabase de cada sitio.
  - Variables (servidor): `ALMACEN_URL`, `ALMACEN_CUBO`, `ALMACEN_REGION`, `ALMACEN_CLAVE_ID`, `ALMACEN_CLAVE_SECRETA`. En local salen de `npm run db:estado` (`STORAGE_S3_URL`, `S3_PROTOCOL_ACCESS_KEY_*`, cubo `club`, región `local`); las comprobaciones de GitHub las ponen igual. **Sin ellas no se puede subir ninguna foto.**
  - `/api/fotos` (POST formulario / DELETE JSON, con `Authorization: Bearer <token>`): para la simulación, mismas reglas.
  - Las fotos de antes de pasar a R2 se copian desde `/admin` → «Copiar fotos» (`copiarFotosAntiguas`, por tandas de 40; sale cuando `NEXT_PUBLIC_FOTOS_URL` está puesta). Hasta copiarlas, en ese sitio no se ven.
  - **Pruebas (25/11/2026):** cubo `jauria-fotos-pruebas` (Europa occidental) con dominio `fotos-pruebas.jauria.club`; en Vercel las `ALMACEN_*` (las dos claves, secretas, las pegó el dueño) y `NEXT_PUBLIC_FOTOS_URL`. Las 50 fotos que había, copiadas y comprobadas (las dos versiones) el 25/11. **R2 exige `Content-Length`**: `guardar` manda los bytes de una pieza. Para el sitio real: otro cubo, otro dominio y otra clave.

- **Plan de negocio y planes en la app (v0.30.0, migración 39, 25/11/2026; aprobado por el dueño).** Documento: «Jauría · Proyecto de negocio» (Claude Docs, `https://claude.ai/artifact/P88cMp42ZzteJz47TciSPY`). Gratis para todos hasta el 30/04/2027; desde el 1/05/2027 se cobra **al club, al año, por Bizum o enlace de Revolut**, **sin alta de autónomo** el primer o segundo año (alta cuando el dinero entre fijo). Planes: Gratis (hasta 15, sin web pública), Club (hasta 50, 190 €/año), Club grande (hasta 150, 390 €/año), A medida. **Fundador** = entró antes del 1/05/2027: paga la mitad mientras siga. Prueba de mayo: si pagan 3-4 de cada 10 clubes, adelante.
  - `lib/planes.ts` es la única fuente de precios y fechas (`PLANES`, `INICIO_COBRO`, `importeAnual`, `enAnioGratis`, `telefonoBizum`).
  - `suscripciones` (una fila por club, nace sola al crear el club; grupos en `gratis`, clubes en `club`): plan, `fundador`, `importe_anual` pactado y `pagado_hasta`. La leen quien administra el club y la administración; solo la cambia `admin_guardar_suscripcion` (JAU096, anotado en el registro).
  - Pantallas: sección «Lo que cuesta» en la portada (`components/precios.tsx`, `#precios`), aviso en `/crear`, «Plan del club» (`/c/<club>/junta/plan`, enlazado desde el panel para `club.administrar`) y «Plan y pagos» en la ficha del club de `/admin` (cuando llega un Bizum, se pone «pagado hasta»).
  - `BIZUM_TELEFONO` y `REVOLUT_ENLACE` (servidor, `https://revolut.me/…`): cómo pagar en «Plan del club»; sin ninguno, se dice que se avisará.
  - **Regla de la hucha (25/11/2026, pedida por el dueño): el dueño no pone dinero de su bolsillo.** Hasta mayo de 2027 no se paga nada: Vercel y Supabase gratis, con **copia propia de la base cada noche** (`.github/workflows/copia.yml`, cifrada, 30 días en «Actions»; falta que el dueño ponga los secretos `COPIA_DB_URL` y `COPIA_CLAVE`; cómo recuperarla en `docs/COPIAS.md`; recuperación entera sin probar). En abril cada club confirma; con menos de 6, ese año no se cobra. Al cobrar: apartar 12 meses de gastos fijos (~620 €) y lo que sobre se invierte (mejoras, tiendas) o es del dueño. Ningún gasto mensual nuevo sin 12 meses de él en la hucha; topes de gasto en Vercel (40 $) y Supabase.
  - **Lo legal y fiscal, fuera del plan por decisión del dueño (25/11/2026):** sin alta de autónomo el primer o segundo año (hasta que el dinero entre fijo), cobro por Bizum o enlace de Revolut, y sin gestoría, revisión legal ni marca en las cuentas. No volver a meterlo en el plan salvo que lo pida.
  - **Los topes de cada plan se enseñan, no se aplican** (ni socios ni web pública). Decidir antes de mayo de 2027 si se aplican.

- **Repaso general (v0.31.0, migración 40, 25/11/2026; pedido por el dueño: «déjala fina»).**
  - Fotos pequeñas (`urlDeFoto(ruta, "pequena")`) también en logos pequeños, carné y miniaturas de `SelectorDeFotos`.
  - Chat: la vuelta normal (nada nuevo) es una sola consulta; el id del club solo se busca al marcar visto, y los borrados (`vivos=1`) se miran una vuelta de cada dos (la prueba de recorrido exige que un borrado desaparezca en menos de 15 s).
  - Campana: `avisos/lista?club=<id>` (si falta, lo busca por la dirección).
  - Consultas a la vez en la salida (segunda tanda), noticia completa (`cargar` con `cache`), ficha, perfil y panel de la junta.
  - `public.resultados_encuestas(ids[])`: el recuento de varias encuestas en una consulta (`lib/encuestas.ts`); `resultados_encuesta` se queda por compatibilidad.
  - Índices en todas las claves ajenas de `public` salvo `permisos_rol`, `permisos_miembro` y `ajustes_manada`. **La prueba 30 falla si una tabla nueva trae una clave ajena sin índice.**
  - **Ojo al probar:** en el 3002 puede quedar un `next start` con una versión vieja construida (el 25/11 servía la v0.28.0) y la prueba de recorrido lo reutiliza sin avisar. Mirar la versión del pie antes, o probar la construcción nueva aparte: `npm run verificar:build`, `NEXT_DIST_DIR=.next-verificar npx next start -p 3012` y `E2E_BASE_URL=http://localhost:3012 npx playwright test`.
- **Encuestas con más opciones, contraseña y ayuda (v0.32.0, migración 41, 25/11/2026; pedido por el dueño).**
  - Encuestas: de 2 a 12 opciones (`MAXIMO_DE_OPCIONES` en `lib/tipos.ts`). Al crearla, `components/opciones-de-encuesta.tsx` empieza con dos huecos y «Añadir otra opción». En una abierta, quien puede cerrarla o borrarla (quien la creó o `socios.gestionar`) tiene «Añadir una opción»: `public.anadir_opcion_encuesta` (con los permisos de quien llama). El disparador `encuestas_reglas` solo deja añadir al final (los votos van por la posición), nunca en una cerrada ni repetidas (JAU105-JAU107).
  - Cambiar la contraseña: la actual se comprueba con `contrasenaCorrecta` (`lib/supabase/servicio.ts`), en una sesión aparte que se tira. **No volver a comprobar una contraseña con `signInWithPassword` sobre la sesión de verdad:** la cambia por una sin el segundo paso y Supabase no deja cambiar la contraseña sin él (`insufficient_aal`). También en «Borrar mi cuenta».
  - Ayuda: las respuestas de La Manada llevan `{salida}`, `{reto}`, `{rangos}`… y `preguntasConAjustes(ajustes)` (`lib/ayuda.ts`) las rellena con `ajustes_manada`. Al escribir una pregunta con puntos, usar esas llaves.
- **Funciones de pago sacadas de la competencia (v0.33.0, migraciones 42 a 46, 25/11/2026; elegidas por el dueño).** Estudio: las apps de gestión de clubes (Berrly, Join It, Member Jungle, Kananas) cobran por inscripciones con precio, carné con descuentos, documentos y listados a Excel; las de motos (Two Wheels Collective, desde 200 €/año) se quedan en salidas y socios; las concentraciones en España se apuntan con formularios de Google. Notas en la carpeta compartida de sesiones. Todo cuenta como plan Club en `lib/planes.ts`, **pero no se corta a nadie** (los topes de los planes se enseñan, no se aplican). Ningún servicio de pago nuevo.
  - **Excel y recordar cuotas (42):** `public.listado_socios(club)` (solo `socios.gestionar`: socios activos con teléfono, sin emergencia). `/c/<club>/junta/exportar?que=socios|cuotas|inscritos&salida=<id>` (route handler) devuelve CSV para el Excel en español (`lib/exportar.ts`: `;`, marca UTF-8, sin fórmulas coladas). En «Cuotas», «Recordar» (WhatsApp ya escrito, con el teléfono si lo hay) bajo quien no ha pagado. `enlaceWhatsApp()` y `telefonoWhatsApp()` en `lib/formato.ts`.
  - **«Tengo un problema en ruta»** (`components/problema-en-ruta.tsx`, sin migración): en la salida, en la ventana de la ubicación en directo y para quien va. Se elige qué pasa, el móvil da la posición y se escribe en las dudas de la salida (canal `salida`, avisa a quien la sigue); WhatsApp y llamada a quien organiza (si `ficha_socio` da su teléfono) y 112.
  - **Comercios amigos (43):** `comercios` (categoría, descuento, dirección, teléfono, web, logo del club, `publico`). Los ven los del club; los públicos, cualquiera (`anon` por columnas, sin `creado_por`). Los llevan `noticias.publicar` o `club.administrar` (los que ya suben imágenes al club). 40 por club (JAU054). `/c/<club>/comercios` y `/comercios/<id>`; salen en la web pública del club y se enlazan desde el carné, el inicio («Descuentos»), Perfil y el menú del ordenador.
  - **Documentos (44):** `documentos` (estatutos, actas, seguro, normas, cuentas, otros; `visibilidad` socios o junta). El fichero va al mismo almacén que las fotos como `<club>/d.<uuid>.<ext>`, **sin enlace público**: se descarga por `/c/<club>/documentos/<id>` (route handler), que pide la ruta con `documento_ruta(id)` (la columna `ruta` no se lee desde fuera). PDF, JPG, PNG, Word, Excel y LibreOffice de hasta 4 MB (lo que deja pasar Vercel), comprobando los primeros bytes (`lib/documentos.ts`). Suben y quitan `socios.gestionar` o `club.administrar` (`quitar_documento` devuelve la ruta para borrar el fichero). 60 por club (JAU055, JAU056). `rutasDe({club})` incluye los documentos al borrar un club. **El cubo `club` del Supabase local** (el almacén en el ordenador y en las comprobaciones) admite ahora esos tipos y 4 MB. Ojo: en R2 el cubo tiene dominio público; el nombre al azar no sale nunca del servidor.
  - **Resumen del año (45):** `public.resumen_del_anio(club, año)` (salidas celebradas, km de las oficiales, asistencias, socios y altas, noticias, fotos, la salida con más gente y, solo para `socios.gestionar`, lo cobrado en cuotas). `/c/<club>/resumen[/<año>]` con el podio de `manada(club, año)` y fotos; se imprime o guarda en PDF (clase `imprimible` y `no-imprimir` en `globals.css`, `components/boton-imprimir.tsx`).
  - **Inscripciones (46):** columnas `salidas.inscripcion*` (precio, cómo pagar, plazas, fecha límite, talla, comida); solo las cambia `salidas.organizar` y solo en oficiales (JAU115). `inscripciones` (socio con `usuario_id` o alguien de fuera con nombre y teléfono o email; talla, comida, acompañantes 0-3, nota, `pagada`). Inscribirse solo por `public.inscribirse(…)` (anon y socios; la gente de fuera solo en salidas abiertas; plazas cuentan acompañantes; 20 de fuera por salida cada 10 min; el socio queda también apuntado). `inscripcion_estado(salida)` (abierta, ocupadas, plazas, la mía), `marcar_inscripcion_pagada`. Las ven y llevan `salidas.organizar` y `socios.gestionar`; cada socio la suya. Se borran 6 meses después del evento (pg_cron `jauria-borrar-inscripciones`; contado en `/privacidad`). Pantallas: bloque «Inscripción» en «Editar salida», en la salida (`components/inscripcion.tsx`), en la página pública (sin «Quiero ir» si hay inscripción, con campo trampa) y `/salidas/<id>/inscritos` (cifras, camisetas por talla, pagos, WhatsApp y Excel).
  - Pruebas: pgTAP 32 a 36 y dos recorridos nuevos (inscripción de alguien de fuera con pago y Excel; comercio en la web, Excel de socios, subir y abrir un PDF, resumen). **Ojo: la prueba de recorrido deja usuarios de laboratorio en la base local y entonces fallan 01 y 26 de `test:db`; `npm run db:reset` lo arregla.** Las pruebas de recuperar contraseña y de Facebook necesitan la app en el 3002 (el correo y la vista previa apuntan ahí).
  - **Ideas que quedan (no construidas):** que los topes de cada plan se apliquen; avisar a los inscritos por WhatsApp de golpe; insignia «Inscripción» en las tarjetas de salidas; cobrar inscripciones en línea (necesita pasarela, con comisión).

**Club del dueño (dicho el 23/11/2026):** «Pá onde vamos? Tú tira!!» (Bikers Almería); enseñó el logo en la conversación (no está guardado como fichero: lo sube él en «Web del club»). Quiere que su club pruebe la app en el sitio de pruebas. Ojo: el sitio de pruebas es para datos ficticios; socios reales con teléfonos y ubicación piden el sitio real y la parte legal.

Pedido por el dueño y sin empezar (23/11/2026):
0. ~~Ayuda con buscador por palabras clave~~: hecho en v0.15.0.
0. **IA en la ayuda**: preguntar a un asistente. Necesita clave de pago del servicio de IA y tope de gasto; sin decidir.
1. **Rediseño visual** de la ficha del club y de toda la app: «muy visual y chula».
2. **«Juegos» para enganchar a la gente**: pidió estudiarlo, no construirlo todavía. Ideas propuestas por Claude: insignias por hitos, retos del club por temporada, porra de la salida y foto de la salida más votada; apoyadas en el ranking que ya existe. Pendiente de que elija.

## Tecnología

Next.js 15 (App Router) + TypeScript + Tailwind 4 + componentes al estilo shadcn/ui (`components/ui`), y Supabase local con Docker (Postgres 17 + Auth). Un solo tema, oscuro; el color de cada club (`clubes.color`) se aplica como `--primary` en sus pantallas.

## Puesta en marcha

Requisitos: Node y Docker Desktop abierto.

```
npm install
npm run db:start      # arranca el Supabase de Jauría (la primera vez tarda)
npm run db:estado     # enseña la dirección y las claves locales
# copia .env.example a .env.local y pon las claves «anon» y «service_role» que da el comando anterior
npm run dev           # http://localhost:3002
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | La app en `http://localhost:3002` |
| `npm run db:start` / `db:stop` | Arranca / para el Supabase de Jauría (y solo ese) |
| `npm run db:reset` | Borra la base local y la deja con los datos de ejemplo |
| `npm run db:estado` | Direcciones y claves locales |
| `npm run test:db` | Pruebas de la base de datos (RLS, reglas, invitaciones, fichas, rutas, portada, fotos, lecturas, límites, fotos de perfil, tipos de moto, mote, firmas, ranking, chat, galería, moto del día, ubicación en directo, administración, avisos, chat de la salida, refuerzos, segundo paso, pasar lista, avisos y comentarios, grupos, encuestas, cuotas, carné, refuerzos, «me interesa», la manada, salidas libres, ajustes de La Manada y el repaso general, el laboratorio, el palmarés y el rango más alto, y las fotos en el almacén aparte, el plan de cada club, el listado de socios, comercios, documentos, el resumen del año e inscripciones, la entrada con enlace, el paso de club a grupo, los mensajes de voz, la web del club , los puntos solo de quien fue, la radio del grupo, las métricas de uso y la salud de los clubes): 590 comprobaciones |
| `npm run test:e2e` | Prueba del recorrido en tamaño móvil (arranca la app si no lo está; necesita `.env.local`) |
| `npm run typecheck` | Comprueba los tipos |
| `npm run build` | Construye la versión publicable (parar antes `npm run dev`: comparten la carpeta `.next`) |
| `npm run verificar:build` | Lo mismo en una carpeta aparte (`.next-verificar`), sin parar `npm run dev` |
| `npm run iconos` | Regenera los iconos PNG desde `public/icono.svg` |

**Puertos (no cambiar: en este equipo conviven con Aeroscan).** App: 3002. Supabase de Jauría: `project_id = "jauria"`, API 56321, base de datos 56322, Studio 56323, buzón de correo de pruebas 56324. Aeroscan usa 543xx (datos reales del equipo, **no se toca nunca**) y 553xx, y las apps 3000 y 3001. Usar siempre `npm run db:*` desde `G:\Jauria`; nunca `supabase stop --all` ni comandos de Docker que afecten a otros proyectos.

`supabase/config.toml`:
- El almacén (storage) está encendido: lo usan el logo, la portada y las fotos de las noticias. Apagados porque todavía no se usan: realtime, edge functions y analíticas. Encender realtime cuando llegue el chat.
- Nadie se registra por su cuenta (`[auth] enable_signup = false`). **No apagar `[auth.email] enable_signup`**: desactiva la entrada con email entera.
- Tras cambiar la configuración: `npm run db:stop` y `npm run db:start`.

## Usuarios de ejemplo

Contraseña común, solo local: `Jauria-local-2026`. En local, la pantalla «Entrar» trae botones que rellenan estos usuarios (no salen en una versión publicada).

| Email | Persona | Rol |
|---|---|---|
| `presidente@demo.test` | Ramón Cortés | Presidente |
| `junta@demo.test` | Lucía Martín | Junta (secretaria) |
| `tesorero@demo.test` | Andrés Rubio | Junta (tesorero) |
| `ruta@demo.test`, `ruta2@demo.test` | Marta Salinas, Paco Ortega | Jefe de ruta |
| `socio@demo.test` … `socio4@demo.test` | Elena Vargas, Javi Molina, Nuria Campos, Toni Herrera | Socio |
| `aspirante@demo.test`, `aspirante2@demo.test` | Carla Rivas, Dani Luque | Aspirante |
| `simpatizante@demo.test` | Pepe Navarro | Simpatizante |
| `presidente@norte.test`, `socio@norte.test`, `socio2@norte.test` | Olga Sainz, Iván Cobo, Sara Lastra | Segundo club |
| `admin@jauria.test` | Administración de Jauría | Administra Jauría; no es de ningún club. Pide el código del móvil: la primera vez enseña un QR y la clave para darlo de alta |

Clubes: **Motoclub Viento Sur** (`/c/demo`: 12 socios, 4 noticias, 3 salidas) y **Moto Club Cabo Mayor** (`/c/ejemplo-norte`), que existe para comprobar que los clubes no se mezclan. `socio4@demo.test` lo usa la prueba de recorrido: no apuntarlo a nada en el seed. Las pruebas de base de datos cuentan filas del seed: si se cambia, revisarlas.

## Estructura

```
app/
  page.tsx                    Portada de Jauría, de venta (quien ya ha entrado va directo a su club)
  crear/                      «Crea tu club o grupo» (pública, sin cuenta)
  mantenimiento/              «Estamos en boxes» (modo actualización)
  recuperar/, nueva-contrasena/, auth/confirmar/   Recuperar la contraseña por correo
  carne/[token]/              Comprobar un carné escaneando su QR (pública)
  entrar/                     Entrada con email y contraseña
  instalar/                   «Cómo instalarla» (iPhone y Android)
  novedades/                  Novedades por versión (el «changelog»)
  manifest.ts                 Manifest de la web instalable
  c/[club]/page.tsx           Web pública del club: portada, noticias públicas, salidas abiertas, «quiero unirme»
  admin/                      Administración de Jauría (solo `private.administradores`): clubes, clubes/nuevo, clubes/[id], usuarios y avisos
  c/[club]/(socios)/          Pantallas privadas (el layout exige sesión y pertenecer al club)
    inicio/                   Próxima salida y últimas noticias
    salidas/, salidas/[id]/   Lista y detalle con «me apunto», quién va, mapa, enlaces para llegar y descarga del GPX
    salidas/[id]/editar/      Editar o cancelar la salida; punto de encuentro en el mapa y ruta (GPX)
    salidas/[id]/ruta.gpx/    Descarga de la ruta en GPX
    socios/, socios/[id]/     Directorio del club y ficha de cada socio (con cambio de rol y baja para la junta)
    perfil/                   Mi perfil: fotos, mote, moto y su tipo, teléfono y contacto de emergencia
    ranking/                  Ranking de asistencia a las salidas
    calendario/               Calendario del club: un mes a la vista con sus salidas
    avisos/                   Lo que hay sin ver (campana) y qué avisos quiere cada uno; avisos/lista la pide cada pantalla
    encuestas/, cuotas/, carne/  Encuestas, cuotas (cuaderno del tesorero) y carné digital con QR
    comercios/, documentos/, resumen/  Comercios amigos, documentos del club (se descargan por documentos/<id>) y resumen del año
    salidas/[id]/inscritos/   Inscritos de una salida con inscripción (pagos, camisetas, Excel)
    junta/exportar/           Listados a Excel (socios, cuotas, inscritos)
    salidas/nueva/            Proponer una salida (quien organiza o, en un grupo, cualquiera)
    avisar/                   Avisar de un problema a la administración de Jauría y ver la respuesta
    salidas/[id]/ubicaciones/ De aquí pide la pantalla por dónde va cada uno (ubicación en directo)
    junta/                    Panel: nueva noticia, noticias publicadas, nueva salida, invitar, invitaciones, solicitudes y socios
    junta/web/                Web del club: logo, portada, color, textos y contacto
    junta/noticia/[id]/       Editar o borrar una noticia
    junta/invitacion/[id]/    La invitación lista para pasarla: enlace, WhatsApp, copiar y QR
  c/[club]/unirse/[token]/    Pública: la persona invitada se crea la cuenta y entra en el club
  c/[club]/noticias/[id]/     La noticia completa con sus fotos (pública o de socios, según decida la base de datos)
components/                   ui/ (botón, tarjeta, campos, insignia) y piezas propias (formulario, tarjetas, barra inferior, marca, mapa, editor de ruta, copiar enlace)
lib/
  acciones.ts                 Acciones del servidor (entrar, salir, apuntarse, publicar…)
  sesion.ts                   Usuario, sus clubes y `exigirSocio`
  supabase/                   Clientes de Supabase (servidor, middleware y servicio: este último solo crea cuentas de invitados)
  gpx.ts                      Leer un GPX, aligerarlo, kilómetros, generar GPX y enlaces para llegar
  fotos.ts                    Dirección pública de una imagen y constantes
  fotos-servidor.ts           Reducir (sharp), subir y borrar imágenes del almacén; solo servidor
  formato.ts, errores.ts, tipos.ts
public/                       icono.svg e iconos/ (PNG generados)
supabase/
  config.toml                 Proyecto y puertos propios
  migrations/                 1: tablas, funciones y reglas · 2: RLS y privilegios · 3: invitaciones · 4: fichas de socios · 5: punto de encuentro y ruta · 6: portada del club, fotos de noticias y almacén · 7: «lo he leído» · 8: límites de imágenes · 9: fotos de perfil y de moto · 10: tipos de moto · 11: mote, firmas de noticias y ranking · 12: chat · 13: cartel de la salida · 14: galería de la salida y moto del día · 15: datos prácticos de la salida · 16: ubicación en directo · 17: administración e incidencias · 18: chat de cada salida · 19: la administración puede en todos los clubes · 20: refuerzos de seguridad · 21: segundo paso y registro de la administración, lectura pública justa, carteles · 22: pasar lista · 23: avisos de lo no visto y comentarios en las noticias · 24: grupos y peticiones de alta · 25: encuestas, cuotas y carné · 26: refuerzos de la auditoría · 27: modo actualización («En boxes») · 28: «me interesa» · 29: la manada (puntos) · 30: manada competitiva (tope de km, retos del mes, historial de puntos) · 31: «Estoy aquí», traer a alguien, meta del club y Liga de clubes · 32: refuerzos de la auditoría del 25/11 · 33: salidas oficiales y rutas libres · 34: ajustes de La Manada · 35: repaso general (salidas cerradas, puntos sin trampas, moderación, denuncias, bloqueos, salir del club) · 36: laboratorio de pruebas y puntos a mano · 37: palmarés fijo y rango más alto · 38: fotos en un almacén aparte (tabla `imagenes`) · 39: el plan de cada club (`suscripciones`) · 40: repaso (índices en las claves ajenas y `resultados_encuestas`) · 41: añadir opciones a las encuestas · 42: listado de socios para la junta · 43: comercios amigos · 44: documentos del club · 45: resumen del año · 46: inscripciones a eventos · 47: entrada abierta con enlace · 48: un club que pasa a grupo · 49: mensajes de voz (radio de la ruta) · 50: la web del club a su gusto · 51: puntos solo de quien fue · 52: la radio del grupo en otra app · 53: métricas de uso · 54: salud de los clubes
  seed.sql                    Datos de ejemplo (ficticios)
  tests/                      Pruebas pgTAP
e2e/                          Prueba de recorrido (Playwright)
.claude/launch.json           Para abrir la app en el visor de Claude
```

## Base de datos

Una sola base para todos los clubes: cada tabla lleva `club_id` y la RLS separa un club de otro (mismo esquema que el multiempresa de Aeroscan, con «club» en lugar de «empresa»).

- Tablas: `clubes`, `perfiles`, `miembros` (un rol por persona y club), `permisos`, `permisos_rol` (reparto por club; se rellena solo al crear el club), `permisos_miembro` (ajuste por persona), `noticias` (`publica` o `socios`), `salidas`, `asistencias`, `solicitudes` («quiero unirme»).
- Roles (`rol_club`): presidente, junta, jefe_ruta, socio, aspirante, simpatizante.
- Permisos: `club.administrar`, `socios.gestionar`, `noticias.publicar`, `salidas.organizar`, `privado.ver`, `salidas.apuntarse`. El simpatizante no tiene ninguno.
- En la RLS: `club_id = any ((select private.clubes_con('permiso'))::uuid[])`. Las funciones de apoyo viven en el esquema `private` (`puede`, `clubes_con`, `mis_clubes`, `comparte_club`). Para la interfaz: `public.mis_clubes()` devuelve los clubes del usuario con su rol y sus permisos.
- `salidas.apuntados` lo mantiene un disparador; no se escribe a mano.
- Sin sesión (`anon`) solo se leen clubes activos, noticias públicas y salidas abiertas, y se puede insertar una solicitud.
- El perfil se crea solo al dar de alta un usuario en `auth.users` (nombre y moto de sus metadatos).
- `invitaciones`: las lleva quien tiene `socios.gestionar`. El enlace secreto (`token`) lo pone la base de datos; valen 14 días y para una sola persona; no se invita como presidente. `public.invitacion_ver(token)` (sin sesión) da lo justo para la pantalla de bienvenida y `public.invitacion_aceptar(token)` mete en el club a quien tiene la sesión abierta. Invitar desde una solicitud la da por aceptada.

- Ficha del socio: `perfiles` es lo que ven los compañeros (nombre, moto, localidad, «sobre mí»). `perfiles_reservados` (teléfono, si lo enseña, y contacto de emergencia) solo la lee su dueño; los demás la ven a través de `public.ficha_socio(club, usuario)`, que decide: el teléfono sale si el dueño lo enseña o si quien mira organiza (`socios.gestionar` o `salidas.organizar`); el contacto de emergencia, solo para quien organiza y para uno mismo. La baja es `miembros.activo = false`.
- Salidas con mapa: `encuentro_lat`/`encuentro_lon` (van juntas), `ruta` (jsonb, lista de `[latitud, longitud]`, hasta 5000 puntos), `ruta_km` (lo calcula un disparador), `ruta_nombre` y `ruta_enlace` (https). No hay almacén de ficheros: el GPX se genera al descargarlo. Las listas piden `COLUMNAS_SALIDA` (`lib/tipos.ts`), sin el trazado; solo el detalle y editar piden `ruta`.

### Catálogo de errores (HINT)

`raise exception '<mensaje en español>' using hint = 'JAUxxx'`. La interfaz enseña el mensaje tal cual si el HINT empieza por `JAU` (`lib/errores.ts`).

| HINT | Regla |
|---|---|
| JAU010 | Un registro no puede pasar a otro club |
| JAU020 | No quedan plazas en la salida |
| JAU021 | La salida está cancelada |
| JAU022 | La salida ya ha pasado (ni apuntarse ni borrarse) |
| JAU023 | Las plazas no pueden quedar por debajo de los apuntados |
| JAU024 | La ruta no tiene el formato esperado |
| JAU025 | La salida es solo para ciertos tipos de moto y la tuya no está entre ellos |
| JAU026 | Quién organiza una salida no se cambia |
| JAU027 | Una salida que ya ha empezado no cambia de fecha, ni se pone en el pasado |
| JAU082 | Todavía no estás en el punto de encuentro (300 m) |
| JAU083 | «Estoy aquí» solo vale de 2 h antes a 1 h después de la salida |
| JAU084 | Solo marca su llegada quien va a la salida |
| JAU104 | La pregunta de una encuesta no se cambia cuando ya hay votos |
| JAU105 | Las opciones de una encuesta no se cambian ni se quitan: solo se añaden al final |
| JAU106 | Opción repetida o más de 12 opciones |
| JAU107 | Solo quien creó la encuesta o la junta le añaden opciones |
| JAU028 | Una salida libre se hace oficial con «Hacer oficial», no a mano |
| JAU029 | Una salida que ya ha empezado no se borra (salvo la administración) |
| JAU076 | Solo un jefe de ruta que fue a la salida la hace oficial |
| JAU077 | Para hacerla oficial, la salida tiene que haberse celebrado y con la lista pasada |
| JAU030 | Solo quien administra el club da o quita el cargo de presidente |
| JAU031 | El club no puede quedarse sin presidente |
| JAU032 | A alguien de la junta solo lo cambia o da de baja quien administra el club |
| JAU033 | Solo la junta de su club o la administración retiran lo de un perfil |
| JAU050 | Las imágenes tienen que ser de este club |
| JAU051 | La dirección del club, su estado y sus límites no se cambian desde el club |
| JAU052 | Las fotos del perfil tienen que ser tuyas |
| JAU053 | Una imagen guardada no se cambia: se borra y se sube otra |
| JAU054 | Como mucho 40 comercios por club |
| JAU055 | Como mucho 60 documentos por club |
| JAU056 | El fichero de un documento tiene que estar en la carpeta de su club |
| JAU057 | El audio de un mensaje de voz tiene que estar en la carpeta de su club |
| JAU058 | Como mucho 10 apartados propios en la web del club |
| JAU060 | Solo los socios del club marcan sus noticias como leídas |
| JAU070 | Fotos de galería y votos, solo cuando la salida ya ha empezado |
| JAU071 | Demasiadas fotos tuyas en esta salida (12) |
| JAU072 | La foto de la galería tiene que ser tuya y de este club |
| JAU073 | La moto del día se vota entre quienes fueron, y no a uno mismo |
| JAU074 | Solo quien organiza salidas pasa lista |
| JAU075 | La lista se pasa cuando la salida ya ha empezado |
| JAU078 | La lista se pasa en las dos semanas siguientes a la salida |
| JAU080 | La ubicación solo se comparte alrededor de la hora de la salida |
| JAU081 | Solo comparte su ubicación quien está apuntado a la salida |
| JAU090 | Solo la administración de Jauría puede hacer esto |
| JAU091 | Esa dirección ya la usa otro club |
| JAU092 | Demasiados avisos abiertos (10) |
| JAU094 | Los ajustes de La Manada no son válidos (7 rangos de menos a más, desde 0) |
| JAU095 | Puntos a mano solo para usuarios del laboratorio y en un club suyo |
| JAU096 | Los datos del plan de un club no son válidos (administración) |
| JAU093 | Para borrar un club hay que escribir su dirección exacta |
| JAU045 | Demasiadas peticiones de alta («Crea tu club o grupo») |
| JAU046 | Demasiados mensajes seguidos (10 cada 30 s) |
| JAU047 | Demasiadas denuncias abiertas (20) |
| JAU100 | La encuesta está cerrada |
| JAU101 | Esa opción no existe en la encuesta |
| JAU102 | En esta encuesta solo se elige una opción |
| JAU103 | Solo votan los socios del club |
| JAU110 | La inscripción de esta salida no está abierta |
| JAU111 | No quedan plazas en la inscripción |
| JAU112 | Ya estás inscrito (o ya hay una inscripción con ese email) |
| JAU113 | Faltan datos de la inscripción |
| JAU114 | Demasiadas inscripciones seguidas |
| JAU115 | Solo quien organiza salidas abre la inscripción (en oficiales) y lleva sus pagos |
| JAU040 | La invitación ya no es válida: usada, anulada o caducada |
| JAU041 | Una invitación cerrada no se cambia, y solo la acepta la persona invitada |
| JAU042 | Ya perteneces a este club |
| JAU043 | En un club solo se entra con una invitación |
| JAU044 | Demasiadas solicitudes «quiero unirme» pendientes |
| JAU039 | Ya estuviste en este club o grupo: para volver por el enlace hace falta una invitación personal |
| JAU048 | Demasiadas entradas seguidas por el enlace (30 en una hora) |
| JAU049 | Solo quien lleva a la gente abre, cambia o cierra el enlace de entrada |

## Convenciones

- Nombres en español y `snake_case` en la base de datos; tablas en plural.
- Reglas de negocio en Postgres (triggers y RPC); la interfaz solo las replica para avisar rápido.
- Cada cambio de base de datos: migración nueva en `supabase/migrations/` y sus pruebas en `supabase/tests/`. Mientras no haya datos reales se pueden retocar las dos existentes y hacer `npm run db:reset`.
- Datos de prueba siempre ficticios.
- Pensar primero en el móvil: botones grandes, letra de 16 px en los campos, menú abajo.
- Las fechas se enseñan siempre en hora peninsular (`lib/formato.ts`).
- Al cerrar cada tanda de cambios: nueva entrada en `lib/novedades.ts` (en lenguaje llano) y el mismo número en `version` de `package.json`. **`/novedades` es pública** (pedido por el dueño el 25/11/2026): como mucho tres entradas, contadas para quien usa la app, sin detalles de cómo está hecha por dentro, de seguridad, de la administración ni del laboratorio; lo que sale por abajo, si se nota, pasa a `RESUMEN` (por temas, sin fechas). El historial de verdad está en git y aquí.
- Actualizar este fichero al cerrar cada fase.

## Sin comprobar todavía

- Instalarla de verdad en un iPhone y en un Android (hace falta publicarla con `https`; en local solo se ha comprobado que el manifest y los iconos se sirven bien).
- No hay service worker: la app instalada necesita conexión. Hará falta para los avisos push.
