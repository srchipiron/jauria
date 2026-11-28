# Auditoría por roles · Club · socios, aspirante, simpatizante y visitante

**Fecha:** 28/11/2026 · **Versión probada:** 0.49.0, en local (`http://localhost:3002`, base de datos local).
**Club:** «Motoclub Sierra Alhamilla» (`/c/auditoria-club`).
**Cuentas usadas:** `socio.club@` (Miguel Santos), `socio2.club@` (Laura Pineda), `aspirante.club@` (Óscar Vidal), `simpatizante.club@` (Inés Bravo) y un visitante sin cuenta. Para tener salidas oficiales entré un momento como `ruta.club@` (Rosa Medina) y creé cuatro salidas y una encuesta, todas con «[SOC]».
**Cómo:** con un navegador automático en tamaño móvil (390×844) y una pasada en ordenador (1440×900), aceptando y rechazando las preguntas de confirmación, mirando errores de pantalla y respuestas de fallo del servidor, y comprobando en la base de datos lo que quedaba guardado.

Solo cuento lo que he visto. Lo que no pude probar está al final.

---

## Resumen de errores

| # | Gravedad | Rol | Qué pasa |
|---|---|---|---|
| S1 | Media | Socio | Salida «solo Custom»: tengo una segunda moto Custom y la pantalla no me deja apuntarme (la base de datos sí me dejaría) |
| S2 | Media | Socio | En una ruta libre mía sale «Subir cartel», pero al guardar falla y no se guarda nada de lo demás |
| S3 | Media | Socio | Mi taller: si escribo que algo costó «1.200», se guarda 1,20 € |
| S4 | Media | Socio | Con inscripción: «Ya no voy» me quita de la lista pero sigo inscrito y ocupando plazas |
| M1 | Media | Simpatizante | En una salida con inscripción ve el título «Inscripción» vacío y no se puede inscribir de ninguna forma (un visitante sin cuenta sí puede) |
| S5 | Leve | Socio | En «Editar» una ruta libre sale la casilla «Salida abierta», que no hace nada |
| S6 | Leve | Socio | Se puede crear una salida para el año 9999; en las listas sale como «6 dic», sin año |
| S7 | Leve | Socio | Se acepta «12345678» como contraseña nueva |
| S8 | Leve | Socio | Teléfono «0034-600112233»: se guarda, pero los botones «Llamar» y «WhatsApp» de la ficha salen mal |
| S9 | Leve | Socio | Borrar un mensaje del chat no pregunta |
| S10 | Leve | Socio | Los enlaces escritos en los detalles de una salida y en el chat no se pueden tocar |
| S11 | Leve | Socio | Pegar las coordenadas y pulsar «Intro» guarda el formulario entero y te saca de «Editar» |
| S12 | Leve | Socio | El calendario pone «Vas» en una salida que ya pasó |
| S13 | Leve | Socio | Inicio: con 7 fechas del taller cerca dice «4 fechas cerca»; «venció hace 10193 días», «vence en 11835 meses» |
| S14 | Leve | Socio | La ayuda no encuentra «contraseña olvidada» |
| S15 | Leve | Socio | Con 0 puntos y nadie más con puntos, a todos les sale «Liga 2026 · Vas 1º» |
| S16 | Leve | Socio | En ordenador a 900 px de alto, «Ayuda» del menú lateral queda tapada (hay que desplazar el menú) |
| S17 | Leve | Socio | En la ayuda saltó una vez un error interno de pantalla (React 418) en el móvil; la pantalla se veía bien |
| A1 | Leve | Aspirante | Inicio: salida completa con botón «Ver y apuntarme» |
| A2 | Leve | Aspirante | Ficha de la presidenta: «Presidenta / Presidente» repetido |
| M2 | Leve | Simpatizante | Carné con «Rango: Cachorro» aunque no tiene La Manada; «Cuotas» en el menú; avisos «Salida nueva: ¿te apuntas?» |
| M3 | Leve | Simpatizante | La ayuda le ofrece «Ir al plan del club», que le devuelve al inicio |
| V1 | Leve | Visitante | `/clubes` se sale de la pantalla en el móvil si un club tiene un nombre muy largo |
| V2 | Leve | Visitante | Salida abierta completa: sigue el botón «Quiero ir» |
| V3 | Leve | Visitante | «Quiero unirme» admite dos solicitudes seguidas con el mismo email |
| V4 | Leve | Visitante | Inscripción: quedando 1 plaza y pidiendo 2, dice «No quedan plazas» |

No he encontrado ningún error grave. **Nada privado se abre desde fuera** y **la matrícula y «Mi taller» no los ve nadie que no deba** (detalle abajo).

---

## SOCIO

### 1. Lo que más gusta

- **Mi taller.** Se entiende a la primera: fechas arriba, cuaderno abajo. «Vencida» en rojo y «Pronto» en ámbar, «vence hoy», «vence en 12 días». El aviso rojo en el inicio con «Está en "Mi taller". Solo lo ves tú» tranquiliza. El total gastado y los últimos kilómetros salen solos. No deja apuntar un mantenimiento con fecha de mañana.
- **Privacidad del taller y de la matrícula, comprobada:** con la cuenta de otro socio y con la de la jefa de ruta, la dirección del taller de Miguel da «Por aquí no hay carretera». Pidiendo los datos por detrás (sin pasar por las pantallas) con socio, jefa de ruta, presidenta y simpatizante: taller y matrículas, vacío. La matrícula no sale en la ficha, ni en «Quién va», ni en el directorio para otro socio; la jefa de ruta sí la ve bajo el nombre en «Quién va» («Matrícula: 7777KKK»), como está pensado.
- **Mis motos.** Hasta 6, y al llegar al tope desaparece el formulario y lo explica («Ya tienes 6 motos, que es el tope. Quita alguna…»). «Quitarla» pregunta con el nombre de la moto. Al quitar la principal pasa a serlo la más antigua, y la moto del perfil cambia sola. La matrícula se limpia sola («1234 bcd» → 1234BCD, «AL-1234-AB» → AL1234AB) y rechaza lo raro (emojis, «ñ», una sola letra, código) con un mensaje claro.
- **La salida.** «Me apunto» / «Ya no voy» / «Me interesa» responden al momento y la lista «Les interesa» aparece y desaparece. «Si vas: +100 puntos». Cuando está completa lo dice claro: «Está completa. Si alguien se borra, podrás apuntarte».
- **Ruta libre.** El aviso de que no es oficial y cuándo da puntos está bien explicado, antes y después de crearla. El GPX se lee, calcula «35,7 km», y luego se descarga. Cancelar y «Volver a ponerla en pie» preguntan antes.
- **La Manada.** Tras la primera salida: «Te faltan 76 puntos para adelantar a Rosa Medina. "[SOC] Oficial abierta al desierto" da 100: con esa le pasas». Muy motivador. El historial cuadra al punto (100 + 75 + 20 = 195).
- **Galería y visor.** Las fotos se abren a pantalla completa y el «atrás» del móvil cierra el visor sin salir de la salida. Una foto falsa se rechaza con un mensaje claro.
- **Contraseña.** Cambiarla y recuperarla por correo funciona de principio a fin; el correo es bonito y claro; el enlace solo vale una vez; con un email que no existe responde lo mismo (no delata quién tiene cuenta).
- **Mensajes de error en general:** teléfono («Ese teléfono no parece correcto: escribe solo el número, como 600 123 456»), freno del chat («Vas muy rápido…»), fecha pasada («Revisa el día y el año»).
- Los textos con código (`<script>`, `<b>`) se enseñan como texto, sin efecto, en todas las pantallas probadas. Las palabras larguísimas no descolocan nada en el móvil.

### 2. Errores

**S1 · Media · Salida limitada por tipo: no vale mi segunda moto**
1. Como socio, con la moto principal sin tipo, en «Mis motos» pongo otra moto de tipo Custom.
2. Abro una salida «Solo Custom».
- Esperaba: poder apuntarme (las novedades dicen «vale cualquiera de las tuyas»).
- Pasa: «Esta salida es solo para motos Custom. Todavía no has dicho de qué tipo es la tuya» y no hay botón «Me apunto». Comprobado que la base de datos sí admite el apunte: es la pantalla la que solo mira la moto principal.

**S2 · Media · «Subir cartel» en mi ruta libre falla y se pierde todo lo demás**
1. Como socio, propongo una ruta libre y en «Editar salida» relleno datos prácticos, punto en el mapa, GPX y elijo una foto en «Subir cartel».
2. «Guardar cambios».
- Esperaba: que se guardara, o que no se me ofreciera el cartel.
- Pasa: «No se han podido subir las imágenes. Comprueba que tienes permiso y que queda sitio…» y **no se guarda nada** (ni el punto ni la ruta). Quitando el cartel, guarda bien. El socio no tiene forma de saber que el problema es el cartel.

**S3 · Media · Mi taller: «1.200» se guarda como 1,20 €**
1. «Mi taller» → una moto → apuntar «Ruedas nuevas», costó `1.200`.
- Esperaba: 1.200 € (así se escriben los miles en España), o un aviso.
- Pasa: «Apuntado» y sale «1,20 €». El total del año queda mal sin que nadie avise. Con `1.234,50` sí da error. (En kilómetros, `12.500` se entiende bien como 12.500.)

**S4 · Media · «Ya no voy» en una salida con inscripción deja la inscripción puesta**
1. Me inscribo en una salida con inscripción (con 3 acompañantes).
2. Pulso «Ya no voy» (sigue ahí, debajo).
- Esperaba: que me avisara de que estoy inscrito, o que quitara las dos cosas.
- Pasa: desaparezco de «Quién va», pero sigo «Estás inscrito…», ocupando 4 plazas, y debajo sale «Para ir, inscríbete». Dos mensajes que se contradicen. Para quitarlo de verdad hay que usar «Quitar mi inscripción» (que sí funciona, con su casilla).

**S5 · Leve · Casilla «Salida abierta» en una ruta libre**
En «Editar salida» de una ruta libre de un club sale «Salida abierta: la ve cualquiera…». La marco, guardo, y sigue siendo solo de socios, sin aviso. Al crearla no sale; al editarla sí.

**S6 · Leve · Salida en el año 9999**
«Proponer una ruta libre» con fecha 06/12/9999: se crea. En listas y en el detalle sale «Lun 6 dic», sin año, al final de la lista para siempre (no puedo borrarla, solo cancelarla). Un error al teclear el año (2062 por 2026) pasaría igual.

**S7 · Leve · Contraseña «12345678» aceptada** al cambiarla desde «Perfil».

**S8 · Leve · Teléfono con «0034»**
Guardo `0034-600112233`. En mi ficha, «Llamar» marca `+0034600112233` y «WhatsApp» abre `wa.me/0034600112233`: ninguno de los dos funciona. Con `+34 600 11 22 33` va bien.

**S9 · Leve · Borrar mensaje sin preguntar.** El icono de borrar un mensaje propio (chat y dudas de salida) borra al primer toque. Con el dedo es fácil darle sin querer (borré uno de más probando).

**S10 · Leve · Enlaces que no se pueden tocar.** Una dirección `https://…` en los detalles de la salida o en un mensaje del chat sale como texto. En las noticias sí son enlaces.

**S11 · Leve · «Intro» en las coordenadas.** En «Editar salida», pego «36.8381, -2.4597» y pulso Intro (en el móvil, «Ir»): se guarda todo el formulario y vuelvo a la salida, cuando solo quería mover la chincheta.

**S12 · Leve · Calendario: «Vas»** en la tarjeta de una salida del día anterior (en la salida pone bien «Fuiste a esta salida»).

**S13 · Leve · Avisos del taller en el inicio.** Con 7 fechas vencidas o cercanas, el inicio enseña 4 y el acceso dice «4 fechas cerca». Fechas muy lejanas: «venció hace 10193 días», «vence en 11835 meses» (mejor en años). Se admiten fechas de 1999 o de 2999 sin pestañear.

**S14 · Leve · Buscador de ayuda.** «contraseña olvidada» → 0 respuestas. «matricula», «ITV», «bloquear», «moto principal» sí encuentran lo suyo.

**S15 · Leve · «Vas 1º» con cero puntos.** Antes de que nadie puntuara, a todos (socio y aspirante) les salía «Liga 2026 · Vas 1º. Vas primero».

**S16 · Leve · Menú lateral en ordenador.** A 1440×900, «Ayuda» queda medio tapada por el recuadro del usuario; el menú se desplaza, pero no se nota que haya más.

**S17 · Leve · Error interno en «Ayuda».** En una pasada en móvil saltó un error de pantalla (React 418, diferencia entre lo que manda el servidor y lo que pinta el móvil). No se notó nada a la vista; no lo pude repetir.

Otros detalles vistos, sin llegar a error:
- Dos motos con la misma matrícula se aceptan.
- Al quitar una moto o un apunte no sale ningún «hecho» (simplemente desaparece).
- «Ya no voy» no pregunta; en una salida con plazas contadas se pierde el sitio de un toque.
- Los tipos para limitar una salida no incluyen «Otra»: quien tenga su moto como «Otra» nunca podrá ir a una salida limitada.
- Tras votar en una encuesta, el texto no dice cuál fue mi voto (puede que se vea por el color; no lo comprobé a ojo).
- Al entrar hubo un momento con respuestas 503 («En boxes»): lo encendió y apagó alguien desde la administración mientras probaba; no es un fallo.

### 3. Mejoras propuestas (de más a menos valor)

1. **Arreglar S1 a S4**: son las que un socio se encuentra en un uso normal.
2. **Mi taller: «Pasada, poner la del año que viene».** Hoy una ITV vencida se queda en rojo hasta que la quito y creo otra. Un botón «Hecha: renovar un año» (o dos, en la ITV) evitaría el paso doble.
3. **Mi taller: poder corregir un apunte** (ahora se borra y se escribe otro). Con el fallo del «1.200» se nota más.
4. **Lista de espera** en salidas completas: hoy solo dice «Si alguien se borra, podrás apuntarte», y además desaparece «Me interesa».
5. **No ofrecer lo que no se puede**: cartel y «Salida abierta» en rutas libres; «Ya no voy» cuando hay inscripción.
6. **Confirmar al borrar un mensaje**, o dar 5 segundos para «Deshacer».
7. **Enlaces que se puedan tocar** en detalles de salidas y en el chat.
8. **Límite razonable en fechas** (salidas a más de 2 años: preguntar «¿seguro?»; taller entre 1990 y +15 años).
9. **Que la ayuda encuentre palabras parecidas** (olvidada/olvidé/olvido).
10. Tras guardar una moto con matrícula, recordar en la misma pantalla quién la ve (ya lo dice al escribirla; está bien).

---

## ASPIRANTE

### 1. Lo que más gusta

- Ve casi lo mismo que un socio: salidas (también las libres), chat, directorio, fichas, La Manada con sus retos, encuestas, documentos, resumen del año, carné «de aspirante», Mi taller y Mis motos. No se siente «de segunda».
- En encuestas se le explica bien por qué no puede crearlas («las crean la junta y los jefes de ruta… pídeselo por el chat», con botón).
- Recuperar la contraseña por correo, probado con esta cuenta: perfecto.
- No puede entrar en el panel de la junta, en los listados a Excel ni en inscritos por dirección directa (le devuelve al inicio o «no existe»).

### 2. Errores

**A1 · Leve.** En el inicio, la próxima salida sale «2 apuntados · completa» con el botón «Ver y apuntarme». Al entrar, no puede.

**A2 · Leve.** En la ficha de la presidenta sale «Presidenta» y debajo «Presidente» (el cargo y el rol, repetidos).

**Común con el socio:** S1, S9, S10, S12, S14, S15.

Sin llegar a error: la única diferencia que encontré con el socio es que no tiene «Proponer una ruta libre», y **ningún texto se lo cuenta** (si escribe la dirección a mano, vuelve a «Salidas» sin explicación). En «Ayuda → Tú, en este club» pone lo que puede hacer, no lo que le falta para ser socio.

### 3. Mejoras propuestas

1. **Decirle qué gana al pasar a socio** (una línea en «Ayuda» y en su carné: «Como aspirante todavía no puedes proponer rutas…»).
2. En el inicio, cambiar el botón a «Ver la salida» cuando está completa.
3. En el carné de aspirante, quitar o explicar «Al día con el club» (no tiene cuotas).

---

## SIMPATIZANTE

### 1. Lo que más gusta

- Lo que no puede ver se lo dicen con una frase clara en vez de un error: «El chat del club es solo para los socios», «La lista de socios solo la ven los socios del club», «La Manada es para la gente del club», «La lista de quién va solo la ven los socios».
- En «Ayuda»: «Ves las noticias públicas y las salidas abiertas del club. Si quieres apuntarte a las salidas, habla con la junta». Claro.
- Solo ve las salidas abiertas y las noticias públicas; las de socios, por dirección directa, dan «no existe». Las fichas de socios, igual. Pidiendo los datos por detrás no ve las motos de nadie.
- Tiene Mi taller, Mis motos y carné: algo útil aunque no sea socio. «Avisar de un problema» funciona y enseña el aviso mandado.
- «Lo he leído» en la noticia pública funciona y quita el «Sin leer» del inicio.

### 2. Errores

**M1 · Media · Salida con inscripción: bloque vacío y sin forma de inscribirse**
1. Como simpatizante, abro una salida abierta con inscripción.
- Esperaba: poder inscribirme (es abierta: un visitante sin cuenta puede), o una explicación.
- Pasa: sale el título «INSCRIPCIÓN» sin nada debajo, y más abajo «Con tu papel en el club no puedes apuntarte desde la app. Habla con la junta». Si pruebo la dirección pública de la salida, me devuelve a la de dentro. Resultado: quien tiene cuenta de simpatizante es el único que no puede inscribirse; tendría que salir de su cuenta.

**M2 · Leve · Cosas que no le tocan**
- Carné: «Rango: Cachorro», cuando La Manada le dice que no es para él.
- Menú del ordenador y «Perfil»: «Cuotas» / «Mis cuotas» (las cuotas no cuentan simpatizantes).
- Avisos: «Salida nueva: ¿te apuntas?», y en correo «La tarde antes de cada salida a la que vas»: no puede apuntarse.
- En «Mis motos»: «la matrícula la ve quien organiza las salidas a las que te apuntas» (ídem).
- «Resumen del año» por dirección directa da «no existe» en vez de una frase como las demás.

**M3 · Leve.** En «Ayuda», la primera pregunta («¿Cuánto cuesta Jauría?») trae el botón «Ir al plan del club», que a él (y a un socio) le devuelve al inicio sin decir nada.

### 3. Mejoras propuestas

1. **Dejarle inscribirse en salidas abiertas con inscripción** (como persona «de fuera», con su nombre ya puesto). Es justo el tipo de persona que el club quiere atraer a una concentración.
2. **Botón «Quiero ser socio»** en su inicio que mande un mensaje a la junta. Hoy solo «habla con la junta», sin camino dentro de la app (no tiene chat).
3. Cambiar «Con tu papel en el club…» por «Como simpatizante…»: se entiende mejor.
4. Quitar de sus pantallas rango, cuotas y los textos de «salidas a las que vas».

---

## VISITANTE (sin cuenta)

### 1. Lo que más gusta

- **La web del club** se lee bien en el móvil: salidas abiertas, noticias, «Dónde estamos» con botones para llegar, contacto y «Quiero unirme» al final.
- **«Quiero ir»** en la salida pública lleva a «Quiero unirme» con el mensaje ya escrito («Me gustaría ir a la salida «…»»). Muy cómodo.
- **Inscripción desde fuera:** pide lo justo (nombre y teléfono o email), avisa de que «tus datos solo los ve la organización y se borran solos seis meses después», respeta las plazas contando acompañantes y no deja repetir email.
- **El carné por QR** enseña solo nombre, mote, club, desde cuándo y «al día». Un código cambiado en una letra: «Carné no válido».
- **Nada privado se abre:** 18 direcciones de dentro del club (inicio, socios, una ficha, chat, salidas, cuotas, documentos, carné, taller, motos, junta, ranking, resumen, encuestas, comercios, avisos, calendario) mandan a «Entrar» y, tras entrar, vuelven a donde se pidió. Listados a Excel y contactos: a «Entrar». Salida solo de socios, ruta libre y noticia de socios por su dirección pública: «no existe». `/admin`: fuera. Pidiendo los datos por detrás sin cuenta: perfiles, miembros, motos, matrículas, taller, chat, documentos, cuotas, encuestas y quién va, todo cerrado.
- Enlaces de invitación o de entrada inventados: «Esta invitación ya no sirve… pide otra», bien explicado.
- Seis intentos de entrar con contraseña mala: siempre «Email o contraseña incorrectos», sin dar pistas.
- Portada, novedades, privacidad, «Crea tu club», «Cómo instalarla», rutas abiertas con filtros: todo carga, sin desbordes en el móvil (salvo V1).

### 2. Errores

**V1 · Leve.** `/clubes` en el móvil se sale de la pantalla por la derecha (625 px en una pantalla de 390) cuando hay un club con un nombre muy largo y sin espacios cortos (había uno de prueba de otro probador con código en el nombre). El nombre se enseña como texto, sin efecto; solo descoloca.

**V2 · Leve.** Salida abierta «completa»: la página pública sigue enseñando «Quiero ir» sin avisar de que no hay sitio, y la web del club dice «Para apuntarte, escríbenos más abajo».

**V3 · Leve.** «Quiero unirme» dos veces seguidas con el mismo email: «¡Recibido!» las dos, y la junta recibe dos solicitudes iguales. También acepta el email de alguien que ya es socio (esto último es razonable para no delatar a nadie, pero la junta lo verá como solicitud nueva).

**V4 · Leve.** Inscripción quedando 1 plaza y pidiendo 2 (yo + 1): «No quedan plazas en la inscripción». Sí queda una; mejor «Solo queda 1 plaza».

Sin llegar a error: en la tarjeta de la web del club no se distingue qué salida lleva inscripción; en la inscripción no se comprueba teléfono repetido (email sí).

### 3. Mejoras propuestas

1. **Salida completa: cambiar «Quiero ir» por «Avísame si queda sitio»** (o al menos decirlo).
2. **Marca «Con inscripción · 20 €»** en las tarjetas de la web del club y de «Rutas abiertas».
3. **Una sola solicitud por email**: a la segunda, «Ya tenemos tu solicitud; la junta te escribirá».
4. Mensaje de plazas con el número que queda.
5. Cortar los nombres de club muy largos en `/clubes`.

---

## Lo que NO pude probar

- **Cuotas, documentos y comercios amigos con contenido:** mientras probé no había ninguno creado en el club; solo vi las pantallas vacías (con sus textos, correctos) en los tres roles.
- **El día de la salida:** ubicación en directo, radio, «Estoy aquí», «Tengo un problema en ruta», botón de BT Talk (hace falta estar en la ventana horaria y un móvil con GPS y micrófono).
- **Pasar lista y «Hacer oficial»** (son de quien organiza). La salida «celebrada» la conseguí cambiando su fecha a mano en la base de datos; cuenta como que todos fueron.
- **Correos de salida nueva, cancelada, recordatorio, taller y resumen:** no miré si llegaban al buzón. Sí probé el de recuperar contraseña.
- **Avisos en la pantalla del móvil y número en el icono**, instalar la app, brillo del carné al mover el móvil, compartir con el menú del móvil: necesitan un móvil de verdad.
- **«Borrar mi cuenta para siempre»:** no lo ejecuté para no perder una cuenta de prueba.
- **Subir más fotos del tope** (12 por salida, 40 por club) y el tope de 300 apuntes / 20 fechas del taller.
- **«Crea tu club o grupo»:** solo comprobé que exige nombre y contacto y que el campo trampa está escondido; no mandé ninguna petición.
- **Salida limitada por tipo, apuntándome con la moto principal del tipo correcto** (solo probé el caso que falla).
- **El mapa:** en este entorno no hay salida a internet y las teselas no cargan; vi chinchetas y botones, no el mapa pintado.
- No miré a ojo todas las capturas: revisé inicio (móvil y ordenador) y «Mi taller».

## Lo que dejé creado (todo en la base local, club «auditoria-club»)

- **Salidas:** «[SOC] Ruta libre a Cabo de Gata» (5 dic, libre, con ruta), «[SOC] Año 9999» (libre, cancelada), «[SOC] Oficial abierta al desierto» (12 dic, 2 plazas), «[SOC] Solo custom» (13 dic), «[SOC] Concentración con inscripción» (20 dic, 5 plazas, llenas) y «[SOC] Salida celebrada» (**fecha movida a mano al 27 nov** para simular que ya pasó; con 2 fotos de galería y un voto de moto del día).
- **Inscripciones** en la concentración: Miguel Santos, «[SOC] Fuera Uno» (+2) y «[SOC] Fuera Tres».
- **Encuesta** «[SOC] ¿Dónde comemos el día 12?» (creada como jefa de ruta), con un voto.
- **Solicitudes «Quiero unirme»:** cinco con nombre «[SOC] …» (una con «traído por» Miguel).
- **Mensajes:** 9 en el chat general («[SOC] mensaje seguido…»), 1 duda en la ruta libre, 1 comentario en la noticia de la cena.
- **Miguel Santos (`socio.club@`):** mote «Rayo», localidad, «sobre mí» con texto de prueba, teléfono `0034-600112233`, foto y foto de moto (cuadros de color), moto principal «Kawasaki Z650 [SOC]» con matrícula 7777KKK, más «[SOC] Vespa ñ» (Custom) y una de nombre larguísimo; en su taller, 3 apuntes y 8 fechas. Avisos del chat general y recordatorios por correo apagados. 195 puntos. Contraseña: la de siempre (la cambié y la devolví).
- **Laura Pineda (`socio2.club@`): ha dejado el club** (prueba de «Dejar el club»). Para volver hace falta invitarla de nuevo.
- **Óscar Vidal (`aspirante.club@`):** contraseña recuperada por correo y devuelta a la de siempre; tiene una **denuncia de perfil** de prueba puesta por Miguel («[SOC] Denuncia de prueba (ignorar)»).
- **Inés Bravo (`simpatizante.club@`):** moto «[SOC] Honda PCX» con matrícula 1111SIM, noticia pública marcada como leída y un aviso a la administración («[SOC] Prueba de aviso…»).
- **Incidente mío:** al principio paré un guion colgado cerrando todos los navegadores automáticos de la máquina; si al otro probador se le cortó una prueba hacia las 14:10 (hora UTC), fue por eso.
