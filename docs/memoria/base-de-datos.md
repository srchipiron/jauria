# Base de datos de Jauría

## Base de datos

Una sola base para todos los clubes: cada tabla lleva `club_id` y la RLS separa un club de otro.

- Tablas: `clubes`, `perfiles`, `miembros` (un rol por persona y club), `permisos`, `permisos_rol` (reparto por club; se rellena solo al crear el club), `permisos_miembro` (ajuste por persona), `noticias` (`publica` o `socios`), `salidas`, `asistencias`, `solicitudes` («quiero unirme»).
- Roles (`rol_club`): presidente, junta, jefe_ruta, socio, aspirante, simpatizante.
- Permisos: `club.administrar`, `socios.gestionar`, `noticias.publicar`, `salidas.organizar`, `privado.ver`, `salidas.apuntarse`. El simpatizante no tiene ninguno.
- En la RLS: `club_id = any ((select private.clubes_con('permiso'))::uuid[])`. Las funciones de apoyo viven en el esquema `private` (`puede`, `clubes_con`, `mis_clubes`, `comparte_club`). Para la interfaz: `public.mis_clubes()` devuelve los clubes del usuario con su rol y los permisos de su papel (`private.puede_por_papel`, migración 135: sin lo que la administración de Jauría tiene en todos; eso lo pone la app con el modo «arreglar»).
- `salidas.apuntados` lo mantiene un disparador; no se escribe a mano.
- `suscripciones_avisos` (migración 115): un móvil por fila (dirección del servicio de avisos y sus dos claves), las pone `guardar_suscripcion_avisos` y cada uno ve y quita las suyas. `private.empujes`: la cola de a quién avisar de qué club (la llenan los disparadores `zz_empujar` de `chat_mensajes`, `noticias`, `salidas`, `solicitudes` y `salida_espera`, y `zz_empujar_a_inscritos` de `salidas`, solo para quien tiene móvil suscrito y `en_pantalla`; `private.miembro_puede` es `puede` para otra persona). La app la saca con `sacar_empujes` y lee las claves VAPID con `claves_de_avisos` (solo `service_role`). En la caja fuerte (Vault): `avisos_vapid`, `avisos_url` (a dónde llama pg_net) y, aparte, `apk_almacen`/`apk_clave` (la firma de la APK).
- `movimientos` (migración 116): las cuentas del club, solo para `socios.gestionar` (ni los socios las ven). `origen` 'a_mano' (las apunta la junta) o 'cuota'/'inscripciones' (una fila por cuota o por salida que rehacen `private.cuenta_de_cuota` y `private.cuenta_de_inscripciones` desde los disparadores `zz_cuentas` de `cuota_pagos`, `cuotas`, `inscripciones` y `salidas`; se saltan las reglas con `jauria.cuentas_solas`). Quien borra su cuenta no saca su pago de la caja y la limpieza de inscripciones de más de 6 meses no lo toca. `categoria` 'caja' = lo que ya había (suma al saldo, no al año). El justificante va a R2 como `<club>/j.<uuid>.<ext>`; `justificante_ruta` no la lee nadie desde fuera (se descarga por `/c/<club>/cuentas/<id>`); `quitar_movimiento` y `quitar_justificante` devuelven la ruta para borrar el fichero.
- `public.mis_datos()` (migración 117; desde la 118 es `private.mis_datos_base()` más `antirrobo`): todo lo de quien lo pide (`auth.uid()`, sin parámetro: no se puede pedir lo de otro) en un JSON: cuenta, perfil y reservados, motos con matrícula, Mi taller, clubes, salidas (con llegada y vuelta), salidas organizadas, puntos (`mis_puntos` club a club), palmarés, cuotas, inscripciones, votos, mensajes, noticias, rutas de fotos y preferencias. De los demás solo nombres de club y salida. **Al añadir una tabla con datos de una persona, añadirla aquí.**
- `motos_antirrobo` (migración 118): ficha antirrobo de cada moto (bastidor limpio y comprobado, color, señas), solo su dueño (JAU125). Si `robada_en` tiene fecha, `public.moto_robada(cartel)` (anon) da el cartel con la foto y la matrícula; al quitar la fecha se borran dónde y el aviso y el cartel deja de verse. `cartel`: 32 letras al azar, no cambia.
- `libro_socios` (migración 119): el libro de socios de cada **club** (no grupo), solo lo ve `socios.gestionar`. Lo lleva `private.libro_socios_al_dia` desde los disparadores `zz_libro_socios` de `miembros`, `clubes` (al pasar a club) y `perfiles` (nombre): fila con número correlativo (candado por club) al ser socio activo que no es aspirante ni simpatizante; `baja` al irse, al quitarlo, al pasar a simpatizante o al borrar la cuenta (`a_libro_socios`, antes del borrado; la fila se queda con el nombre y `usuario_id` nulo). Nadie la escribe a mano.
- `actas` (migración 119): libro de actas (asamblea ordinaria, extraordinaria o junta directiva). Las escribe `socios.gestionar` como borrador; aprobada (`aprobada`, `aprobada_en`) no se cambia ni se borra (JAU127). Número correlativo por club (candado), 500 como mucho (JAU128). Los socios (`privado.ver`) ven solo las aprobadas. Lleva `zz_registro_admin`.
- `van_sin_cuenta` (migración 181): quien dice «Voy» desde el enlace de una salida, con solo su nombre. La lee quien ve lo privado del club (menos `clave`), la quita quien lleva la salida y escribe solo el servidor (`voy_sin_cuenta`, `ya_no_voy_sin_cuenta`); `salida_del_enlace` es lo que ve quien trae el enlace. Se borra a los 7 días de la salida.
- Salidas entre clubes (migración 121): `private.salida_clubes` (qué club invita a cuál a qué salida, estado invitado/acepta/rechaza) y `private.visitas` (qué inscripción es de alguien de otro club). Van en `private` y solo por funciones (`invitar_club`, `quitar_invitacion`, `responder_invitacion`, `invitados_de_salida`, `salidas_conjuntas`, `ir_de_visita`, `clubes_para_invitar`, `invitaciones_sin_contestar`) porque **una tabla de `public` con enlace a `salidas` y a `clubes` (o un segundo enlace de `inscripciones` a `clubes`) vuelve ambiguo `salidas → clubes!inner(...)` en PostgREST (PGRST201) y rompe /rutas, la portada, el .ics, el GPX y la hoja de ruta**. Los de visita son inscripciones normales (cuentan en `private.plazas_ocupadas` y en `mis_datos`); si su club dice que no, `private.quitar_visitas` borra las no pagadas. Máximo 10 clubes por salida.
- `peligros` y `peligro_votos` (migración 122): avisos de peligro en la carretera que ponen los socios (`privado.ver`), con caducidad propia (24/48/72 h); los votos solo por `peligro_votar`. Ver `historia.md` → «Peligros en la carretera».
- `private.pases_de_ubicacion` (migración 123): el pase de la app de Android para mandar la ubicación con el móvil bloqueado (solo su huella sha256, uno por persona y salida, caduca a las 14 h de la salida). Se pide con `pase_de_ubicacion` (con sesión) y se usa con `ubicacion_con_pase` y `parar_pase`, que solo llama el servidor con la clave de servicio (`app/app/ubicacion/route.ts`). `quitar_pase_de_ubicacion` y `tengo_pase_de_ubicacion` para la web.
- `salidas.paradas` (migración 109): desayuno, café, repostaje o comida con km, minutos y sitio; lo comprueba `private.paradas_validas` (JAU116). Sirve para la hora de paso y el tiempo de la ruta.
- `pegatinas` (migración 161): la pegatina de cada club para el muro de la portada, solo por funciones (`poner_pegatina`, `quitar_pegatina`, `admin_revisar_pegatina`); la lee solo quien administra el club. Lo público es `muro_de_pegatinas()`: solo las aceptadas de clubes activos, revisados y no privados.
- `paradas_del_club` (migración 162): los sitios donde el club ya ha parado (tipo de parada, sitio, `veces`, `ultima`). Solo los escribe el disparador `a2_paradas_del_club` de `salidas` al guardar `paradas` (cada sitio suma una vez por salida; 100 por club como mucho, sin error). La ven `salidas.organizar` y `salidas.proponer`; la borra `salidas.organizar` (con `zz_registro_admin`).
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
| JAU085 | La lista de espera es solo para salidas completas y futuras, y para quien puede apuntarse |
| JAU086 | «Quiero ser socio»: solo un simpatizante del club, por sí mismo; y quién la pidió no se cambia |
| JAU087 | «Ya estoy en casa»: solo quien va, desde la hora de la salida hasta el día siguiente (y ya no comparte su ubicación) |
| JAU088 | Ya has marcado tu llegada en otra salida hace poco (una sola salida cada 3 horas) |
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
| JAU032 | A alguien de la junta solo lo nombra, cambia o da de baja quien administra el club |
| JAU033 | Solo la junta de su club o la administración retiran lo de un perfil |
| JAU034 | Para volver al club hace falta una invitación nueva (la junta no reactiva a quien se fue) |
| JAU035 | Una salida nueva no puede ser en el pasado |
| JAU036 | Esa persona ya está en el club: no hace falta invitarla |
| JAU037 | Como mucho 6 motos por persona |
| JAU038 | Mi taller: la moto no es tuya, o demasiados apuntes (300), fechas (20) o papeles (10, migración 163; también si el fichero no está en su carpeta) por moto. El carné (migración 113) va sin moto, uno por persona |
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
| JAU079 | Quitar a alguien de la lista: solo quien organiza salidas, en las dos semanas siguientes |
| JAU080 | La ubicación solo se comparte alrededor de la hora de la salida |
| JAU081 | Solo comparte su ubicación quien está apuntado a la salida |
| JAU090 | Solo la administración de Jauría puede hacer esto |
| JAU091 | Esa dirección ya la usa otro club |
| JAU092 | Demasiados avisos abiertos (10) |
| JAU094 | Los ajustes de La Manada no son válidos (7 rangos de menos a más, desde 0) |
| JAU095 | Puntos a mano solo para usuarios del laboratorio y en un club suyo |
| JAU096 | Los datos del plan de un club no son válidos (administración) |
| JAU098 | Ese agente no está en el taller (`taller_apuntar`) |
| JAU099 | Contratar o despedir en el taller: falta el motivo, el taller está lleno (11 mesas) o es el jefe o la de contrataciones |
| JAU097 | El ajuste de puntos no es válido (motivo, de 1 a 1.000, de su club, no a uno mismo) |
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
| JAU116 | Las paradas de una salida no están bien (tipo, km de 0 a 2000, de 5 a 240 minutos, como mucho 4) |
| JAU117 | Esa persona no está en el club de esa salida (la administración apunta o cambia a alguien de salida) |
| JAU118 | Solo quien lleva la salida reparte los papeles (abre, cierra, botiquín, mecánica) |
| JAU119 | Los papeles de la salida son para quien va a ella |
| JAU120 | Avisos con la app cerrada: sin cuenta, o el móvil no ha dado bien su suscripción (o faltan las claves) |
| JAU121 | Los cobros de cuotas e inscripciones se apuntan solos en las cuentas: no se cambian a mano |
| JAU122 | El justificante tiene que estar en la carpeta de este club |
| JAU123 | Como mucho 3.000 apuntes al año por club en las cuentas |
| JAU124 | Llevarse los datos: hay que entrar con la cuenta |
| JAU125 | Ficha antirrobo: esa moto no es tuya |
| JAU126 | El bastidor no parece bien escrito (de 11 a 17 letras y números, sin I, O ni Q) |
| JAU127 | Un acta aprobada no se cambia ni se borra |
| JAU128 | Como mucho 500 actas por club |
| JAU129 | Solo quien organiza invita a otros clubes, y a una salida oficial, programada y por hacer |
| JAU130 | No se invita al propio club, a uno inactivo ni a más de 10 |
| JAU131 | Esa salida no está abierta a tu club (no os han invitado o no habéis dicho que vais, y no es una abierta y oficial: `private.salida_para_todos`, migración 175) |
| JAU132 | Solo quien organiza salidas en el club invitado contesta la invitación |
| JAU133 | Demasiados avisos de peligro seguidos (10 en 24 horas por persona) |
| JAU134 | El aviso de peligro no está bien (qué es, dónde, nota de 140, 24/48/72 h, foto tuya y del club) |
| JAU135 | Ese aviso de peligro ya no está (caducado, quitado o de un club que no es el tuyo) |
| JAU136 | El pase para compartir la ubicación con el móvil bloqueado solo lo pide quien va a la salida, el día de la salida y si no está ya en casa |
| JAU137 | Esto va con un plan de pago y el club o grupo no lo tiene al día (desde el 1/5/2027, pasado el mes de margen) |
| JAU138 | El pago no es válido (importe, cómo se pagó o el día), ya se apuntó uno igual hace menos de 2 minutos, o quien avisa de un pago no lleva el club |
| JAU139 | Los datos de cobro (Bizum o enlace de Revolut) no son válidos |
| JAU140 | Esa petición de alta ya no se puede dar de alta (ya hecha, descartada o sin email) |
| JAU141 | Enlace de «Confirma tu correo para crear…» que ya no vale (caducado, descartado o vetado), o nombre de club feo al cambiarlo |
| JAU142 | La sede no está encendida en «Lo que usa el club» (o no es un club) |
| JAU143 | Hora de cierre de la sede rara (pasada o a más de 18 horas) |
| JAU145 | Abrir o cerrar la sede sin tener llave |
| JAU146 | Producto de la nevera mal (nombre, precio de 0 a 1.000 €, cantidades, foto de fuera, más de 200) |
| JAU147 | Producto de la nevera que ya no está o del que no quedan |
| JAU148 | Consumo de la nevera que ya no se puede deshacer (más de 10 minutos, pagado o de otro) |
| JAU149 | Norma del club mal (texto, número, puntos o más de 100) |
| JAU150 | Falta que no se puede apuntar (persona o norma de fuera, a uno mismo, nota larga) |
| JAU151 | Mensaje del buzón mal (vacío, largo, o ya van 5 hoy) |
| JAU152 | Versión de una falta que no se puede dar (no es tuya, ya no cuenta, vacía o larga) |
| JAU153 | Sede cerrada o llena al decir «Estoy en la sede», o aforo raro |
| JAU154 | No quedan tantos de ese material en la sede (están prestados) |
| JAU155 | Material mal (nombre, cantidad, dónde, foto) o sin encender |
| JAU156 | Nombre o mote de una persona feo, o que no se ve (migración 182), al cambiarlo desde «Mi perfil» (al dar de alta la cuenta no falla: queda «Sin nombre») |
| JAU157 | Tiene la verificación en dos pasos activada y la sesión entró solo con la contraseña (`aal1`): cualquier petición se frena hasta escribir el código (migración 158; con Google no, migración 160) |
| JAU159 | «Guardar para hacerla»: no es una salida abierta con ruta, sin sesión, o ya hay 100 guardadas (migración 164) |
| JAU160 | «Sí que la hicimos»: no la lleva esa persona, no la canceló la app, han pasado 14 días, o se quiere hacer oficial una recuperada (migración 179) |
| JAU161 | «Voy» sin cuenta: la salida no lo admite (inscripción, plazas, tipos de moto, pasada o cancelada) o el enlace ya no vale (migración 181) |
| JAU162 | «Voy» sin cuenta: ya hay 20 en la salida (migración 181) |
| JAU163 | «Voy» sin cuenta: el nombre no vale o no se ve (migraciones 181 y 182) |
| JAU158 | La pegatina no vale: sin permiso, imagen que no es del club, ya no hay pegatina o motivo de más de 200 letras (migración 161) |
| JAU040 | La invitación ya no es válida: usada, anulada o caducada |
| JAU041 | Una invitación cerrada no se cambia, y solo la acepta la persona invitada |
| JAU042 | Ya perteneces a este club |
| JAU043 | En un club solo se entra con una invitación |
| JAU044 | Demasiadas solicitudes «quiero unirme» pendientes |
| JAU039 | Ya estuviste en este club o grupo: para volver por el enlace hace falta una invitación personal |
| JAU048 | Demasiadas entradas seguidas por el enlace (30 en una hora) |
| JAU049 | Solo quien lleva a la gente abre, cambia o cierra el enlace de entrada |

