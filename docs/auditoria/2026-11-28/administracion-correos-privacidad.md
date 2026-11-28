# Auditoría del 28/11/2026 · Administración, correos y privacidad

Versión probada: **0.49.0** en local (`http://localhost:3002`, Supabase local), en móvil (390×844) y ordenador (1440×900), con Playwright y llamando directamente a la API de la base de datos con la sesión de cada persona.

Con qué se probó: la cuenta de administración, los clubes de ejemplo (`demo`, `ejemplo-norte`) y tres clubes creados para esto desde `/admin` (`zz-club-adm`, `zz-grupo-adm`, `zz-pet-adm`) con nueve cuentas `zz…@zz.test` y un usuario de laboratorio. Para ver si los textos se escapan, el club se llamó `ZZ Motoclub <b>Auditor</b> <script>alert(1)</script>` y se metió HTML en nombres, motes, noticias, chat, salidas, avisos y peticiones.

Resumen en una línea: **no se ha podido saltar ningún permiso ni ejecutar ningún código colado**; lo que falla es de mensajes, de detalle y de comodidad. Lo más serio está en los correos («lo que se mueve en tu club» le llega a quien acaba de entrar).

Gravedad: **grave** = se pierde o se enseña algo que no toca, o no se puede usar · **media** = confunde o molesta a la gente de verdad · **leve** = detalle.

---

## A) Administración (`/admin`)

### Lo que está bien

- **Segundo paso.** La primera vez enseña el QR y la clave; con un código malo dice «Ese código no vale. Mira el que sale ahora en la app (cambia cada 30 segundos)». Con solo la contraseña la cuenta de administración **no es nada**: probado por la API, las 14 funciones `admin_*` que llamé contestan «Solo la administración de Jauría puede hacer esto», no lee avisos ni datos de ningún club, y Supabase no le deja dar de alta otro móvil, quitar el que hay, ni cambiar la contraseña o el email.
- **Nadie más entra.** A un socio `/admin` y todas sus pantallas le dan «no existe» (404); sin sesión manda a «Entrar»; al usuario de laboratorio también 404.
- **Crear club y grupo.** Sale la invitación de presidente con «Enviar por WhatsApp» y «Copiar»; quien la abre entra ya al mando («Presidente» en el club, «Lo lleva» en el grupo). Usada una vez, el enlace dice «Esta invitación ya no sirve». Dirección repetida: «Esa dirección ya la usa otro club. Elige otra.»
- **Peticiones de alta.** Lo que se rellena en `/crear` aparece en `/admin` («Piden darse de alta (2)») y llega un correo a la administración. «Darlo de alta» trae ya puestos tipo, nombre, una dirección propuesta, localidad, provincia y el nombre de la persona; al crear el club la petición se cierra sola. «Descartar» la quita.
- **Ficha del club.** Tope de imágenes (no deja valores absurdos), desactivar (la web da 404 a todos y desaparece el botón «Entrar en el club»), reactivar, plan y pagos (precio pactado de 0 a 100.000 €, «pagado hasta» no admite fechas pasadas; el presidente lo ve al momento en «Plan del club»), nueva invitación de presidente, y borrar escribiendo la dirección (con otra cosa: «Para borrar el club escribe exactamente su dirección»). No deja quitar ni dar de baja al único presidente («Tiene que quedar alguien al frente…»).
- **Usuarios.** Busca por email, nombre o mote, sin importar mayúsculas. La contraseña temporal pide marcar la casilla, se enseña una vez, funciona y **cierra las sesiones** de esa persona. Suspender y levantar funcionan. Ajustar puntos: rechaza 0, 2000, letras y motivos cortos; +50 y −30 salen al momento en el historial de la persona («Puntos de la administración: …») y «Deshacer» los quita. No deja borrar la cuenta del único presidente de un club y pide el email exacto.
- **Avisos.** El aviso de un socio de `demo` llegó a `/admin/avisos` y por correo; la respuesta la ve el socio en «Avisar de un problema» y le llega por correo.
- **Correos.** La galería enseña los 15 tal cual; «Mandármelo de prueba» y «Mandar los 15» llegaron (con «[Prueba]» delante). «Cómo está» marca en verde lo configurado y en ámbar la dirección fija del sitio que falta.
- **La Manada.** No guarda rangos desordenados ni valores negativos.
- **Laboratorio.** Crea el usuario con sus dibujos, le da puntos (900 + 250 = Lobo), «Entrar como» abre su sesión con la franja «🧪 Usuario de prueba» y «Salir y volver a la administración».
- **«En boxes».** Encendido, lo vio todo el mundo a los **11 segundos** (503 con el juego, el mensaje y «Volvemos hacia las 15:21»); «Entrar» y `/admin` siguen abiertos y la administración navega normal. Apagado, volvió a los 13 segundos. El HTML del mensaje sale como texto.
- **Registro.** Queda anotado casi todo: crear, cambiar y borrar clubes, plan, invitaciones, peticiones, contraseña temporal, suspender, puntos y deshacer, contestar avisos, La Manada, boxes, laboratorio, «Entrar como», cuentas borradas, y lo hecho dentro de un club («Dentro del club: Añadir noticia»).
- **Velocidad y tamaño.** Todas las pantallas de `/admin` cargan en 0,6-0,9 s y ninguna se sale de ancho, ni en móvil ni en ordenador. Ningún error 500 en toda la sesión.
- **Limpieza al borrar.** Al borrar los clubes se fueron sus documentos (también los ficheros del almacén), salidas y noticias; al borrar las cuentas, sus motos, taller y preferencias.

### Errores

| # | Gravedad | Qué pasa |
|---|---|---|
| A1 | media | **A una cuenta suspendida, «Entrar» le dice «Email o contraseña incorrectos».** Pasos: `/admin/usuarios` → buscar → «Suspender» → esa persona intenta entrar. Esperado: que le diga que su cuenta está parada y a quién escribir. Así creerá que ha olvidado la contraseña y pedirá otra. |
| A2 | media | **Club desactivado: a su gente le sale «Por aquí no hay carretera. Esa página no existe».** Pasos: ficha del club → quitar «Club activo» → su presidente abre la app. Esperado: «Tu club está parado; habla con Jauría». También la administración pierde la entrada al club (el botón desaparece y la dirección da 404), así que para arreglar algo dentro hay que reactivarlo. |
| A3 | leve | **El registro es difícil de leer.** Varias anotaciones enseñan códigos en vez de nombres («plan del club · e3d78493-… · grande», «Contraseña temporal · bbab811b-…», «Cuenta suspendida · 3952d7b4-…», los ajustes de puntos con dos códigos). «Cambiar datos del club» no dice qué cambió: cambiar el tope, desactivar y reactivar dejan tres líneas idénticas. «plan del club» va en minúscula. Solo se ven las 25 últimas (había 29 y luego más) sin poder pasar página ni filtrar. |
| A4 | leve | **Entrar en un club deja una anotación de algo que no se ha hecho.** Al abrir el inicio de `zz-club-adm` como administración apareció «Dentro del club: Cambiar miembro · ZZ Lab Uno» sin tocar a nadie (coincide en hora con la visita; probablemente es la subida automática de su rango más alto). Ensucia el registro. |
| A5 | leve | **Dirección reservada, mensaje genérico.** Crear o renombrar un club a `admin` o `entrar` contesta «Revisa los datos: falta algo o hay algo que no cuadra», sin decir que es la dirección. |
| A6 | leve | **Contestar un aviso.** Guardar con la respuesta vacía dice «Guardado. Quien avisó ya ve tu respuesta» (no hay respuesta). Cada vez que se guarda sale otro correo (dos en tres segundos al corregir). La respuesta nueva pisa la anterior: no queda conversación. |
| A7 | leve | **Plurales:** «1 socios» (lista de clubes), «1 noticias», «1 mensajes» (Salud), «unos 20 personas» (petición, tras lo que escribe la gente). |
| A8 | leve | **La ficha de un grupo habla de club:** «Datos del club», «Club activo», «Pásasela a quien preside el club», «Gente del club». |
| A9 | leve | **La Manada:** con un valor malo dice «El valor de «salida» no es válido» (nombre interno; debería ser «Ir a una salida»). |
| A10 | leve | **Correos → «Últimos 7 días»:** dos tipos salen con su nombre interno («prueba», «taller_mes»). Y los de prueba cuentan para el tope del día (pasó de 30 a 46 de 220 al mandar los 15 y uno suelto). |
| A11 | leve | **El secreto de la invitación de presidente va en la dirección** de la pantalla (`/admin/clubes/<id>?invitacion=<secreto>`): se queda en el historial del navegador. |
| A12 | leve | **Dentro de un club, a la administración se le ofrece lo personal:** «Pon tu foto y la de tu moto», «Cachorro · 0 pts», «Mi taller», «Trae a un amigo» y «Pon en marcha tu club». Nada recuerda que está de visita, aparte del nombre «Administración de Jauría». |
| A13 | leve | **Contraseña temporal:** el botón sale también sobre la propia cuenta de administración; y a quien la recibe nadie le pide cambiarla al entrar. |
| A14 | leve | **«Ahora le toca pagar 95 € al año · no ha pagado nunca»** en la ficha de un club recién creado, en pleno año gratis. Debería decir «a partir del 1 de mayo». |
| A15 | leve | Un error interno de React (n.º 418) saltó **una vez** en `/admin/usuarios` justo después de suspender; repetido 20 veces después no volvió a salir. |

### Mejoras, por orden de valor (para llevar 10-20 clubes cómodo)

1. **Un registro que se lea:** nombres en vez de códigos, qué cambió («tope 300 → 5», «desactivado»), filtro por club o persona y «ver más».
2. **Una sola tabla de clubes en el ordenador** (hoy son tarjetas en una columna estrecha, en tres pantallas distintas): estado, tipo, miembros, último movimiento, plan y «pagado hasta», ordenable. Y un aviso cuando a un club le caduca lo pagado.
3. **Cerrar el círculo de la petición de alta:** al dar de alta, un botón «Mandarle la invitación» al email o WhatsApp que dejó quien la pidió, y un correo de «recibido» al enviar el formulario (hoy quien pide no recibe nada).
4. **Decir la verdad a la gente:** mensaje propio para la cuenta suspendida (A1) y para el club desactivado (A2).
5. **Denuncias y avisos:** en «Denuncias sin atender» un enlace directo al panel de ese club; avisos como conversación (varias respuestas) y el correo a la administración diciendo quién avisa (hoy solo dice el club).
6. **Ver a todos los usuarios sin buscar** (hoy hay que buscar «a»), con «último acceso» y si está suspendido.
7. **Lista de invitaciones de presidente** pendientes, con anular (ya estaba apuntado como pendiente).
8. **Salud de los clubes** depende de las métricas de uso: en local sale «0 en la app» para todos, así que no pude juzgar si acierta. Convendría que contara también el último acceso de cada cuenta.

---

## B) Correos

### Lo que está bien

Provocados de verdad y leídos en el buzón local, uno por uno:

| Correo | Cómo se provocó | Resultado |
|---|---|---|
| Invitación | La junta invita con email | Llega; el enlace abre la pantalla de alta con el email puesto; con otro email dice «Esta invitación es para otro email»; avisa de hasta qué día vale. No deja invitar dos veces al mismo email. |
| Bienvenida | Aceptar la invitación | Llega; «Entrar en el club/grupo» y «Cómo instalarla» funcionan. |
| Salida nueva | La presidencia crea una salida oficial | Llega a socio y aspirante; **no** a quien la crea, ni al simpatizante, ni a quien apagó «Salidas». Hora correcta (peninsular). |
| Recordatorio | Tarea diaria con una salida a 26 h | Llega a los 4 apuntados; al relanzar, **0**. |
| Cancelada | «Cancelar la salida» | Llega a los apuntados; no a quien cancela. |
| Mi taller | Fechas a 20 días, 5 días y hoy | Tres correos («vence en 20 días», «en 5 días», «vence hoy»); la de 40 días y la ya vencida, no; al relanzar, **0**; con «Recordatorios» apagado, **no llega**. |
| Lo que se mueve en tu club | Tarea con `?resumen=1` | Sin forzar en sábado: 0. No le llegó a quien había abierto una salida o el chat, ni al simpatizante, ni a quien apagó «Cosas del club». Al relanzar, 0. Con el anterior puesto a 27 días: 0; a 29 días: 1. Uno solo por persona. |
| Respuesta a un aviso | La administración contesta | Llega con el texto y el enlace a «Avisar de un problema». |
| Para la administración | Petición, aviso y denuncia | Los tres llegan con enlace a `/admin`. |
| Recuperar contraseña | «¿Se te ha olvidado…?» | Misma respuesta exista o no el email; al que no existe no se le manda nada; el enlace funciona en otro navegador, pone la contraseña y entra; usado por segunda vez: «Ese enlace ya no vale». Cierra las demás sesiones. |

Además:

- **Enlaces:** todos los de los correos reales llevan a donde dicen (salida, calendario `.ics`, taller, avisar, instalar, baja). El `.ics` de una salida solo para socios da «no encontrada» sin sesión.
- **Baja:** el enlace abre una página que **no da de baja sola** (hay que pulsar) y no dice de quién es; ofrece «solo este tipo» o «ninguno». Comprobado en la base: la baja de la bienvenida apagó solo «club», la de un toque del recordatorio (cabecera `List-Unsubscribe`) apagó solo «recordatorios». Con un código inventado o un tipo raro contesta igual y no cambia nada.
- **Preferencias:** «Avisos → Por correo» guarda y se respeta en los cuatro casos probados.
- **HTML colado:** en los correos todo sale escapado (nombre del club con `<script>`, salida con `<i>`, punto de encuentro con `<b>`, avisos con enlaces). Cada correo lleva versión de texto, y el logo carga.
- **Para un grupo** los textos dicen «en el grupo», «Entrar en el grupo», «Así en el grupo te ponen cara». No vi nada raro.
- **¿Resulta pesado?** Un socio nuevo recibió 5 correos en su primer día con actividad (invitación, bienvenida, salida nueva, recordatorio y cancelación): razonable. Lo que sí pesa es lo de «Mi taller» (B4).

### Errores

| # | Gravedad | Qué pasa |
|---|---|---|
| B1 | media | **«Lo que se mueve en tu club» le llega a quien acaba de entrar.** Pasos: una persona acepta la invitación y entra a las 15:26; se lanza el resumen a las 15:26; recibe «Hace días que no te vemos por…». Lo mismo el usuario de laboratorio, que había entrado ese día. Por qué: para saber si alguien ha entrado solo se miran las métricas de uso y si abrió un chat, una salida o una noticia; no se mira cuándo entró por última vez ni cuándo se dio de alta. En local las métricas no se apuntan, así que aquí le pasa a cualquiera que solo mire el inicio; en el sitio publicado le pasará **a quien apague «Ayudar a mejorar Jauría»** y solo pasee por el inicio y las listas. Esperado: contar también el último acceso de la cuenta y no escribir a nadie con menos de 10 días en el club. |
| B2 | media | **Quien está apuntado y apagó «Salidas nuevas y canceladas» no se entera por correo de que se cancela.** Pasos: socio apaga ese interruptor, se apunta, se cancela la salida: no recibe nada (los otros apuntados sí). Es lo que dice la etiqueta, pero la cancelación de una salida a la que vas no es publicidad: debería ir con «Recordatorios» o mandarse siempre. Al cancelar, la app dice «A quien estaba apuntado le llega un aviso». |
| B3 | leve | **La bienvenida le dice al simpatizante «Apúntate a la próxima salida»**, y no puede apuntarse. |
| B4 | leve | **Mi taller manda un correo por cada fecha:** tres seguidos a la misma persona el mismo día. Mejor uno con las tres. Y al guardar una fecha de hoy o ya pasada, la app dice «Te avisaremos… cuando falte un mes». |
| B5 | leve | **Los interruptores mezclan cosas.** «Recordatorios» vale para la salida de mañana y para Mi taller: darse de baja desde un correo del taller apaga también los recordatorios de salidas. «Cosas del club» junta bienvenida, respuestas a tus avisos y el resumen; y la página de baja de ese tipo dice «Dejarás de recibir la bienvenida y las respuestas a tus avisos», sin nombrar el resumen. |
| B6 | leve | **Recordatorio:** en la versión de texto sale dos veces «Van:» («Van: 4 apuntados» y «Van: ZZ, ZZ, ZZ, ZZ», solo nombres de pila); y recomienda pulsar «Estoy aquí» aunque la salida no tenga punto marcado en el mapa. |
| B7 | leve | **Responder a un correo no llega a nadie:** salen de `no-responder@` y sin dirección de respuesta. |
| B8 | leve | **El aviso a la administración no dice quién lo manda** («Desde Motoclub Viento Sur:» y el texto); hay que abrir `/admin`. |
| B9 | leve | **La invitación dice «está todo lo del grupo»** también cuando invita un club. |
| B10 | leve | **El resumen invita a «Ver las salidas y apuntarme»** sin mirar si la persona ya está apuntada a esa salida (no lo comprobé persona a persona; el texto es el mismo para todos). |

### Mejoras, por orden de valor

1. Arreglar B1 (último acceso y antigüedad en el club) antes de que el resumen salga un jueves de verdad.
2. Que la cancelación llegue siempre a quien iba (B2).
3. Un solo correo de Mi taller por persona y día, y separar su interruptor del de las salidas (B4, B5).
4. Dirección de respuesta (`hola@jauria.club`) en los correos a socios (B7).
5. Un correo cuando alguien cambia la contraseña de tu cuenta (hoy no llega nada; ver C1).
6. Textos: simpatizante en la bienvenida, «club o grupo» en la invitación, quién avisa en el correo a la administración.

---

## C) Privacidad y permisos

Se intentó de verdad, con la sesión de un socio raso, de un aspirante, de un simpatizante, de un socio de otro club, de la administración con solo la contraseña, y sin sesión; por direcciones directas y por la API de la base de datos.

### Lo que está bien (todo esto aguantó)

- **Matrículas.** Cada uno lee solo la suya. El socio, el aspirante y el de otro club reciben lista vacía de `matriculas_de_salida`; la presidencia ve las dos de quienes van. Escribir o cambiar la de otro: «Esa moto no es tuya» o no cambia nada. No aparecen en la salida, la ficha, el carné ni la tabla de motos.
- **Mi taller.** Nadie ve el de otro: ni compañero, ni presidente, ni otro club. Apuntar, cambiar o borrar en la moto de otro: rechazado (comprobado en la base que la fecha seguía igual). La pantalla del taller de otra moto da «no existe».
- **Teléfono y contacto de emergencia.** La tabla solo enseña lo propio. La ficha de un compañero con el teléfono oculto llega sin teléfono ni emergencia al socio; a la presidencia, con todo. Simpatizante y otro club: nada. El listado para Excel y el de BT Talk, vacíos para el socio.
- **Documentos.** El socio ve solo los de «todos los socios»; el de la junta le da 404; al simpatizante, 404 también el de socios. La dirección del fichero no se puede leer, `documento_ruta` contesta «permiso denegado» a todos (también al presidente) y `quitar_documento` no hace nada si no te toca. El PDF se sirve como privado y sin caché.
- **Otro club.** Un socio de `ejemplo-norte` no ve de `demo` ni de mi club: salidas privadas, noticias de socios, perfiles, miembros, apuntados, chat, invitaciones, solicitudes, avisos, denuncias, cuotas, inscripciones, plan, enlace de entrada, radio, puntos ni imágenes. Las pantallas de otro club le mandan a su web pública; las descargas a Excel y los contactos, 404.
- **`/admin` y sus funciones:** cerradas para todos menos la administración con el código del móvil (ver A).
- **Carné.** El código del carné no se puede leer de la tabla; cada uno obtiene solo el suyo. El carné público no enseña email, teléfono ni matrícula.
- **Subirse de rango y otras trampas por la API (socio raso):** hacerse presidente, meterse en otro club, cambiar el perfil o las preferencias de otro, publicar noticias, cambiar el club, darse puntos, tocar el plan, encender «En boxes» o cambiar La Manada: todo rechazado. Crear una salida «oficial» por la API la deja en **ruta libre**.
- **`/nueva-contrasena` con la galleta `jauria_recuperar=1` puesta a mano:** enseña el formulario pero al guardar dice «El enlace ha caducado» y la contraseña no cambia (comprobado entrando después con la de siempre). Mira además que la sesión venga del enlace del correo.
- **`siguiente=` de «Entrar»:** con `https://…`, `//…`, `/\…`, `javascript:` o `/admin` lleva al inicio del club; solo admite pantallas del propio club y enlaces de invitación. `/auth/confirmar` con destino de fuera manda a «recuperar».
- **Ficheros que no son lo que dicen:** como foto, un SVG con código llamado `.jpg`, un ejecutable llamado `.png` y un PDF: «no es una foto que se pueda abrir». Como documento, un HTML llamado `.pdf`, un `.exe` y un `.svg`: «Ese fichero no vale».
- **HTML y código colado:** en nombre de club, mote, «sobre mí», localidad, moto, noticia (título y texto), chat, salida, punto de encuentro, aviso, petición de alta, motivo de puntos, mensaje de «En boxes» y documentos, **todo sale como texto**. No saltó ninguna ventana de aviso en ninguna pantalla (incluidas las de `/admin` y el panel de la junta). En las noticias, solo los enlaces `https` se pueden tocar; `javascript:` no.
- **Registro libre apagado**, esquema `private` y GraphQL cerrados, y el almacén antiguo no lista nada.
- **Sin sesión:** el chat, los avisos y la ubicación contestan vacío; lo de la junta manda a «Entrar».

### Errores

| # | Gravedad | Qué pasa |
|---|---|---|
| C1 | media | **Con una sesión abierta hace poco, la contraseña se cambia sin saber la actual.** «Perfil» pide la contraseña actual, pero llamando directamente al servicio de cuentas con la sesión de un socio (`PUT /auth/v1/user` con la contraseña nueva) la cambió sin pedirla. Lo permite la regla de Supabase «cambio seguro» porque la sesión tenía menos de un día. Quien coja un móvil desbloqueado o una sesión recién abierta se queda la cuenta. Con la administración no funciona (pide el código). De la misma forma se puede pedir un cambio de email (manda confirmación a los dos correos), cosa que la app no ofrece. Mínimo: un correo «han cambiado tu contraseña». |
| C2 | leve | **Cualquiera sin cuenta puede meter texto en las métricas.** Mandé un «error» llamado `<script>alert(1)</script>` y quedó guardado (recortado a 500 letras); en `/admin/metricas` sale como texto, sin ejecutarse. Ya estaba apuntado como pendiente: sirve para ensuciar la pantalla y lo que lee la tarea diaria. |
| C3 | leve | **`/nueva-contrasena` enseña el formulario a cualquiera con sesión**, aunque luego lo rechace. Mejor mandar a «Perfil». |
| C4 | leve | **Una sesión ya abierta sigue viva hasta una hora** después de suspender la cuenta, de ponerle una contraseña temporal o de recuperarla (las sesiones se cierran, pero la que ya está abierta aguanta hasta que caduca). La pantalla de suspender lo avisa; la de la contraseña temporal, no. |
| C5 | leve | **«Perfil» se sale de ancho en el móvil (26 px)** cuando el nombre del club es largo y sin espacios: el botón «Dejar <nombre del club>» no parte la línea. |
| C6 | leve | Un socio puede escribir lo que quiera en los datos sueltos de su cuenta (por ejemplo `laboratorio: true`). No vi que la app lo use para nada (mira otro sitio que el usuario no puede tocar); conviene no usarlo nunca. |

### Mejoras, por orden de valor

1. Correo de aviso al cambiar la contraseña o el email de una cuenta, y valorar pedir siempre la contraseña actual también por detrás (C1).
2. Freno y limpieza del texto libre de las métricas sin sesión (C2).
3. Avisar en «contraseña temporal» de que la sesión abierta dura hasta una hora (C4).

---

## Lo que NO pude probar

- **Correos en clientes de verdad** (Gmail, iPhone): solo en el buzón local. Tampoco el envío por Brevo ni que no caigan en «no deseado». En local los correos de la cuenta (recuperar contraseña) salen de «Admin <admin@email.com>», que es la configuración local de Supabase; no sé cómo salen en pruebas.
- **El paso de «un mes» a «una semana» de la misma fecha de Mi taller**: haría falta que pasaran los días. Probé las dos con fechas distintas.
- **El resumen en jueves sin forzar**: hoy es sábado; solo comprobé que sin forzar no manda nada. Para la regla de los 28 días **cambié a mano la fecha de un correo ya mandado a una cuenta mía** (27 y 29 días atrás).
- **El tope diario de correos** (220) al llenarse, y qué se queda sin mandar.
- **Salud y métricas con datos reales**: en local la app no apunta métricas, así que «personas en la app» sale a 0 para todos.
- **«Copiar fotos»** de `/admin` (no sale sin el almacén de fuera) y el control antirrobots (sin claves en local).
- **Retirar foto / moto / textos** desde `/admin/usuarios` y **los 20 usuarios al azar** del laboratorio: no los pulsé.
- **Que la pantalla de un socio se recargue sola** al apagar «En boxes»: comprobé que una visita nueva vuelve a entrar, no la recarga automática.

## Efectos de mis pruebas sobre los demás probadores

- «En boxes» estuvo encendido **alrededor de un minuto** (15:18): durante ese rato los otros probadores vieron la pantalla de espera.
- Al lanzar la tarea de correos mandé también **5 recordatorios de Mi taller a usuarios suyos** y, al forzar el resumen, **16 correos «lo que se mueve en tu club» a gente de `demo`, `ejemplo-norte`, `auditoria-club` y `auditoria-grupo`**. Esas personas no recibirán otro resumen en 28 días, y esos recordatorios de taller ya no se repetirán.
- En `demo`: un mensaje de chat de prueba (denunciado y borrado por su junta), un aviso de `socio2@demo.test` (queda resuelto) y dos ajustes de puntos a esa misma persona (deshechos; vuelve a tener 154).

## Cómo ha quedado

- **«En boxes»: apagado** (comprobado al final: `mantenimiento: false`).
- **Clubes «zz-»: los tres borrados** desde `/admin`. Quedan solo `demo`, `ejemplo-norte`, `auditoria-club` y `auditoria-grupo`.
- **Cuentas `zz…`: las nueve borradas** desde `/admin`, y el usuario de laboratorio también.
- **Segundo paso de la administración: quitado** al terminar (estaba sin dar de alta al empezar), así que la próxima vez volverá a enseñar el QR.
- Restos que no se pueden borrar desde la app: las dos peticiones de alta (cerradas), las anotaciones del registro, 44 líneas en el historial de correos mandados y una línea de métricas de prueba.
