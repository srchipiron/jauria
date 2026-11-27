# Auditoría por roles — Visitante sin cuenta y Administración de Jauría

Probado el 27-28/11/2026 sobre la versión v0.46.0 en local (`http://localhost:3002`), en tamaño móvil (390×844) y en ordenador (1440×900).
Capturas: `/tmp/claude-0/aud/capturas/publico-admin/` (las de visitante empiezan por `v-`, las de administración por `a-`; acaban en `-m` las de móvil y en `-pc` o `a-pc-…` las de ordenador).

**Cómo queda todo al terminar:** «En boxes» **apagado** y comprobado (la app responde normal y `/mantenimiento/estado` dice que no hay mantenimiento). El club «Club creado por la auditoría» está borrado, también la cuenta de su presidente de prueba y el usuario de laboratorio. La contraseña de socio2@auditoria.test vuelve a ser `Jauria-local-2026` (comprobado entrando). Los puntos de Rosa Gil (socio2) vuelven a ser 100. No he tocado ficheros del repositorio ni git.

**Dos cosas que debo confesar:**
- «En boxes» estuvo encendido dos veces: la prueba prevista (menos de un minuto) y una segunda vez, de algo más de un minuto, por un fallo mío al repetir un script. Los otros probadores pudieron ver la pantalla de boxes en ese rato.
- En `/c/auditoria-club` quedan 3 solicitudes «Visitante Auditor» y en `/c/auditoria-grupo` 1 «Visitante Grupo» (son mías, inofensivas). La solicitud de nombre larguísimo, que rompía el panel de la junta, la descarté yo como administración.

---

# 1. VISITANTE SIN CUENTA

## Lo que me gusta

- **La portada se entiende en 5 segundos.** «Sal del grupo de WhatsApp. Rueda en Jauría», debajo qué es, y dos botones grandes que no dejan dudas: «Crea tu club o grupo» y «Ya soy de uno: entrar». Para alguien de 45-65 años está muy bien: letra grande, sin menús escondidos (`v-portada-m.png`, `v-portada-pc.png`).
- **La tabla «Frente a tu grupo de siempre»** es honesta (reconoce que WhatsApp tiene encuestas, que Telegram no enseña el teléfono) y se lee bien también en el móvil, sin desbordarse.
- **Precios claros y sin letra pequeña:** gratis hasta el 30 de abril de 2027, qué cuesta después, «fundadores a mitad», «se paga por Bizum o Revolut, nada de tarjetas». Y las «Preguntas de siempre» contestan justo lo que preguntaría un presidente de club.
- **«Crea tu club o grupo»** es corto, explica qué va a pasar («en menos de un día te mandamos el enlace») y si no dejas ni email ni teléfono lo dice en claro: «Déjanos un email o un teléfono para contestarte». Un doble toque al botón solo manda una petición.
- **Recuperar la contraseña funciona entero y es amable:** el correo llega al momento, con buen diseño («No pasa nada, nos pasa a todos»), el enlace lleva a «Pon tu contraseña nueva», avisa si las dos no coinciden, entra directamente en el club, el enlace no vale una segunda vez («Ese enlace ya no vale: ha caducado o ya se usó. Pide otro aquí abajo») y no revela si un email existe o no. Pedirlo dos veces seguidas: «Ya te hemos mandado un correo hace un momento. Espera un minuto».
- **Nada privado a la vista sin sesión.** Comprobado: la noticia solo para socios da «Por aquí no hay carretera»; las salidas no abiertas, lo mismo; la web del club no enseña nombres de socios ni teléfonos (solo el de contacto del club); la noticia pública no dice quién la escribió; `/c/…/inicio`, `/junta`, `/socios` y `/admin` mandan a «Entrar». Un socio normal que escribe `/admin` ve «no existe».
- **La página pública de la salida** tiene lo justo: fecha, hora, sitio, «Quiero ir» (que lleva al formulario con el mensaje ya escrito: «Me gustaría ir a la salida «Ruta al Cabo de Gata»»), botones de Google Maps / Waze / Apple Maps y compartir por WhatsApp con el texto ya hecho. «Copiar enlace» cambia a «¡Copiado!».
- **La página 404** («Por aquí no hay carretera») y el carné falso («Carné no válido») tienen gracia y son claros.
- **«Quiero unirme»** se frena solo: a la cuarta vez con el mismo email dice «Ya has pedido entrar varias veces. Te contestarán pronto».
- En el **grupo** los textos cambian bien: «Soy del grupo: entrar», «quien lo lleva te escribe».

## Errores

### Grave

**V1. Cualquiera, sin cuenta, puede descolocar el panel de la junta (y la portada de la administración) escribiendo una palabra muy larga.**
- Pasos: abrir `/c/auditoria-club`, bajar a «Quiero unirme», poner como nombre 120 letras seguidas sin espacios (por ejemplo «NNNN…») y en el mensaje 2.000 letras seguidas, con un email cualquiera, y «Enviar a la junta». Después entrar como junta (o como administración) en `/c/auditoria-club/junta`.
- Qué pasa: la pantalla del panel se hace 16.000 puntos más ancha que el móvil; todo se puede arrastrar de lado y el panel queda incómodo de usar (también en ordenador). Lo mismo ocurre en la portada de `/admin` con una petición de «Crea tu club o grupo» con nombre, localidad y mensaje sin espacios: la pantalla pasó de 390 a 6.652 puntos de ancho.
- Qué esperaba: que el texto largo se parta dentro de su tarjeta.
- Capturas: `a-junta-desbordada-m.png`, `a-admin-inicio-m.png` (se ve la tira larguísima), `a-pc-inicio.png`.
- Lo pongo como grave porque lo provoca alguien de fuera, sin cuenta, y afecta a las pantallas de trabajo de la junta y del dueño. No rompe datos; se arregla descartando la solicitud.

### Medio

**V2. Al entrar desde un enlace a una pantalla concreta, la app te deja en el inicio y no en lo que querías ver.**
- Pasos: sin sesión, abrir `/c/auditoria-club/salidas/5a000000-0000-4000-8000-000000000001` (como si te pasan la salida por WhatsApp). Sale «Entra en tu club». Entrar con socio@auditoria.test.
- Qué pasa: acabas en `/c/auditoria-club/inicio`. Qué esperaba: acabar en la salida que te han pasado.
- Además, la pantalla de «Entrar» no dice por qué has acabado ahí (algo como «Para ver esto, entra primero»). Captura: `v-priv-salida-m.png`.

**V3. «Recuperar contraseña» da un consejo que no se puede cumplir.**
- En `/recuperar`: «¿No te llega? … pide a quien lleva tu club o grupo una contraseña temporal».
- Quien lleva el club no puede poner contraseñas temporales: solo la administración de Jauría (en `/admin/usuarios`). El socio se lo pedirá a su presidente y este no encontrará dónde. Esperaba: «escríbenos a hola@jauria.club» o similar. Captura: `v-recuperar-m.png`.

**V4. En la lista de clubes, en el móvil, las tarjetas se salen por la derecha.**
- Pasos: abrir `/clubes` en un móvil de 390 de ancho.
- Qué pasa: la página mide 43 puntos más que la pantalla; las tarjetas de los clubes quedan cortadas por la derecha (la etiqueta «Motoclub» pegada al borde) y la página baila de lado. Captura: `v-clubes-m.png`.

**V5. En la página pública de rango, el botón principal sale cortado en el móvil.**
- Pasos: abrir `/c/auditoria-club/rango/3` en el móvil y bajar a «¿Te vienes a rodar?».
- Qué pasa: el botón verde dice «…irme a Motoclub Sierra Alhamilla (pru…»: no se lee «Quiero unirme a» ni el final. Con nombres de club largos pasará siempre. Esperaba que el texto ocupe dos líneas o diga solo «Quiero unirme». Captura: `v-rango3-m.png`.

### Menor

**V6. El teléfono admite cualquier cosa.** En «Quiero unirme» escribí «abc no es un telefono» y en «Crea tu club o grupo» «telefono raro»: los dos se aceptaron con «¡Recibido!». Luego la junta o el dueño tienen un botón de WhatsApp que no llevará a ningún sitio. (`v-unirme-tel-malo-m.png`, `v-crear-raro-m.png`)

**V7. La misma persona puede mandar tres solicitudes iguales** antes de que salte el freno, y a la junta le salen las tres en la lista. Esperaba que la segunda con el mismo email dijera «ya lo tenemos». (`v-unirme-rep0-m.png`, `v-unirme-rep2-m.png`)

**V8. Tras enviar un formulario bien, el formulario se queda en pantalla, vacío, con el botón.** El «¡Recibido!» sale pequeño, en verde oscuro, justo encima del botón. Una persona mayor puede dudar de si se ha mandado y volver a darle. (`v-crear-ok-m.png`)

**V9. Los avisos de «rellena este campo» los pone el navegador, no la app.** En mi navegador de pruebas salían en inglés («Please fill out this field»); en un móvil en español saldrán en español, pero con el estilo del navegador. *Duda, no error seguro.*

**V10. La web de un grupo o club recién creado enseña dos apartados vacíos** («Ahora mismo no hay salidas abiertas anunciadas», «Todavía no hay noticias publicadas»). No es un fallo, pero la web de un club nuevo se ve desangelada. (`v-grupo-m.png`, `a-club-nuevo-web-m.png`)

## Mejoras que propongo (de más a menos valor)

1. **Volver a donde ibas después de entrar** (V2). Es el camino más habitual: enlace de una salida por WhatsApp.
2. **Partir las palabras largas** en todas las tarjetas que enseñan texto escrito por otros (V1) y poner tope de letras a nombre y mensaje en «Quiero unirme» (en «Crea tu club» ya lo hay).
3. **Pantalla de «¡Hecho!» de verdad tras «Crea tu club o grupo»:** quitar el formulario y poner en grande «Recibido. Te escribimos por WhatsApp al 600… en menos de un día», con un botón «Mientras, mira cómo es por dentro» (por ejemplo a `/rutas`).
4. **En la portada, un enlace «Verla por dentro»**: hoy el visitante ve un móvil dibujado, pero no puede tocar un club de ejemplo. Un club de demostración abierto vendería mucho.
5. **Comprobar el teléfono** (9 cifras) con un mensaje amable.
6. En «Entrar», cuando vienes rebotado de una pantalla privada, una línea: «Esto es solo para la gente del club. Entra y te llevamos».
7. En la página pública de la salida, «0 apuntados» anima poco: mejor no enseñarlo cuando es cero.
8. En «Recuperar», cambiar el consejo final (V3).

## Lo que no he podido probar y por qué

- **Los mapas** (`/clubes`, `/rutas`, salida pública): desde este entorno no se llega a OpenStreetMap, así que el mapa sale gris. Las chinchetas y los botones sí salen.
- **Compartir de verdad** en Facebook, WhatsApp y Telegram y la vista previa del enlace: solo he comprobado que los enlaces están bien formados y que la imagen de vista previa de la salida se genera.
- **Instalarla en un móvil real** (`/instalar` se lee bien, pero no se puede instalar desde aquí).
- **El control antirrobots** (Turnstile): en local está apagado.
- Los textos legales (`/aviso-legal`, `/privacidad`, `/cookies`, `/borrar-cuenta`) cargan bien y avisan de que son borradores; no he revisado su contenido legal.

---

# 2. ADMINISTRACIÓN DE JAURÍA

## Lo que me gusta

- **El segundo paso está muy bien explicado** para alguien que no lo ha hecho nunca: tres pasos numerados, el QR, la clave para ponerla a mano, y si el código falla: «Ese código no vale. Mira el que sale ahora en la app (cambia cada 30 segundos)». Si dejas el alta a medias y vuelves, te deja empezar de nuevo. (`a-2fa-alta-m.png`, `a-2fa-malo-m.png`, `a-2fa-codigo-m.png`)
- **De la petición al club en dos toques:** «Darlo de alta» trae ya rellenos nombre, dirección propuesta, localidad, provincia y el nombre del presidente; al crear sale la invitación con «Enviar por WhatsApp» (con el texto ya escrito) y «Copiar enlace». La petición pasa sola a «hecha». Doble toque = un solo club.
- **La invitación de presidente funciona entera:** abierta en otro navegador, crea la cuenta, entra ya como «Presidente» y le recibe «Pon en marcha tu club 0/6». Le llega el correo de bienvenida. El enlace no vale una segunda vez, ni dando «atrás». Con un email que ya existe: «Ya hay una cuenta con ese email. Entra con ella y vuelve a abrir este enlace».
- **Los mensajes de error de la administración son claros:** «Esa dirección ya la usa otro club. Elige otra», «El precio pactado va de 0 a 100.000 €», «Escribe de 1 a 1.000 puntos (para quitar, con un menos delante: -50)», «Escribe el motivo: lo verá la persona en su historial», «Para borrar el club escribe exactamente su dirección: …».
- **Ajustar puntos:** se ve al momento en la ficha («+50 · motivo · Deshacer»), la persona lo ve en su historial con el motivo, y «Deshacer» lo deja como estaba. El historial desplegable cuadra con lo que ve el socio.
- **La contraseña temporal** exige marcar «Sí, ha olvidado su contraseña y me lo ha pedido», se enseña una sola vez y funciona (entré con ella y la cambié en «Perfil»).
- **Dentro de un club** la administración sale rotulada «Administración de Jauría» en la cabecera, y lo que cambié dentro (descartar una solicitud) quedó anotado en el registro como «Dentro del club: Borrar solicitud de entrada».
- **«En boxes» hace lo que promete:** visitante y socio ven «Estamos en boxes» con mi mensaje (el juego de la moto es un detallazo), «Entrar» sigue abierto, la administración sigue entrando en todo, y al apagarlo todo vuelve. Queda anotado quién lo encendió y lo apagó.
- **Laboratorio:** crear un usuario de prueba con fotos dibujadas y puntos son 10 segundos; «Entrar como» pone una franja amarilla «Usuario de prueba: Tester» con el botón «Salir y volver a la administración». Siendo ese usuario, `/admin` no existe.
- **Correos:** el de prueba llegó al buzón al momento («[Prueba] Nueva salida: Ruta de los pueblos blancos», de «Jauría <no-responder@jauria.club>»), con buen diseño. La tabla de «Últimos 7 días» es útil.
- **Salud de los clubes** se entiende de un vistazo (activo / arrancando / parado y «Camino a mayo de 2027»).
- **Borrar un club** está bien protegido (hay que escribir su dirección; con el nombre o con la de otro club no deja) y después su web y su ficha dan «no existe».

## Errores

### Grave

**A1. La portada de `/admin` se descoloca con una petición de alta de texto largo.** Es el mismo fallo V1, visto desde aquí: la pantalla pasa a medir 6.652 puntos de ancho en el móvil y 5.500 de más en el ordenador, hasta que se descarta la petición. Capturas: `a-admin-inicio-m.png`, `a-pc-inicio.png`.

### Medio

**A2. Se puede dejar a alguien con puntos negativos.**
- Pasos: `/admin/usuarios`, buscar «rosa», en «Puntos de La Manada» escribir `-900` con un motivo y «Ajustar puntos» (Rosa tenía 150).
- Qué pasa: se acepta; su historial (y lo que ve ella) dice «-750 PUNTOS». Esperaba un aviso («solo tiene 150») o que se quede en 0. Lo deshice después. Captura: `a-usuarios-historial-m.png`, `a-rosa-historial-m.png`.

**A3. El registro de la administración enseña códigos en vez de nombres.**
- En `/admin`, «Registro de la administración»: «Contraseña temporal · … · a1000000-0000-4000-8000-000000000005», «Ajuste de puntos · ca000000-… · motivo · a1000000-…», «plan del club · 0f037671-… · grande · 2027-12-31», «Entrar como · afb0584f-…».
- Esperaba: «Contraseña temporal a Rosa Gil (socio2@…)», «Ajuste de +50 puntos a Rosa Gil en Motoclub Sierra Alhamilla». Tal como está, si un día hay que ver «qué se hizo y a quién», no se puede leer. («plan del club» además va en minúscula.) Captura: `a-admin-final-m.png`.

**A4. Las invitaciones de presidente viejas siguen valiendo y no se ven en ningún sitio.**
- Pasos: crear un club (sale una invitación). En su ficha, «Nueva invitación de presidente» dos veces más.
- Qué pasa: las tres invitaciones valen a la vez durante 14 días (comprobé que la primera seguía abriéndose tras crear las otras). La ficha no enseña la lista de invitaciones pendientes ni deja anular una. El texto dice «Si se perdió el enlace…»: justo en ese caso, el enlace perdido sigue sirviendo para entrar como presidente.
- Esperaba: que al sacar una nueva se anule la anterior, o al menos verlas y poder anularlas.

**A5. Se puede crear un club con una dirección «reservada».** Escribí `admin` como dirección y el club se creó en `/c/admin`. Hoy no rompe nada, pero cuando cada club tenga `nombre.jauria.club`, direcciones como `admin`, `www`, `pruebas`, `fotos`, `hola` o `api` darían problemas. Convendría una lista de nombres prohibidos. (Lo cambié luego a `club-creado-por-la-auditoria`; al cambiarla, la invitación ya enviada con la dirección vieja deja de funcionar y dice «Esta invitación ya no sirve», lo cual ya avisa el formulario.)

### Menor

**A6. «Ahora le toca pagar 95 € al año · no ha pagado nunca»** en «Plan y pagos» de un club recién creado, cuando hasta el 30/04/2027 es gratis. Asusta sin motivo; mejor «Gratis hasta el 30 de abril de 2027; después, 95 € al año». Y la fecha sale en formato raro: «pagado hasta el 2027-12-31» (en Salud sale «pagado hasta 31 dic», sin el año, que tampoco aclara).

**A7. La línea nueva de las fotos redondea de forma engañosa:** «Fotos de los clubes: 10 · unos 0,1 GB de los 10 GB gratis (1 %)». Diez fotos no son 0,1 GB ni el 1 %; con 18 fotos decía lo mismo. Mejor «menos de 0,1 GB (menos del 1 %)».

**A8. Dentro de un club, la administración ve cosas de socio que no le tocan:** «Hola, Administración», «Cachorro · 0 pts», «Pon tu foto y la de tu moto», «Mi carné» (que luego dice «no tienes carné aquí»), «Mis cuotas», «Trae a un amigo: te llevas 200 puntos», avisos con número en la campana, y en la salida «Con tu papel en el club no puedes apuntarte desde la app. Habla con la junta». No rompe nada, pero confunde. En el móvil, además, la etiqueta «Administración de Jauría» de la cabecera queda apretada contra «Avisos» (`a-dentro-club-inicio-m.png`; *esto último es duda, mirar la captura*).

**A9. En `/admin/usuarios` los roles salen con su nombre interno:** «Los del Domingo (prueba) (jefe_ruta)», «(socio)». Esperaba «Jefe de ruta» / «Organiza» (en un grupo).

**A10. En la lista de clubes de `/admin`, a un grupo se le llama igual que a un club:** «Los del Domingo · 5 socios · Presidencia: Quique Navas» (en un grupo serían «miembros» y «Lo lleva»). En Salud: «1 noticias».

**A11. «Volvemos en (minutos)» acepta `-5`** sin decir nada (lo ignora). Esperaba «pon un número de minutos».

**A12. Borrar un usuario de laboratorio no pregunta ni dice nada:** un toque y desaparece, sin «¿seguro?» ni «Borrado»; y no queda en el registro (crear, dar puntos y «entrar como» sí quedan). «Deshacer» un ajuste de puntos tampoco da mensaje propio (se queda el mensaje anterior en pantalla).

**A13. Mensaje viejo que se queda pegado.** En «Nuevo club», tras el error «Esa dirección ya la usa otro club», si escribes una dirección con espacios el navegador te para, pero el mensaje rojo anterior sigue ahí y parece que el problema es otro.

**A14. La contraseña del presidente nuevo puede ser `12345678`.** La invitación la aceptó. Para quien va a mandar en un club, convendría rechazar las más tontas.

**A15. «Correos → Cómo está» habla en clave:** «Servidor de correo (CORREO_SMTP_HOST…)», «Recordatorio diario (CRON_SECRET)», «Dirección fija del sitio (NEXT_PUBLIC_SITE_URL)». Para el dueño serviría más «Falta poner la clave del recordatorio en Vercel» con dónde se pone. (`a-correos-m.png`)

**A16. Al borrar un club no se avisa de la gente que se queda sin club.** El presidente de prueba quedó con cuenta pero sin club (al entrar se le dice bien: «Tu cuenta no está ahora en ningún club ni grupo…»). Estaría bien que la pantalla de borrar dijera «1 persona se quedará sin club».

## Mejoras que propongo (de más a menos valor)

1. **Registro legible** (A3): nombres de persona y de club, y poder filtrar por club o por persona.
2. **Invitaciones de presidente a la vista** en la ficha del club, con «Anular», y que una nueva anule la anterior (A4).
3. **Un botón fijo «Volver a la administración»** cuando se está dentro de un club (hoy el camino de vuelta está en «Perfil»), y un inicio propio para la administración dentro del club, sin rango, carné, cuotas ni «pon tu foto» (A8).
4. **Tope en 0 al quitar puntos**, o aviso (A2).
5. **Lista de direcciones prohibidas** para clubes (A5).
6. **En «Peticiones de alta»**, botones directos «WhatsApp» y «Correo» a quien lo pidió (igual que tienen las juntas en sus solicitudes), para contestarle al dar de alta.
7. **Buscar usuarios:** decir cuántos resultados hay («12 personas») y, si se cortan, avisarlo; buscar «a» devuelve una lista larga sin número.
8. **Plan y pagos:** un botón «Ha pagado un año» que ponga la fecha solo, en vez de elegirla a mano.
9. **«En boxes»:** un reloj en `/admin` de «lleva encendido X minutos» en rojo, para que no se quede puesto por despiste (a mí me pasó con un script).
10. Textos: «Ahora le toca pagar» (A6), línea de fotos (A7), roles y grupos (A9, A10).

## Lo que no he podido probar y por qué

- **Guardar cambios en `/admin/manada`:** cambia rangos y puntos de todos los clubes y había otros probadores trabajando; solo he mirado la pantalla (carga bien, con los 7 rangos y los valores).
- **Suspender una cuenta, retirar fotos o textos de un perfil y «Mandar los 13 correos»:** no lo hice sobre las cuentas compartidas para no estorbar a los demás. Sí probé «Borrar la cuenta para siempre» con la cuenta del presidente de prueba (pide el email exacto; con otro email no deja; quedó anotada).
- **`/admin/avisos`:** estaba vacío (0 avisos, 0 denuncias); no he podido probar a contestar uno.
- **`/admin/metricas`:** todo a cero («Nada todavía»): en local la app no apunta uso. La pantalla carga y cambia entre 24 h, 7 y 30 días.
- **«Volvemos hacia las HH:MM» en la pantalla de boxes:** mi primer intento fue con `-5` (lo ignoró) y no quise encenderlo una tercera vez.
- **Que la pantalla de boxes se recargue sola al apagarlo:** mi comprobación no fue fiable; sí comprobé que al volver a cargar se entra normal.
- **«Crear varios al azar» del laboratorio y «Copiar fotos»:** no probados (el segundo no sale en local).
- **El QR del segundo paso con un móvil de verdad:** usé la clave escrita.
- **La galería de diseños de correo:** en mis capturas los recuadros de vista previa salían en negro; no sé si es cosa de mi navegador de pruebas. *Duda: mirarlo a ojo en `/admin/correos`.*
