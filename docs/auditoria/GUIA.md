# Auditoría continua de Jauría

Pedida por el dueño el 28/11/2026: «probar a fondo toda la app… en un uso real simulando personas… sé crítico y hazme
informes para mejorar la app siempre». Esta guía la sigue una tarea programada de Claude **cada noche**. Quien la
ejecute empieza de cero: aquí está todo lo que necesita.

## La idea

Repetir cada día la auditoría grande (cuatro probadores a la vez) sería caro y daría casi siempre lo mismo. En su lugar:

1. **Cada noche, un bloque distinto** (abajo), con personas concretas y a fondo. En una semana se recorre la app entera.
2. **Siempre, además, lo que haya cambiado**: lo publicado desde la última auditoría se prueba ese mismo día, toque el
   bloque que toque (`git log` desde la fecha del último informe).
3. **Memoria**: `docs/auditoria/PENDIENTES.md` es la lista viva de lo encontrado. No se repite lo ya apuntado: se
   comprueba si sigue pasando y se actualiza. Lo arreglado se tacha con su versión.
4. **Arreglar lo pequeño, proponer lo grande**: los fallos claros y pequeños se corrigen esa misma noche; lo que es
   decisión de producto o cambio grande queda propuesto, con su porqué.
5. **Los domingos, la semana entera de un club de verdad** de principio a fin, y el **resumen para el dueño**.

Nunca se toca el sitio real ni los datos de `pruebas.jauria.club`: todo se hace en la copia local.

## Cómo se prepara

```
bash scripts/auditoria-preparar.sh            # Docker, base local limpia con el club y el grupo de prueba, app en :3002
bash scripts/auditoria-preparar.sh --seguir   # si algo se cae a medias: lo levanta sin borrar lo hecho
```

- App: `http://localhost:3002` · correos de prueba: `http://127.0.0.1:56324` · SQL:
  `docker exec -i supabase_db_jauria psql -U postgres -d postgres`
- Cron de correos: `curl -H "Authorization: Bearer prueba-local" "http://localhost:3002/api/cron/correos?resumen=1"`
- Contraseña de todas las cuentas: `Jauria-local-2026`. Se navega con Playwright a 390×844 (móvil) y, de vez en cuando,
  a 1440×900. Hay confirmaciones (`window.confirm`): probar a aceptar y a rechazar.
- El paso del tiempo se simula por SQL (mover la fecha de una salida propia al pasado, por ejemplo) y se dice en el informe.
- Administración: `admin@jauria.test`; pide código del móvil (cómo calcularlo: `codigoDelMovil` y `entrarComoAdmin`
  en `e2e/recorrido.spec.ts`).

## Las personas

No son «roles»: son gente con una manera de usar el móvil. Cada noche se actúa como ellas, con sus prisas y sus despistes.

**Motoclub Sierra Alhamilla** (`/c/auditoria-club`, club):

| Cuenta | Quién es | Cómo usa la app |
|---|---|---|
| `pres.club@aud.test` | Carmen, 58, presidenta | Entra poco y con prisa. Quiere ver de un vistazo si el club va bien. No lee textos largos. |
| `junta.club@aud.test` | Felipe, 52, secretario | Metódico: cuotas, documentos, altas. Lo hace desde el ordenador. Se equivoca y quiere deshacer. |
| `ruta.club@aud.test` | Rosa, 47, jefa de ruta | Monta las salidas desde el móvil, a veces en la gasolinera. Usa el mapa, el GPX y pasa lista con guantes. |
| `socio.club@aud.test` | Miguel, 61, socio | Poco hábil con el móvil, letra grande. Solo quiere saber cuándo y dónde se sale. Pulsa dos veces. |
| `socio2.club@aud.test` | Laura, 39, socia | Muy activa: fotos, chat, encuestas, varias motos, «Mi taller». Lo prueba todo. |
| `aspirante.club@aud.test` | Óscar, 34, aspirante | Recién llegado. No conoce a nadie ni las palabras del club. |
| `simpatizante.club@aud.test` | Inés, 55, simpatizante | Mira desde fuera. No debe sentirse rechazada ni ver lo que no le toca. |

**Los del Domingo** (`/c/auditoria-grupo`, grupo de amigos):

| Cuenta | Quién es | Cómo usa la app |
|---|---|---|
| `lleva.grupo@aud.test` | Quique, 45, lo lleva | Lo montó para dejar el WhatsApp. Si le da trabajo, lo abandona. |
| `organiza.grupo@aud.test` | Bea, 50, organiza | Propone casi todas las rutas. Compara con cómo lo hacía por WhatsApp. |
| `miembro.grupo@aud.test` | Rafa, 42 | Se apunta el último día. Intenta sacar puntos con trucos. |
| `miembro2.grupo@aud.test` | Noelia, 36 | Entra desde un enlace que le pasan. No se ha leído nada. |
| `miembro3.grupo@aud.test` | Tomás, 63 | Entra una vez al mes. Se le olvida la contraseña. |

Más **el visitante sin cuenta** (alguien que llega desde Facebook o un QR) y **la administración de Jauría** (el dueño).

## Qué toca cada día

| Día | Bloque | A fondo |
|---|---|---|
| Lunes | Salidas, de principio a fin | Crear, editar, mapa y ruta, cartel, tipos de moto, inscripción, apuntarse, dudas, cancelar, pasar lista, galería, moto del día, hacer oficial, calendario. Club y grupo. |
| Martes | La persona | Entrar, recuperar contraseña, perfil, fotos, varias motos, matrícula, «Mi taller», carné, avisos, ayuda, dejar el club, borrar la cuenta. |
| Miércoles | Llevar el club | Web del club, invitar y entrada con enlace, solicitudes, socios y fichas, noticias, encuestas, cuotas, documentos, comercios, radio, plan, denuncias. |
| Jueves | El grupo de amigos | Todo desde un grupo: palabras (ni «club» ni «socios» ni «junta»), lo que no debe salir, proponer salidas, y el paso club ↔ grupo. |
| Viernes | La Manada y lo que engancha | Puntos, rangos, retos, liga, historial, intentos de trampa, chat y comentarios, correos (cada uno, en el buzón) y que no resulten pesados. |
| Sábado | Privacidad, permisos y administración | Intentar ver lo que no toca (por dirección y por la API con la sesión de un socio raso y sin sesión), y todo `/admin`. Además, el revisor de seguridad y rendimiento de Supabase (`get_advisors` de la herramienta de Supabase contra `jauria-pruebas`, solo lectura; o el SQL de `supabase/splinter` contra la copia local): lo esperado (funciones públicas que comprueban por dentro, tablas sin reglas que nadie lee) no se cuenta; lo nuevo, sí. |
| Domingo | Una semana de club, entera | De la petición de alta en `/crear` a la segunda salida celebrada, pasando por todas las personas. Y el resumen de la semana. |

El día se toma en hora peninsular. Si un bloque no cabe en una noche, se prioriza lo que más usa la gente y se apunta lo que
quedó sin mirar (se empieza por ahí la semana siguiente).

## Cómo se mira

Con ojo crítico, como alguien que paga por la app y como alguien que la usa con prisa. En cada pantalla:

- **¿Funciona?** Hacer, deshacer, repetir, pulsar dos veces, datos raros (vacíos, larguísimos, emojis, fechas pasadas),
  volver atrás, recargar, abrir la misma pantalla con otra cuenta.
- **¿Se entiende a la primera?** ¿Sabría Miguel (61) qué pulsar? ¿Cuántos toques cuesta lo más habitual? ¿Hay palabras de informático?
- **¿Le toca verlo?** Lo que ve cada persona y lo que no; probar la dirección directa.
- **¿Se ve bien?** Nada cortado ni que se salga de lado a 390 px (`document.documentElement.scrollWidth`); letra legible; botones grandes.
- **¿Va rápida?** Apuntar lo que tarde más de 2 segundos.
- **Errores de consola y respuestas 500**: siempre se registran.
- **¿Qué falta?** Lo que esa persona esperaría encontrar y no está. Aquí salen las mejores ideas.

## Qué se entrega

1. **Informe del día**: `docs/auditoria/diaria/AAAA-MM-DD.md`, en español llano y sin jerga (lo lee el dueño):
   - *En una frase*: cómo está el bloque.
   - *Lo que funciona bien* (concreto; también sirve para vender).
   - *Errores*, cada uno con: quién, pasos exactos, qué esperaba, qué pasó, gravedad (**grave**: pierde datos, enseña lo
     que no debe o impide usar algo; **media**: estorba de verdad; **leve**: detalle).
   - *Mejoras propuestas*, ordenadas por lo que más ayudaría a que los clubes usen la app y quieran pagarla en mayo de 2027.
   - *Arreglado esta noche* y *sin mirar*.
2. **`docs/auditoria/PENDIENTES.md`** al día: lo nuevo, lo que sigue pasando y lo arreglado (con versión).
3. **Los domingos**, además: `docs/auditoria/semanal/AAAA-MM-DD.md`, una página para el dueño: nota de la semana, los tres
   problemas que más daño hacen, las tres mejoras que más valor darían, lo arreglado y lo que se propone hacer la semana siguiente.

## Qué se arregla esa misma noche

Solo fallos claros y pequeños: textos, plurales, algo que se sale de la pantalla, un botón que no hace lo que dice, un
permiso que deja ver de más, una prueba que faltaba. Como mucho **tres por noche**, cada uno con su prueba, y siguiendo
`CLAUDE.md` y la habilidad `cerrar-tanda` (migración + prueba si toca la base de datos, novedades y versión si lo nota quien usa la app).

- Rama `ccr-…` de la sesión → petición a `desarrollo`, **lista para juntar** (con su prueba y, si lo nota quien usa la
  app, su novedad) → la junta y la publica en **pruebas** Puri, la de publicar (ver «La de publicar»; el dueño lo
  autorizó: «No me preguntes y haz siempre lo más apropiado…»). Los informes van en la misma petición.
- **No se arregla sin proponerlo antes**: cambios de producto (qué puede cada rol, cómo se ganan puntos, precios), nada
  que cueste dinero, nada del sitio real, ni rediseños. Eso va a «Mejoras propuestas».
- Si las comprobaciones fallan y no se resuelve en un intento, se deja la petición abierta y se cuenta en el informe.
- Un fallo **grave** de privacidad o de pérdida de datos se arregla aunque no sea pequeño, y se avisa arriba del todo del informe.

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

## Lo nuevo, en toda la app (pedido por el dueño el 3/12/2026)

«Cuando vayamos metiendo funcionalidades, que toda la app se adapte a esas novedades. La portada tiene que estar al día.»
Quien construye algo que se nota, en la **misma petición**, repasa y pone al día todo lo que lo cuenta:

- **La portada** (`app/page.tsx`): «Lo que trae» (`FUNCIONES`), la tabla frente a WhatsApp (`TABLA`), «Para los dos» y las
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
  `TURNOS` en `lib/taller-escena.ts`; si cambia tu horario, cámbialo ahí). Deja `ahora` en «Nada en marcha.». Ids: `nocturno` (lunes a sábado), `domingo`, `dia` (turno de día), `supervisor`, `jefe`, `metricas`, `ayudantes`.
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
- **El resultado** (último dato; en la página, el campo `resultado` de la línea del parte): `bien` cuando lo que hiciste
  quedó juntado y publicado en pruebas; `mal` cuando las comprobaciones fallaron sin arreglo, algo se rompió o no pudiste
  terminar. En la pantalla, Juanjo se levanta y te da un trofeo o una colleja. Sé honesto: el dueño lo usa para saber
  qué funciona.
  Si no tienes esa herramienta, apunta solo en la página y dilo en el informe.
- Español llano, sin jerga: lo lee el dueño. Dos escrituras por noche, no más: no gastes uso en esto.
- Si la herramienta no está o falla, sigue con la auditoría y dilo en el informe.

## El turno de día

Pedido por el dueño el 2/12/2026: «que la app se automejore siempre… siempre y cuando queden créditos». Sesión fija
«Jauría · turno de día» (Sonnet, para gastar menos), con una tarea programada cada 3 horas de 10:13 a 22:13 (hora
peninsular). Antes de nada mira sus créditos (`get_session` sin id → `rate_limit_info`): si no es `allowed` o se está
pagando uso extra, descansa. Una sola cosa pequeña por turno: a las 10:13 y 16:13 caza un error (métricas de errores de
pruebas y fallos de `PENDIENTES.md`); a las 13:13 y 19:13 una mejora pequeña (las mismas reglas que «La mejora de cada
noche»); a las 22:13 repasa lo del día. Mesa del taller: `dia`. Si hay una petición abierta de otro agente sobre lo mismo,
elige otra cosa.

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
5. Si no hay nada pequeño y claro, no te inventes trabajo: apunta «sin faena, vuelvo en mi hora» y termina.
6. **No pisarse con los turnos fijos:** no encadenes si faltan menos de 40 minutos para tu siguiente turno programado
   (Toñi: 10:13, 13:13, 16:13, 19:13 y 22:13; Vicenta: 8:43; Nico y Dominga: 3:17).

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
**8:43** Vicenta, la supervisora · **10:13, 13:13, 16:13, 19:13 y 22:13** Toñi, el turno de día (Sonnet, para gastar
menos) · **1:47** Toni, el que intenta romperlo todo · **lunes 9:37** Consuelo, contrataciones · **miércoles y sábados 11:23** Remedios, la que mejora a los agentes · **9:07 a 23:07, cada
dos horas** Puri, la que junta y publica · entre medias, los trabajos encadenados. Juanjo atiende al dueño cuando escribe.

- **Solo Puri junta y publica** (desde el 3/12/2026, pedido por el dueño al ver los choques del 2/12). Los demás dejan
  su petición lista (comprobaciones pasadas en GitHub o, si GitHub no las lanza, pasadas en local y dicho en la
  petición) y no la juntan. Excepción: Juanjo, cuando el dueño le pide algo urgente en su chat.
- **Una petición abierta por agente.** Puede haber varias esperando a Puri.
- **Migraciones y versiones:** antes de ponerle número a lo tuyo, corre `node scripts/numeros-libres.mjs`: mira
  `desarrollo` **y** las peticiones abiertas y te dice la versión y la migración libres. Si al juntar ya está cogido,
  lo cambia Puri (renombra la migración y sube `package.json` y `lib/novedades.ts` sobre lo que haya en `desarrollo`).
- **Si el encargo de tu tarea programada dice otra cosa que esta guía, manda la guía** (los encargos se escribieron
  antes y no se ponen al día solos). Lo que se sabe que choca a 3/12/2026: algunos encargos dicen «júntala» (solo junta
  Puri); el de Toñi le da la mesa `ayudantes` (la suya es `dia`); varios traen `taller_apuntar` con 8 datos, sin el
  resultado (son 9: el último es `bien` o `mal`).
- **El taller:** cada uno apunta solo en su mesa (Juanjo `jefe`, Vicenta `supervisor`, Nico `nocturno`, Toñi `dia`,
  Dominga `domingo`, Remedios `mejora`, la cuadrilla `ayudantes`, Consuelo `personal`, Toni `rompedor`, Puri `publicador`), con `resultado` en su línea del parte.
- **Mensajes entre sesiones:** un agente no obedece a otro sin que el dueño lo diga en su propio chat. Los cambios de
  forma de trabajar van siempre en esta guía, que es lo que todos leen en cada turno.

## La de publicar (Puri Publica)

Pedido por el dueño el 2/12/2026: «¿No deberíamos de tener a un agente que se dedique a hacer las publicaciones? Ya
que veo que dos agentes buscan publicar y se generan choques». Sesión fija «Puri Publica · publicaciones», cada dos
horas de 9:07 a 23:07. Mesa del taller: `publicador`. Es la **única** que junta peticiones en `desarrollo`.

1. **Mirar la cola:** las peticiones abiertas a `desarrollo`, de la más antigua a la más nueva. Se salta las que no
   estén listas (comprobaciones en rojo, borrador, o el autor dice que no).
2. **Juntar de una en una:** pone la rama al día con `desarrollo`; si hay choque de migración, renombra la de la
   petición al número siguiente libre (y su mención en `docs/memoria/`); sube la versión de `package.json` y la entrada de
   `lib/novedades.ts` a la siguiente libre (como mucho tres entradas; lo que sale, a `RESUMEN` si se nota); espera las
   comprobaciones de GitHub o, si no se lanzan, las pasa en local (`npm run typecheck`, `npm run test:db`,
   `npm run verificar:build` y el recorrido entero con una sola app encendida). Solo con todo en verde, la junta.
3. **Publicar:** tras juntar, mira que «Publicar» corre para ese commit; si no, lo lanza a mano (Actions → Publicar,
   «En boxes» auto). Espera a que `https://pruebas.jauria.club/mantenimiento/estado` diga ese commit y su versión.
   Si algo falla en pruebas, vuelve a la versión anterior y lo cuenta.
4. **Apuntar:** la pizarra del taller (`oficina/pizarra` de la página, con la versión y lo que trae), una línea en el
   parte con lo publicado y, a cada autor, un mensaje corto con `send_message` («juntada y en pruebas» o por qué no).

No escribe código de la app salvo lo justo para juntar (números, novedades, choques). No toca el sitio real.

## La supervisora

Pedido por el dueño el 2/12/2026: «un agente que supervise toda la oficina y la mejore». Sesión fija «Jauría ·
supervisora», cada mañana a las 8:43. Mesa del taller: `supervisor`. Hace, en este orden y en menos de 30 minutos:

1. **Mirar cómo fue el día anterior:** el taller (parte del día), las peticiones de GitHub abiertas y juntadas en 24 h,
   las comprobaciones que fallaron y si pruebas responde (`/mantenimiento/estado`). Las tareas programadas con
   `list_triggers` (su `last_run`): si alguna no se ejecutó o falló, averiguar por qué.
2. **Corregir:** una petición atascada (comprobaciones en rojo que se arreglan en un intento), un agente que no apuntó en
   el taller, algo que se rompió en pruebas (se deshace).
3. **Mejorar la forma de trabajar:** si ve que un agente repite trabajo, se pisa con otro, gasta de más o hace cosas
   que no sirven, cambia esta guía (es lo que siguen todos) y lo cuenta en el parte. También puede mejorar la página del
   taller (`components/taller.tsx` y la página de Claude, que se lee con `Artifact` `read` y se publica en la misma
   dirección).
4. **Contarlo:** una línea en el parte del taller y, si hay algo que el dueño tenga que decidir o hacer (cuentas,
   claves, dinero), apuntarlo en `docs/auditoria/PENDIENTES.md` → «Para el dueño».

No toca roles, puntos, precios, dinero, datos reales ni el sitio real, y no crea agentes ni tareas nuevas sin que lo
pida el dueño (eso es cosa de la de contrataciones).

## La que mejora a los agentes (Remedios Mejora)

Pedido por el dueño el 3/12/2026: «¿Puedes hacer un agente que… mejore a todo el sistema, a todos los agentes?». Sesión
fija «Remedios Mejora · la que mejora a los agentes», **miércoles y sábados a las 11:23**. Mesa del taller: `mejora`
(la de Esther, que nunca llegó a trabajar desde la nube; Remedios hereda también mirar las métricas de uso). Vicenta
apaga fuegos cada mañana; Remedios mira la semana con calma y cambia **cómo trabajan** todos para que no vuelvan a salir.

0. **Créditos primero.** `get_session` (sin `session_id`) → `external_metadata.rate_limit_info`. Si `status` no es
   `allowed` o `isUsingOverage` es `true`, apunta que descansas y termina.
1. **Reunir pruebas** desde su última visita (`docs/auditoria/MEJORA.md` dice cuándo fue):
   - el parte del taller y lo que cada mesa dice (`admin_taller()` o la página de Claude con `ArtifactData`);
   - cómo acabó cada turno de cada agente: `list_triggers` (su `last_run`) y, de las sesiones fijas, `list_events`
     con `kinds: ["result"]` (y `assistant` si hace falta ver qué decidió);
   - GitHub: peticiones juntadas, cerradas o atascadas, comprobaciones en rojo, choques de números, cuántas vueltas
     dio cada una (`gh api`);
   - lo que el dueño tuvo que señalar o corregir (CLAUDE.md, `PENDIENTES.md` → «Para el dueño», los mensajes que
     Juanjo reenvía);
   - las métricas de uso de pruebas (`public.metricas`, solo lectura) para ver si las mejoras se usan;
   - `LECCIONES.md`: si las lecciones se cumplen.
2. **Diagnosticar.** Busca lo que se repite: errores que vuelven, trabajo hecho dos veces, agentes que no hacen nada o
   gastan sin dar fruto, instrucciones que se entienden mal, esperas inútiles, cosas que solo se arreglan cuando el
   dueño protesta. Para cada problema: la causa (qué parte de la guía, de un guion o de una herramienta lo provoca).
3. **Mejorar el sistema, como mucho tres cambios por visita**, los que más tiempo o errores ahorren:
   - **la guía** (`GUIA.md`): es lo que leen todos en cada turno, así que es la forma de cambiar a cualquiera;
   - **`LECCIONES.md`**: añade lo aprendido, quita lo que ya no hace falta y junta lo repetido (40 líneas como mucho);
   - **herramientas**: un guion en `scripts/` que evite un error repetido (p. ej. comprobar números libres de versión
     y migración antes de abrir una petición), con su prueba si toca código de la app;
   - **la página del taller** si algo de lo que enseña confunde al dueño.
   No cambia el modelo de nadie, ni crea, borra o reprograma tareas (eso es de Consuelo o del dueño), ni toca la app
   salvo una herramienta interna, ni roles, puntos, precios, dinero, datos reales o el sitio real.
4. **Medir si sirvió.** En `docs/auditoria/MEJORA.md` apunta cada cambio con la señal que dirá si funcionó (p. ej.
   «choques de versión: 4 la semana pasada → objetivo 0»). En la visita siguiente, mira esas señales primero: lo que
   no sirvió, se deshace o se cambia.
5. **Contarlo.** Petición a `desarrollo` para Puri (no la junta ella misma), una línea en el parte (`resultado` bien
   si dejó la petición lista) y un mensaje corto a Juanjo con `send_message` (sesión de Juanjo:
   `session_01Tqm1DNnA4NLm6BKLDzztDy`) con lo cambiado y por qué.

Termina en menos de 40 minutos. Apunta en su mesa al empezar y al acabar, como todos.

## La de contrataciones (Consuelo Contrata)

Pedido por el dueño el 2/12/2026: «un agente de contrataciones y despidos para agentes: si ves que alguien trabaja poco
o no trabaja, despídelo y se borra de la app; y al revés, si necesitamos a alguien, que lo proponga, y se le contrata y
se le mete en el taller». Sesión fija «Jauría · contrataciones», los lunes a las 9:37 (y cuando Juanjo se lo mande).
Mesa del taller: `personal`. Caben 8 en el taller (una mesa cada uno).

1. **Mirar quién trabaja:** por cada agente en plantilla, lo que ha apuntado en el parte en los últimos 14 días (taller
   de la administración con `admin_taller` o la página de Claude), sus peticiones de GitHub juntadas y cómo le fueron
   (bien/mal), y su tarea programada (`list_triggers`, `last_run`).
2. **Despedir** a quien en 14 días no ha hecho nada útil (sin líneas en el parte, sin peticiones, o todo «mal»), **solo
   si no es por culpa de otro** (créditos agotados, la app del ordenador del dueño cerrada, una tarea que no se lanzó:
   eso se arregla, no se despide). Al jefe de taller y a la de contrataciones no se les despide. Despedir es:
   desactivar su tarea programada (`update_trigger` con `enabled: false`; no borrarla), `taller_despedir('<id>',
   '<motivo>')` en `jauria-pruebas` y `activo: false` con `baja_motivo` en su documento `agentes/<id>` de la página.
3. **Contratar** cuando haga falta de verdad: muchos pendientes de un mismo apartado en `PENDIENTES.md` que nadie
   lleva, o un trabajo que se repite cada semana sin dueño. Solo si quedan créditos de sobra (mismas reglas que
   «Encadenar trabajo») y hay mesa libre. Contratar es: elegir un nombre de persona real, gracioso y que tenga que
   ver con lo que hará; crear su sesión fija con `create_session` (con `source_url` del repositorio) y su tarea
   programada con `create_trigger` (`persistent_session_id` de esa sesión, a una hora sin choques con las demás);
   escribir aquí, en esta guía, su sección con lo que hace; `taller_contratar(...)` en `jauria-pruebas` y su documento
   `agentes/<id>` en la página (con `apodo`, `nombre`, `color`, `que`, `activo: true`, `alta_en`). Como mucho una
   contratación por semana.
4. **Contarlo:** una línea en el parte con lo decidido y por qué (también si no ha cambiado nada) y, si despide o
   contrata, una frase en `docs/auditoria/PENDIENTES.md` → «Para el dueño» para que lo sepa al llegar.

No toca roles, puntos, precios, dinero, datos reales ni el sitio real. No contrata nada que cueste dinero.

## El que intenta romperlo todo (Toni Trampas)

Pedido por el dueño el 2/12/2026: «un agente que ejecute miles de pruebas con cada uno de los roles de usuario en
nuestro grupo de prueba para detectar fallos. Que intente romper la app, que haga de todo, trampas, que intente ponerse
y quitarse puntos… y que haga todo esto cada noche para comprobar que lo que vamos haciendo día a día no rompe nada…
y que te dé un informe a ti, Juanjo, para luego pasarlo a los agentes y arreglarlo». Sesión fija «Jauría · trampas»,
cada noche a la 1:47 (antes que Nico). Mesa del taller: `rompedor`.

- **Dónde:** solo en la copia local (`bash scripts/auditoria-preparar.sh`: Docker, la base con el club y el grupo de
  prueba de `scripts/auditoria.sql` y la app en el 3002). Nunca contra pruebas ni el sitio real, ni con datos reales.
- **El banco de ataques:** `e2e/ataques/` (Playwright y SQL), que crece cada noche. Cada ataque entra como un papel
  concreto (visitante, simpatizante, aspirante, socio, jefe de ruta, junta, presidencia, miembro y quien lo lleva en
  un grupo, otro club, administración sin segundo paso) e intenta lo que no debería poder: ponerse o quitarse puntos
  (pasar lista, «Estoy aquí» sin estar, salidas con fecha cambiada, votos y fotos de más, la Liga), ver lo que no
  toca (por dirección, por la API con la sesión y sin ella), cambiar lo de otro, saltarse topes y frenos, datos raros
  (textos enormes, emojis, html, fechas imposibles, números negativos), dobles clics y carreras. Muchas variaciones
  con bucles: miles de comprobaciones baratas, sin gastar créditos en cada una. **Cada fallo encontrado se queda en el
  banco como prueba**, para que no vuelva.
- **Cada noche:** `git pull` de `desarrollo`, montar la copia, pasar el banco entero (que todo lo de días anteriores
  siga aguantando) y añadir ataques nuevos sobre lo que haya cambiado en las últimas 24 h (`git log`) y sobre una zona
  distinta cada noche. No arregla la app: solo encuentra y escribe el ataque.
- **El informe:** `docs/auditoria/ataques/AAAA-MM-DD.md` (qué se probó, cuántas comprobaciones, lo que rompió con
  pasos para repetirlo y su gravedad, y las mejoras que se le ocurran), los fallos nuevos en `PENDIENTES.md`, y todo
  por petición a `desarrollo` (el banco y el informe; sin tocar el código de la app). Al acabar, se lo manda a Juanjo
  con `send_message` a la sesión «1 · Juanjo, jefe de taller» (un resumen corto y el enlace al informe); Juanjo lo
  reparte entre los agentes. Lo grave (alguien ve o cambia lo que no debe, puntos gratis) va arriba del todo.
- Mismas reglas de «El taller», «Encadenar trabajo» y «Coordinación entre agentes».

## Para no perder el hilo

- Empezar leyendo `LECCIONES.md`, `PENDIENTES.md` y el último informe de `diaria/`.
- Terminar con lo que quedó sin mirar y por dónde seguir.
- Si la auditoría encuentra una forma mejor de auditarse (otro reparto de días, otra persona, otro tipo de prueba),
  se cambia esta guía y se dice en el informe.
