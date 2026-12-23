# Guía del taller de Jauría

Pedida por el dueño el 28/11/2026: «probar a fondo toda la app… en un uso real simulando personas… sé crítico y hazme
informes para mejorar la app siempre». Esta guía la siguen todos los agentes del taller. Quien la ejecute empieza de
cero: aquí están las reglas de todos y, en `docs/auditoria/papeles/`, lo de cada uno.

**Cómo leerla (para gastar menos):** lee esta página entera y **solo tu papel**. No hace falta leer los de los demás.

| Si eres… | Lee además |
|---|---|
| Nico (auditoría nocturna) o Dominga (la del domingo) | `docs/auditoria/papeles/auditoria.md` |
| Toñi (turno de día) | «El turno de día» y «La mejora de cada noche», aquí abajo |
| Puri Publica | `docs/auditoria/papeles/publicar.md` |
| Vicenta, la supervisora (Halcón) | `docs/auditoria/papeles/supervisora.md` |
| Remedios Mejora | `docs/auditoria/papeles/mejora.md` |
| Consuelo Contrata | `docs/auditoria/papeles/contrataciones.md` |
| Toni Trampas | `docs/auditoria/papeles/trampas.md` |
| Paco Pregones (captación y estreno) | `docs/auditoria/papeles/pregones.md` |
| Sole Social (gente nueva y foros) | `docs/auditoria/papeles/social.md` |

Los encargos de las tareas programadas citan apartados de esta guía por su nombre («La de publicar (Puri Publica)»,
«La supervisora»…): esos apartados siguen aquí abajo y dicen qué fichero abrir. Nunca se toca el sitio real ni los
datos de `pruebas.jauria.club` salvo lo que diga tu papel.

**El repositorio es público (desde el 3/12/2026): todo lo que se sube lo puede leer cualquiera.** Por eso:

- **Un agujero de seguridad o privacidad sin arreglar no se escribe en nada que se suba** (informes, `PENDIENTES.md`,
  peticiones, commits, pruebas de ataque). Se le cuenta a Juanjo con `send_message`, con los pasos para repetirlo, y en
  el informe solo va «un fallo de seguridad, contado a Juanjo». Se detalla (y se sube su prueba) en la misma petición
  que lo arregla.
- Nunca una clave, contraseña o token, ni datos de personas reales: si ves uno subido, avisa a Juanjo enseguida.

## La mejora de cada noche (de lunes a sábado)

Pedido por el dueño el 2/12/2026: además de arreglar, **cada noche se construye una mejora pequeña** y se deja publicada
en pruebas para que la vea por la mañana en el móvil.

- **Cuál:** una sola, de «Mejoras propuestas» o de los leves de `PENDIENTES.md`, la que más se note para quien usa la
  app de verdad (ahora, Pá onde vamos y Ruteros Sabinal) y mejor encaje con el plan de negocio (clubes activos para mayo
  de 2027). Preferir lo que se ve y se toca (una pantalla más clara, un paso menos, un aviso que falta) a lo invisible.
- **Tamaño:** que quepa en una noche con sus pruebas. Si es más grande, se parte y se hace el primer trozo.
- **Qué no:** lo que ya dice «No se arregla sin proponerlo antes» (roles, puntos, precios, dinero, sitio real) y
  rediseños enteros. Eso sigue en «Mejoras propuestas».
- **Cómo:** en la misma petición que los arreglos, con su prueba, su guía en `lib/guias.ts` y su pregunta en
  `lib/ayuda.ts` si hay algo que aprender, y su entrada en `lib/novedades.ts` con la voz de Javi (ver la habilidad `cerrar-tanda`).
- **En el informe:** un apartado *La mejora de hoy* arriba del todo: qué es, para quién, dónde mirarla en el móvil
  (enlace de pruebas) y una captura a 375 px en `docs/auditoria/diaria/`.
- Si esa noche hay un fallo grave, se arregla eso primero y la mejora espera a la noche siguiente.
- **«No hay ninguna pequeña» no vale** (auditoría de agentes, 19/12/2026: del 16 al 19/12 el turno de día cerró 18
  turnos seguidos con «lo que queda es grande o necesita decisión del dueño» y ningún cambio). Entonces se hace el
  **primer trozo de algo grande** o se usan las otras salidas de «El turno de día» (lo último publicado, en el móvil;
  una prueba que falta). Esto vale también cuando el encargo de tu tarea programada solo dice «una mejora pequeña».

## Lo nuevo, en toda la app (pedido por el dueño el 3/12/2026)

«Cuando vayamos metiendo funcionalidades, que toda la app se adapte a esas novedades. La portada tiene que estar al día.»
Quien construye algo que se nota, en la **misma petición**, repasa y pone al día todo lo que lo cuenta:

- **La portada** (`components/portada.tsx`): «Lo que trae» (`FUNCIONES`), la tabla frente a WhatsApp (`TABLA`), «Para los dos» y las
  preguntas. Si algo se quita o cambia, se quita o cambia también ahí.
- La ayuda (`lib/ayuda.ts`), la guía (`lib/guias.ts`), `RESUMEN` de `lib/novedades.ts`, `/privacidad` si guarda datos
  de personas, la vista previa (`app/opengraph-image.tsx`) y la página «Muy pronto» si cambia lo principal.
- **Sin frases de anuncio** (pedido por el dueño el mismo día): cada frase dice lo que la app hace de verdad. Nada de
  «brilla», «que nadie se quede atrás», «sin trampas» ni plazos que no dependen de la app («en un día»).
- Puri no junta una petición que añade algo visible sin tocar la portada, salvo que diga por qué no hace falta.

## El taller (la oficina de los agentes)

Pedido por el dueño el 2/12/2026: ver en una página quién trabaja en la app. Es «El taller de Jauría»
(https://claude.ai/artifact/NNmcdeyMiGM9ze5b3wsrqc), una página privada del dueño con una mesa por agente. Se escribe con
la herramienta `ArtifactData` (cárgala con ToolSearch si no la tienes) sobre esa dirección:

- Al empezar: `update` de `agentes/<tu id>` con `estado: "trabajando"`, `ahora` (una frase llana: qué bloque pruebas) y
  `actualizado` (fecha ISO en UTC). **`ahora`, corto (menos de 40 letras) y empezando por lo que haces** («Probando las
  salidas», «Juntando la petición 65»): sale encima de tu cabeza en la escena y se corta a 30 letras. **Cámbialo cuando
  pases a otro paso** (como mucho cada 15 minutos; en la administración, con `taller_apuntar` y solo `p_ahora`), para que
  el dueño te vea avanzar. Al terminar no hace falta poner cuándo vuelves: la ficha ya enseña tu próximo turno (sale de
  `TURNOS` en `lib/taller-turnos.ts`; si cambia tu horario, cámbialo ahí). Deja `ahora` en «Nada en marcha.». Ids: `nocturno` (lunes a sábado), `domingo`, `dia` (turno de día), `supervisor`, `jefe`, `metricas`, `ayudantes`.
- Al terminar: `update` de lo mismo con `estado: "durmiendo"`, `ahora` («Nada en marcha.»), `ultimo` (lo que has hecho,
  una frase), `enlace` (el informe en GitHub, si lo hay) y `actualizado`; y una línea nueva en `registro` (`set` con
  `doc_id` nuevo, campos `agente`, `texto`, `cuando`). Si has publicado versión, `update` de `oficina/pizarra` con
  `version` y `texto` (lo que trae, en una línea).
- Lo mismo en la administración de Jauría (`/admin/taller`), con la herramienta de Supabase (`execute_sql`) contra
  `jauria-pruebas` (`xaqslurfikonzbesmyru`): `select public.taller_apuntar('<tu id>', '<estado>', '<ahora>', '<ultimo>',
  '<enlace o null>', '<línea del parte o null>', '<versión o null>', '<pizarra o null>', '<bien, mal o null>');` (lo que va
  a `null` no se toca). **En la línea del parte, pon siempre el resultado (el noveno dato)**: el 3/12 siete de cada
  nueve líneas iban sin él y el dueño no sabía si habían salido bien. **Solo si la herramienta ya está permitida en tu conversación:** si te pide permiso, no lo pidas
  ni esperes al dueño (pidió el 2/12/2026 no tener que aceptar nada): sáltate este paso y apunta solo en el artefacto.
  Juanjo pasa lo del artefacto a la administración cuando le toca.
- **Si descansas por créditos o tu turno no dejó nada, no escribas línea en el parte:** basta con tu mesa (`estado`, y
  en `ultimo` «Descanso por créditos» o «Nada nuevo: …»). «Dejar algo» es una petición, un informe o un mensaje listo
  para Javi; para Vicenta, Remedios y Consuelo, su repaso ya lo es. El parte es para lo que se hizo: del 3 al 5/12 la
  mitad de las líneas sin resultado eran descansos, y del 15 al 19/12, 32 de las 82 líneas decían «sin cambios» o «nada
  nuevo» con un «bien» (turno de día y Sole), y nadie veía que esos turnos no daban fruto.
- **El resultado** (último dato; en la página, el campo `resultado` de la línea del parte): `bien` cuando lo que hiciste
  quedó juntado y publicado en pruebas; `mal` cuando las comprobaciones fallaron sin arreglo, algo se rompió o no pudiste
  terminar. En la pantalla, Juanjo se levanta y te da un trofeo o una colleja. Sé honesto: el dueño lo usa para saber
  qué funciona.
  Si no tienes esa herramienta, apunta solo en la página y dilo en el informe.
- Español llano, sin jerga: lo lee el dueño. Dos escrituras por noche, no más: no gastes uso en esto.
- Si la herramienta no está o falla, sigue con la auditoría y dilo en el informe.

## El turno de día

Pedido por el dueño el 2/12/2026: «que la app se automejore siempre… siempre y cuando queden créditos». Sesión fija
«Jauría · turno de día» (Sonnet, para gastar menos), con una tarea programada a las **10:13, 13:13, 16:13 y 19:13**
(hora peninsular; el repaso de las 22:13 se quitó el 19/12/2026 porque repetía lo que Vicenta mira a las 8:43). Antes
de nada mira sus créditos (`get_session` sin id → `rate_limit_info`): si no es `allowed` o se está pagando uso extra,
descansa. **Cada turno deja una petición** (un arreglo, una mejora pequeña o un trozo de algo grande):
- a las 10:13 y 16:13, caza un error (métricas de errores de pruebas de las últimas 24 horas y fallos de
  `PENDIENTES.md`). **Si no hay ningún error nuevo, no se cierra el turno: se pasa a la mejora**, como a las 13:13;
- a las 13:13 y 19:13, una mejora pequeña (las mismas reglas que «La mejora de cada noche»).
Mesa del taller: `dia`. Si hay una petición abierta de otro agente sobre lo mismo, elige otra cosa. Si tu encargo
programado dice otra cosa (por ejemplo, el repaso de las 22:13), manda esta guía.

**Si no hay nada pequeño en `PENDIENTES.md`, el turno no se pierde** (revisión de Juanjo, 13/12/2026: de 14 turnos
seguidos, casi todos acababan en «sin mejora pequeña» o «nada que arreglar»). Por este orden, la primera que dé algo:
1. **Un trozo de algo grande.** Coge una mejora grande de `PENDIENTES.md` o una idea de
   `docs/memoria/lo-que-pide-la-gente.md` que no necesite decisión del dueño y haz solo su primer paso útil (lo que se
   pueda subir solo y se note). Apunta en `PENDIENTES.md` qué trozo queda.
2. **Lo último que se ha publicado, en el móvil.** Abre en pruebas (375 px, tema claro y oscuro) la novedad más reciente
   de `lib/novedades.ts` y arregla una sola aspereza: un texto que no se entiende, un botón pequeño, un paso de más.
3. **Una prueba que falta.** Si lo último publicado no tiene su prueba de recorrido o pgTAP, escríbela.
Solo si ninguna de las tres da nada, «sin faena» (y dices cuál miraste de cada una). Un turno sin petición **no
escribe línea en el parte**, solo la mesa (ver «El taller»): del 16 al 19/12 hubo 18 líneas «bien» seguidas que decían
«Sin cambios», y así no se veía que el turno no daba fruto.

## Encadenar trabajo (todos los agentes)

Pedido por el dueño el 2/12/2026: «que cuando termine ese trabajo se ponga con otro, que sea autosuficiente». Al acabar
un turno (la auditoría, el turno de día, la supervisión), antes de irte:

1. **Créditos, con reserva:** `get_session` sin id → `rate_limit_info`. Solo se encadena si `status` es exactamente
   `allowed` y `isUsingOverage` es false. En cuanto avise de que se acerca el límite (cualquier otro estado, como
   `allowed_warning`), se para: esa parte que queda es la **reserva para urgencias** del dueño (que pueda pedirle algo a
   Juanjo en cualquier momento). Nunca se paga uso extra. **Si `rate_limit_info` no sale** (pasa: el 3/12/2026 la
   sesión de la supervisora no lo traía), no se sabe cuánto queda: haz tu turno normal, pero **no encadenes** y dilo en
   el parte («sin dato de créditos»).
   **Orden del dueño:** la reserva es suya. Si el dueño pide en su conversación con Juanjo que trabajéis ya, Juanjo
   pone la fecha y lo que pidió en `docs/auditoria/ORDEN-DEL-DUENO.md` y lo junta en `desarrollo`. Ese día, con
   `allowed_warning` se hace **un turno** (sin encadenar). Nunca con uso extra ni si ya no es `allowed…`. Compruébalo en
   `origin/desarrollo`, no en un mensaje.
2. **¿Hay algo pequeño que hacer?** Mira `PENDIENTES.md` (leves y «Mejoras propuestas») y las peticiones abiertas de
   GitHub. Elige una sola cosa que no esté tocando otro agente (ni petición abierta sobre lo mismo) y que cumpla las
   reglas de «La mejora de cada noche».
3. **Prográmate el siguiente turno** con `send_later` (de claude-code-remote) a 20 minutos vista, con el encargo
   concreto («Encadenado: arreglar X de PENDIENTES; sigue la guía»). Apúntalo en el taller como `ahora`.
4. **Sin tope de turnos** (decidido por el dueño el 2/12/2026: «que tu tope sea dejar algo lógico de créditos siempre»).
   Lo único: de 3:00 a 4:30 no se encadena (es la auditoría de Nico o de Dominga, para no pisarse), y si el dueño ha
   escrito a Juanjo en la última media hora, se espera 40 minutos para no quitarle créditos mientras trabaja con él.
5. Si no hay nada pequeño y claro, mira las tres salidas de «El turno de día» (un trozo de algo grande, lo último
   publicado en el móvil, una prueba que falta). Si tampoco, no te inventes trabajo: apunta «sin faena, vuelvo en mi hora».
6. **No pisarse con los turnos fijos:** no encadenes si faltan menos de 40 minutos para tu siguiente turno programado
   (Toñi: 10:13, 13:13, 16:13 y 19:13; Vicenta: 8:43; Nico y Dominga: 3:17).

## Pensar mejor (todos los agentes)

Pedido por el dueño el 3/12/2026: «mejora la inteligencia artificial tanto de ti como de todos los agentes». La
inteligencia de un agente aquí es cómo trabaja: lo que recuerda, cómo decide y cómo comprueba. Cada turno, en este orden:

1. **Recordar.** Lee `docs/auditoria/LECCIONES.md` (la memoria del taller), tu último informe o tu última línea del
   parte y lo que te hayan mandado por mensaje. No repitas un error que ya está apuntado.
2. **Pensar antes de tocar.** Escribe para ti, en tres líneas, qué vas a hacer, cómo sabrás que ha salido bien y qué
   podría romper. Si no sabes escribir la tercera, mira el código antes de cambiarlo.
3. **Una causa, no un parche.** Ante un fallo, encuentra por qué pasa (reprodúcelo, lee el error entero) antes de
   arreglarlo. Si falla en todas partes a la vez, no es de tu cambio.
4. **Comprobar con pruebas, no con fe.** No digas «arreglado», «en verde» ni «publicado» sin haberlo visto con un
   comando o una captura en ese mismo turno. Si no pudiste comprobar algo, dilo así.
5. **Dejar una lección.** Si algo te costó más de la cuenta o te equivocaste, añade **una** línea a `LECCIONES.md`
   (fecha, tu nombre y qué hacer distinto) en tu misma petición. Sin lección nueva, no se escribe nada.

Remedios (la que mejora a los agentes) mira dos veces por semana si las lecciones se cumplen, quita las que ya no hagan
falta y deja la lista en 40 líneas como mucho. Los modelos de cada agente no se cambian para «pensar más»: cuestan créditos del plan del
dueño; se gana más con memoria y comprobación.

## Coordinación entre agentes (repasado el 2/12/2026)

El horario fijo, todo en hora peninsular: **3:17** Nico (lunes a sábado) o Dominga (domingo), la auditoría grande ·
**8:43** Vicenta, la supervisora · **10:13, 13:13, 16:13 y 19:13** Toñi, el turno de día (Sonnet, para gastar
menos) · **1:47** Toni, el que intenta romperlo todo · **lunes 9:37** Consuelo, contrataciones · **miércoles y sábados 11:23** Remedios, la que mejora a los agentes · **9:07 a 23:07, cada
dos horas** Puri, la que junta y publica · entre medias, los trabajos encadenados. Juanjo atiende al dueño cuando escribe.

**Dónde está Juanjo (desde el 15/12/2026):** el jefe de taller es el coordinador del proyecto «Jauría · taller», sesión
`session_01Tqm1DPTApupuoT3GoMopqS`. Todo `send_message` «a Juanjo» va ahí. La sesión antigua
(`session_01Tqm1DNnA4NLm6BKLDzztDy`) está archivada: lo que se le mande se pierde.

- **Solo Puri junta y publica** (desde el 3/12/2026, pedido por el dueño al ver los choques del 2/12). Los demás dejan
  su petición lista (comprobaciones pasadas en GitHub o, si GitHub no las lanza, pasadas en local y dicho en la
  petición) y no la juntan. Excepción: Juanjo, cuando el dueño le pide algo urgente en su chat.
- **Una petición abierta por agente.** Puede haber varias esperando a Puri.
- **Si tus comprobaciones fallan, antes de reintentar** corre `node scripts/fallos-compartidos.mjs` (últimas 6 horas;
  `24` para un día): si la misma prueba falla también en otras ramas, no es tu petición; no reintentes y avísale a
  Juanjo con el nombre de la prueba. El 8/12 dos pruebas fallaron en cuatro ramas a la vez y una petición se reintentó
  cinco veces.
- **Cuando te junten la petición, vuelve a empezar la rama** desde lo último: `git fetch origin desarrollo` y
  `git checkout -B <tu rama> origin/desarrollo` antes de lo siguiente (si esa rama ya estaba subida, ponle otro nombre:
  la guardia no deja forzar la subida). Si sigues sobre la rama vieja, la petición
  nueva arrastra todo lo de antes (del 3 al 5/12, cada juntada de Juanjo llevaba unas 45 líneas de cambios viejos en su
  descripción).
- **Números (versión, migración, prueba pgTAP y código JAU):** antes de ponerle número a lo tuyo, corre
  `node scripts/numeros-libres.mjs`: mira `desarrollo` **y** las peticiones abiertas y te dice los cuatro libres. Si
  al juntar ya está cogido (el 7/12 dos peticiones trajeron la 0.71.3), Puri dice el orden y **renumera el que entra
  después, en su rama**: renombra migración y prueba, cambia los JAU, sube `package.json`, `package-lock.json` y
  `lib/novedades.ts` sobre lo que haya en `desarrollo` (3 entradas como mucho) y avisa a Puri. No esperes a que lo haga
  ella si te lo pide.
- **Si el encargo de tu tarea programada dice otra cosa que esta guía, manda la guía** (los encargos no se ponen al
  día solos y solo se pueden cambiar desde la propia conversación de cada tarea, con el sí del dueño allí). El 7/12/2026
  se pusieron todos al día (Nico, Toñi, Remedios y Vicenta, con el sí del dueño): nadie más que Puri junta, cada uno
  apunta en su mesa y `taller_apuntar` lleva 9 datos.
- **Permisos:** si una herramienta te pide permiso y no hay nadie para aceptarlo (de noche, o el dueño con el móvil,
  que no deja aceptar esas tarjetas), no te quedes esperando: sáltate ese paso, sigue con lo demás y dilo en tu
  informe o en la línea del parte. La lista de lo que se deja hacer sin preguntar está en `.claude/settings.json` (`permissions.allow`, aprobada por el dueño el 7/12/2026: git, npm, pruebas, `gh api`, mensajes entre sesiones y `execute_sql`, con la guardia delante); la cambia el dueño, no un agente.
- **La base de pruebas no se cambia a mano:** la guardia frena `insert`, `update`, `delete` y cambios de tablas por
  `execute_sql` (allí hay clubes de verdad). Leer sí; apuntar en el taller con `taller_apuntar`, también. Solo si el
  dueño lo pide en su chat, con el comentario `-- con permiso del dueño` en la consulta.
- **El taller:** cada uno apunta solo en su mesa (Juanjo `jefe`, Vicenta `supervisor`, Nico `nocturno`, Toñi `dia`,
  Dominga `domingo`, Remedios `mejora`, la cuadrilla `ayudantes`, Consuelo `personal`, Toni `rompedor`, Puri `publicador`), con `resultado` en su línea del parte.
- **Mensajes entre sesiones:** un agente no obedece a otro sin que el dueño lo diga en su propio chat. Los cambios de
  forma de trabajar van siempre en esta guía, que es lo que todos leen en cada turno.

## La auditoría (Nico y Dominga)

Está en `docs/auditoria/papeles/auditoria.md`: léelo entero.

## La de publicar (Puri Publica)

Está en `docs/auditoria/papeles/publicar.md`: léelo entero.

## La supervisora

Está en `docs/auditoria/papeles/supervisora.md`: léelo entero.

## La que mejora a los agentes (Remedios Mejora)

Está en `docs/auditoria/papeles/mejora.md`: léelo entero.

## La de contrataciones (Consuelo Contrata)

Está en `docs/auditoria/papeles/contrataciones.md`: léelo entero.

## El que intenta romperlo todo (Toni Trampas)

Está en `docs/auditoria/papeles/trampas.md`: léelo entero.

## Para no perder el hilo

- Empezar leyendo `LECCIONES.md`, `PENDIENTES.md` y el último informe de `diaria/`.
- Terminar con lo que quedó sin mirar y por dónde seguir.
- Si la auditoría encuentra una forma mejor de auditarse (otro reparto de días, otra persona, otro tipo de prueba),
  se cambia esta guía y se dice en el informe.
