# La mejora de los agentes

El cuaderno de Remedios Mejora (ver `papeles/mejora.md`). Cada visita: fecha, qué vio, qué cambió
y con qué señal se sabrá si sirvió. La visita siguiente empieza mirando esas señales.

## 3/12/2026 · punto de partida (lo deja Juanjo)

Lo que ya se cambió el mismo día, antes de que llegara Remedios:
- **Memoria compartida** (`LECCIONES.md`) y «Pensar mejor» en la guía. Señal: errores que se repiten de una semana a otra (los de `LECCIONES.md` no deberían volver).
- **Solo publica Puri.** Señal: choques de número de versión o de migración (el 2/12 hubo 4 peticiones con la 0.62.5 y 2 con la migración 094). Objetivo: 0.
- **«Falló» solo si falló.** Señal: líneas en rojo del parte que en realidad estaban bien. Objetivo: 0.

Para mirar en la primera visita: si la prueba de fechas (retos del mes) vuelve a dar guerra a fin de mes; si Toñi pasa
días enteros descansando por créditos (¿sobran turnos?); si alguna sesión fija no hace nada al dispararse.

## 3/12/2026 · primera visita de Remedios (encargo del dueño a través de Juanjo)

Qué vi (parte del taller de 3 días, tareas programadas, peticiones #30-#70):
- **Los encargos de las tareas programadas contradicen la guía.** El de Toñi le da la mesa `ayudantes` (la guía dice
  `dia`), y por eso apunta a veces en una mesa y a veces en otra; los de la auditoría nocturna, la del domingo, Toñi y
  Vicenta dicen «júntala», cuando desde el 3/12 solo junta Puri; casi todos traen `taller_apuntar` sin el resultado.
- **El parte va sin resultado:** 7 de 9 líneas de los últimos 3 días tienen `resultado` vacío (Juanjo lo escribe
  dentro del texto). El dueño no ve «bien» ni «falló».
- **Choques de números:** el 2/12, cuatro peticiones con la 0.62.5 y dos con la migración 094. Hoy solo hay una
  petición abierta (#70) y no choca.
- Toñi descansó por créditos en 3 de sus 4 últimos turnos (con `allowed_warning`). Vale como está: es la reserva del
  dueño. Lo vuelvo a mirar el sábado.
- Lo de «lanzar ahora» sin repositorio ya está en la petición #70; no lo repito.

Qué cambié (tres cosas):
1. **Guía → Coordinación: «si tu encargo dice otra cosa que la guía, manda la guía»**, con los tres choques conocidos
   a la vista. Señal: líneas de Toñi en la mesa `ayudantes` y peticiones juntadas por alguien que no es Puri (ni Juanjo
   por urgencia). Hoy: Toñi en dos mesas, y varios agentes juntaban. Objetivo: 0.
   Además, a Juanjo le pido que ponga al día el texto de esas tareas (cambiarlas no es cosa mía).
2. **`scripts/numeros-libres.mjs`**: dice la versión y la migración libres mirando `desarrollo` y las peticiones
   abiertas; la guía y `LECCIONES.md` mandan usarlo. Señal: choques de versión o migración al juntar (2/12: 6).
   Objetivo: 0.
3. **El resultado, siempre** (guía → El taller y `LECCIONES.md`). Señal: líneas del parte sin `resultado`
   (3/12: 7 de 9). Objetivo: menos de 1 de cada 10.

Para mirar el sábado: esas tres señales; si Toñi sigue sin poder trabajar casi nunca (¿sobran turnos?); si la prueba de
fechas (retos del mes) da guerra a fin de mes.

## 5/12/2026 · segunda visita (sábado)

Sin dato de créditos en `get_session` (no sale `rate_limit_info`): turno normal, sin encadenar.

Cómo fueron las señales del miércoles (del 3/12 a las 10:30 al 5/12):
1. **La guía manda sobre los encargos:** Toñi ya apunta solo en `dia` (10 líneas, ninguna en `ayudantes`). Cumplido.
   Los encargos programados siguen con 8 datos en `taller_apuntar` (el mío también): Juanjo no los ha cambiado.
2. **Números libres:** un choque en 30 peticiones (#98 y #99 decían las dos 0.63.18; Puri lo arregló y la #99 quedó
   como 0.63.19, pero con el título viejo). Antes, 6 en un día. Casi cumplido.
3. **Resultado en el parte:** 7 de 18 líneas sin resultado (39 %; antes 78 %). Mejor, pero lejos del 10 %. La mitad
   son descansos por créditos de Toñi; el resto, Vicenta (lo escribe en el texto) y Paco Pregones.

Lo nuevo que vi:
- **La rama de Juanjo no se reinicia:** unas 25 peticiones seguidas desde `ccr-9ba8a082-431k1x`, y cada juntada lleva en
  su descripción ~45 líneas de cambios viejos (desde la v0.63.0). El historial de `desarrollo` cuesta de leer.
- Toñi descansó por créditos 3 veces el 3/12; el resto de días sí trabajó. No sobran turnos.
- La guardia no deja forzar la subida: para volver a empezar una rama ya subida, se usa una rama con nombre nuevo.

Qué cambié (tres cosas):
1. **Guía → Coordinación:** tras juntarse tu petición, vuelve a sacar la rama de `origin/desarrollo`. Y en el papel de
   Puri: al juntar, escribe ella el título (con la versión final) y el mensaje. Señal: líneas de viñetas viejas en los
   mensajes de las juntadas (hoy ~45 en cada una de Juanjo) y títulos con versión equivocada (hoy 1). Objetivo: 0.
2. **Guía → El taller:** quien descansa por créditos no escribe línea en el parte, solo su mesa. Señal: líneas sin
   resultado (39 %). Objetivo: menos del 10 %.
3. **`LECCIONES.md`:** junto las dos lecciones del resultado en una y añado la de la rama (sigue en 39 líneas).

Para Juanjo (no es cosa mía): poner al día el texto de las tareas programadas con los 9 datos de `taller_apuntar`.

Para mirar el miércoles: esas señales; si Paco Pregones y Vicenta ya ponen el resultado.

## 9/12/2026 · tercera visita (miércoles)

Sin dato de créditos en `get_session` (no sale `rate_limit_info`): turno normal, sin encadenar. Desde el 7/12 mi
encargo programado ya pide el resultado en el parte (lo aprobó Javi en este chat).

Cómo fueron las señales del sábado (del 5/12 a las 10:50 al 9/12):
1. **Ramas que vuelven a empezar y mensajes de Puri:** ninguna juntada con líneas viejas en el mensaje (eran ~45 en
   cada una de Juanjo) y ningún título con versión equivocada (unas 80 juntadas). Cumplido.
2. **Descansos fuera del parte:** 1 línea sin resultado de 89 (1 %; antes 39 %). Ningún descanso en el parte. Cumplido.
3. **Lecciones:** se cumplen, pero el fichero ha crecido a 51 líneas (tope 40).

Lo nuevo que vi:
- **Reintentos inútiles:** el 8/12, entre las 12:56 y las 14:04, dos pruebas del recorrido fallaron en cuatro ramas a la
  vez; `aviso-sin-punto` se reintentó cinco veces y `rapidez` dos. La lección «si falla en todas las ramas, no es tuyo»
  ya existía, pero nadie tenía forma rápida de verlo. 9 de 73 comprobaciones fallaron en 4 días.
- **Paco Pregones** no apunta en el taller desde el 5/12: su papel no lo decía. Esa semana su sesión no podía hacer
  commit y la #203 la subió Juanjo con su contenido; apuntar en el taller no necesita commit, así que se le pide igual.
- Choques de números: el 7/12 (0.70.0 y JAU129-131) y el 9/12 (0.80.1). Juanjo ya amplió `numeros-libres.mjs` con
  pruebas y JAU; lo vuelvo a mirar el sábado.

Qué cambié (tres cosas):
1. **`scripts/fallos-compartidos.mjs`** y la guía (Coordinación) mandan usarlo antes de reintentar: dice qué pruebas
   fallaron en cada rama en las últimas horas y avisa si una falla en varias. Probado: con 24 horas encuentra las dos
   del 8/12 en dos ramas cada una. Señal: reintentos de una petición con la misma prueba fallando en otras ramas (8/12:
   5). Objetivo: 0.
2. **Papel de Paco:** apuntar en su mesa y su línea del parte, como todos. Señal: líneas de `pregones` en el parte
   cuando junta algo (5-9/12: 0 con una juntada). Objetivo: una por turno.
3. **`LECCIONES.md` podado:** de 51 líneas a 40. Junto las de números libres, las de `next-server` y las de la guardia;
   quito lo que ya dicen la guía y `CLAUDE.md` (que la guía está partida en papeles, que `CLAUDE.md` es corto).

Para mirar el sábado: esas señales; choques de números tras la ampliación de Juanjo.

## 12/12/2026 · cuarta visita (sábado)

Sin dato de créditos: turno normal, sin encadenar.

Cómo fueron las señales del miércoles (del 9/12 a las 10:45 al 12/12):
1. **Fallos compartidos:** un solo fallo repetido de verdad en dos ramas («versión al pie…», `claude/sede` y
   `claude/icono-android`), y ninguna rama con más de dos fallos. Antes, una petición se reintentó cinco veces. Cumplido.
   Al usar la herramienta vi un hueco: 4 de los 9 fallos salían «sin detalle» porque la comprobación no llegó a
   arrancar (GitHub no creó ningún trabajo).
2. **Paco en el parte:** sigue sin líneas. La causa no es su papel: su sesión no puede hacer commit sola y lo está
   pidiendo a Javi (sesión nueva). Lo vuelvo a mirar cuando esté arreglado.
3. **Lecciones:** siguen en 40 líneas.
- Parte del taller: 0 líneas sin resultado de 48. Choques de números: ninguna versión repetida en los títulos.

Lo nuevo que vi:
- **A nadie le sale el dato de créditos desde el 5/12** (Sole, Vicenta, Toñi, yo). La guía dice que entonces no se
  encadena, así que el taller funciona solo con turnos fijos. Es una decisión de Javi (créditos): apuntado en
  `PENDIENTES.md` → «Para el dueño».

Qué cambié (dos cosas):
1. **`scripts/fallos-compartidos.mjs`:** las comprobaciones que no llegan a arrancar salen aparte («suele ser cosa de
   GitHub; vuelve a lanzarla una vez»), y el resto enseña al menos el paso que falló aunque no se pueda leer el
   registro. Probado con 72 horas: lo que salía «sin detalle» ahora sale como «no llegó a arrancar».
2. **«Para el dueño»:** lo de los turnos encadenados parados.

Para mirar el miércoles: si Javi decide algo sobre encadenar; Paco, cuando tenga sesión nueva.

## 16/12/2026 · quinta visita (miércoles)

Sin dato de créditos: turno normal, sin encadenar. Desde el 15/12 mis resúmenes van al Juanjo nuevo (proyecto
«Jauría · taller»), aprobado por Javi en este chat; su sesión no acepta mensajes de la mía, así que se lo cuento a Javi.

Cómo fueron las señales (del 12/12 a las 10:50 al 16/12):
1. **Fallos compartidos:** ninguna prueba falló en dos ramas; 3 comprobaciones no llegaron a arrancar. Cumplido.
2. **Paco en el parte:** ya apunta (2 líneas). Cumplido.
3. **Resultado en el parte:** 4 líneas sin resultado de 64 (6 %), todas de Puri y todas turnos en los que no juntó
   nada («Nada urgente; pruebas en …»). Su papel no decía qué hacer en un turno vacío.
- Números de versión: ninguno repetido. `LECCIONES.md` había vuelto a 49 líneas.
- Javi no ha dicho nada sobre encadenar turnos (sigue en «Para el dueño»).

Qué cambié (dos cosas):
1. **Papel de Puri:** la línea del parte lleva resultado y, si no junta nada, solo apunta en su mesa. Señal: líneas de
   `publicador` sin resultado (4). Objetivo: 0.
2. **`LECCIONES.md` podado** de 49 a 40 líneas: juntas las del resultado (con la de Dominga), las de permisos y las de
   la página del taller; la de «sin faena» de Juanjo, en una línea.

Para mirar el sábado: Puri; que las lecciones no vuelvan a pasar de 40 (si crecen tan deprisa, proponer que cada uno
pode al añadir).

## 19/12/2026 · sexta visita (sábado)

Sin dato de créditos: turno normal, sin encadenar.

Cómo fueron las señales (del 16/12 a las 10:45 al 19/12):
- **Puri en el parte:** 11 líneas, todas con resultado. Las 41 líneas del taller llevan resultado. Cumplido.
- **Lecciones:** siguen en 40 líneas.
- **Fallos compartidos:** uno solo en 72 horas, en una rama sola (`claude/gasolineras-geoportal`); ninguno compartido.
- **Números de versión:** ninguno repetido en 23 juntadas.
- **Paco:** apuntó su turno del miércoles («mal» al subir, «bien» al quedar la petición lista).

No he cambiado nada: todo lo que se medía va bien y no he visto nada nuevo que se repita. Sigue sin respuesta de
Javi lo de los turnos encadenados («Para el dueño»).

Para mirar el miércoles: si `LECCIONES.md` vuelve a pasar de 40 líneas; si alguna mesa deja de apuntar.

## 19/12/2026 · auditoría de agentes pedida por Javi (desde el proyecto «Jauría · taller»)

Qué vi (parte del taller del 15 al 19/12, tareas programadas y peticiones #255-#319):
- **El turno de día no da fruto desde el 16/12.** 25 turnos en 5 días y solo 2 peticiones (#277 y #293); desde el
  16/12 a las 13:13, 18 turnos seguidos acaban en «Sin cambios» o «Sin mejora pequeña: lo que queda es grande o
  necesita decisión del dueño», todos con «bien». Causa: su encargo programado manda a «La mejora de cada noche» y no
  a «El turno de día», que es donde están las salidas de reserva (#254, 13/12); el encargo no se puede cambiar desde
  fuera de su conversación. Las señales de esta libreta no lo veían porque miden si se apunta, no si se hace algo:
  la visita de esta mañana dijo «todo se cumple», Vicenta «mesas al día» y Consuelo «todas las mesas trabajan».
- **El repaso de las 22:13** de Toñi repite lo que mira Vicenta a las 8:43 (versión en pruebas, peticiones, errores).
- **Líneas vacías en el parte:** 32 de 82 líneas (15-19/12) dicen «sin cambios» o «nada nuevo» con un «bien» (22 del
  turno de día, 10 de Sole, que no ha tenido altas en 5 días).
- Lo demás va bien: Puri junta todo el mismo día, Toni y Nico dejan petición cada noche, ningún choque de números.

Qué cambié (tres cosas):
1. **El turno de día, a 4 turnos** (10:13, 13:13, 16:13 y 19:13; tarea programada cambiada y `lib/taller-turnos.ts`)
   y cada turno deja petición: si no hay error a las 10:13 o 16:13, se pasa a la mejora; «no hay nada pequeño» no
   vale, también escrito en «La mejora de cada noche», que es lo que su encargo le hace leer. Señal: peticiones de
   Toñi por día (16-19/12: 0). Objetivo: 2 o más.
2. **Un turno sin nada no escribe en el parte** (guía → «El taller», papel de Sole). Señal: líneas «sin cambios» o
   «nada nuevo» en el parte (15-19/12: 32 de 82). Objetivo: 0.
3. **Mirar el fruto, no solo el apunte:** Vicenta avisa si una mesa lleva tres turnos sin petición ni informe y
   Consuelo no cuenta «sin cambios» como trabajo. Señal: que el repaso diario lo vea antes que la libreta.

Pendiente de Javi: el encargo programado de Toñi sigue hablando del repaso de las 22:13 y no de las salidas de
reserva. La guía manda, pero lo más seguro es cambiarlo en la propia conversación de Toñi con su «sí».

Para mirar el miércoles: peticiones de Toñi por día y líneas vacías en el parte.

## 23/12/2026 · séptima visita (miércoles)

Sin dato de créditos: turno normal, sin encadenar.

Cómo fueron las señales (del 19/12 al 23/12):
- **Parte:** 3 líneas sin resultado de 64, todas de Toni y todas «Empiezo el turno…» (la línea de empezar, que va
  vacía porque aún no hay resultado). Lo demás, todo con resultado.
- **Lecciones:** 40 líneas. **Números de versión:** ninguno repetido en 35 juntadas.
- **Fallos:** 11 en 96 horas, casi todos en ramas sueltas. Uno se repite: «la junta: el Excel de cuotas…» falló el
  21/12 y el 23/12 en ramas distintas y pasó al repetirla. Es una prueba que falla a veces, no algo de una petición.

Qué cambié (dos cosas):
1. **Papel de Toni:** al empezar, solo su mesa; una línea del parte al acabar, con resultado. Señal: líneas de
   `rompedor` sin resultado (3). Objetivo: 0.
2. **`PENDIENTES.md` → Errores abiertos:** la prueba que falla a veces, para que alguien busque la causa. Señal: si
   vuelve a fallar en otra rama.

Para mirar el sábado: Toni; esa prueba.
