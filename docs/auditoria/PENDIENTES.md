# Pendientes de la auditoría

Lista viva de lo que encuentran las auditorías (ver `GUIA.md`). Lo arreglado se tacha con su versión; lo que deja de
tener sentido se quita. Ordenado por gravedad dentro de cada apartado.

## Errores abiertos

De los informes del 28/11/2026 (`2026-11-28/`). Ninguno grave abierto.

- Salidas que no dan puntos (libres, o de última hora en un grupo) siguen prometiendo «+N puntos» en la salida y el inicio.
- Una salida cancelada sigue enseñando «Vas a esta salida · Ya no voy» y el aviso de la ubicación en directo.
- Se admiten dos «Quiero unirme» con el mismo email (sale duplicada en el panel); inscripción de fuera duplicada por teléfono.
- Quien es dado de baja con la app abierta acaba en la web pública sin explicación; el club desactivado y la cuenta
  suspendida tampoco dan un mensaje propio.
- Al volver a un club llega otra vez el correo de bienvenida, y dice «Bienvenido» a todo el mundo (sin género neutro).
- Quien publica una noticia tiene su propio «Lo he leído».
- Fotos de más en galería, noticias y apartados: se guardan las que caben sin decir cuántas quedan fuera.
- Año de fundación 2099, coordenadas mal escritas en «Dónde estamos», apartado propio solo con título: se aceptan sin aviso.
- «Otra web» mal escrita: el mensaje pone de ejemplo Instagram.
- La web pública enseña «Próximas salidas abiertas» y «Noticias» vacías aunque el editor dice que no salen.
- Matrícula larguísima se recorta sin avisar; la misma matrícula en dos motos.
- Mi taller: dos ITV para la misma moto; km del cuaderno por debajo del último sin aviso.
- Mensajes verdes de «Guardado» que se quedan pegados al hacer otra cosa.
- Ficha: «Presidenta» y debajo «Presidente»; carné «Pon tu foto y la de tu moto» con la moto ya puesta.
- Cuota creada con fecha pasada pone a todos «Tiene cuotas pendientes» al momento.
- Contraseña corta al entrar por enlace: el aviso lo da el navegador, no la app.
- Vocabulario de grupo que queda: «Liga de clubes», «tu club» en la baja de correos, «Cargo» en el Excel, «tuclub».
- Nombres de los papeles en un grupo que confunden («Guía de ruta» y «Organiza»).

## Mejoras propuestas (decide el dueño o se hacen cuando toque)

- Subir a «Mi taller» los papeles de la moto (póliza, permiso de circulación): necesita un almacén privado.
- Que la junta pueda retirar las fotos de las otras motos de alguien (hoy solo la de la principal).
- Editar un apunte de «Mi taller» (hoy se borra y se apunta otro).
- Aviso por kilómetros en «Mi taller» («cada 6.000 km») y cuaderno en PDF para vender la moto.
- Avisar a la junta (campana o correo) cuando llega un «Quiero unirme» o alguien entra por el enlace.
- «Hecha: renovar un año» en las fechas de Mi taller; lista de espera en salidas completas.
- Simpatizante: inscribirse en salidas abiertas con inscripción y botón «Quiero ser socio».
- Administración: registro legible con nombres, una tabla de clubes en el ordenador, cerrar el círculo de la petición
  de alta, ver usuarios sin buscar, denuncias con enlace directo al club.
- Volver a abrir una encuesta cerrada; enlaces que se puedan tocar en las salidas y el chat; ayuda que encuentre
  palabras parecidas; marca «Con inscripción» en las tarjetas.
- Al simpatizante le llega «Salida nueva: ¿te apuntas?» aunque no puede apuntarse.
- De informes anteriores: quitar de la lista a quien se añadió por error; puntos negativos; el registro de la
  administración enseña códigos en vez de nombres; invitaciones de presidente sin lista ni anular; el rango no baja al
  deshacer puntos.

## Seguridad (segunda tanda de la auditoría del 27/11/2026)

- ~~La ruta de un documento salía del servidor~~ · ~~cambiar la contraseña olvidada con una galleta fabricada~~
  (arreglado en v0.49.1).
- Freno propio de intentos en «Entrar»; formularios sin cuenta llamados sin pasar por el control antirrobots; cuentas
  creadas con un email ajeno sin verificar; texto libre en las métricas; cupo de fotos agotable con la galería; Liga sin
  tope diario; normas de contenido del navegador más estrictas.

## Arreglado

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
