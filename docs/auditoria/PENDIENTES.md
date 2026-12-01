# Pendientes de la auditoría

Lista viva de lo que encuentran las auditorías (ver `GUIA.md`). Lo arreglado se tacha con su versión; lo que deja de
tener sentido se quita. Ordenado por gravedad dentro de cada apartado.

## Errores abiertos

Del 1/12/2026 (`diaria/2026-12-01.md`), todos leves:

- Mi taller: guardar una fecha ya vencida dice «te avisaremos cuando falte un mes».
- Mi taller: en el cuaderno, «La cifra está bien aunque sea menor que en otro apunte» sale siempre.
- Vitrina de logros: al elegir uno, los otros dos huecos se quedan vacíos.
- Ficha: «Si lo bloqueas» (no neutro).
- Logros exclusivos con «La tiene el 100 % del club».

## Mejoras propuestas (decide el dueño o se hacen cuando toque)

- Tras recuperar la contraseña, explicar cómo dejar que el móvil la recuerde (1/12).
- Fechas vencidas de «Mi taller» arriba y en rojo, con «Hecha: renovar» a mano (1/12).

- Al limitar una salida por tipo de moto, avisar a quien la crea si su moto no es de ese tipo (30/11).

- Subir a «Mi taller» los papeles de la moto (póliza, permiso de circulación): necesita un almacén privado.
- Que la junta pueda retirar las fotos de las otras motos de alguien (hoy solo la de la principal).

## Seguridad

- Quitar `'unsafe-inline'` de las normas de contenido del navegador: exige nonces y que todas las páginas se generen
  al momento (más lentas). Decidir antes del sitio real.
- Del dueño: claves del control antirrobots de Cloudflare en Vercel (sin ellas no comprueba nada).

## Arreglado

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
