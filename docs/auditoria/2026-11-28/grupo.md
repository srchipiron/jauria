# Auditoría del grupo «Los del Domingo» — 28/11/2026 (v0.49.0, en local)

Grupo de amigos de prueba en `/c/auditoria-grupo`. He usado la app como **quien lo lleva** (Quique), **quien organiza / guía de ruta** (Bea), **miembros rasos** (Rafa, Noelia, Tomás y tres cuentas nuevas) y **visitante sin cuenta**, en tamaño móvil (390×844) y una pasada en ordenador (1440×900). He aceptado y rechazado cada pregunta de confirmación, y he mirado los errores de la consola y las respuestas de error del servidor.

Todo lo que cuento lo vi en la versión que estaba en marcha en `localhost:3002` durante la prueba (entre las 15:05 y las 16:00, hora peninsular). Si mientras tanto se ha arreglado algo en el código (por ejemplo, las confirmaciones que faltaban), aquí no está comprobado.

Cómo leer la gravedad: **grave** = rompe la confianza (puntos, privacidad, datos); **media** = alguien se queda atascado o engañado; **leve** = detalle.

## Resumen en una pantalla

- **Privacidad de lo nuevo, bien**: la matrícula solo la ven su dueño y quien organiza; el miembro que propone una salida **no** la ve. «Mi taller» no lo ve nadie más, ni por las pantallas ni pidiéndolo por detrás. Varias motos, principal y tope de 6 funcionan.
- **Graves (3), los tres de puntos** (y uno medio más: al quitarle el papel a quien organiza, sus salidas de última hora dejan de contar y la gente pierde puntos ya ganados):
  1. **La «salida comodín»**: un miembro raso deja una salida creada con un día de margen y después le cambia la fecha a «dentro de 6 minutos». Cuenta como propuesta con antelación: en 2 minutos, 558 puntos para él y 368 para cada uno, sin moverse del sofá.
  2. **La Liga de clubes (pública) no aplica la regla del día de antelación**: las salidas de última hora de un miembro, que no dan puntos a nadie, **sí suman kilómetros al grupo** en la Liga, sin pasar lista y sin tope por día. El grupo acabó primero de Jauría con 386 km «por cabeza» en una tarde.
  3. **Una salida de última hora que no puntuaba pasa a puntuar** cuando quien la propuso borra su cuenta (lo vi: +293 puntos a Tomás por «Vermú de última hora»).
- **Medias**: el miembro que propone una salida no puede subirle el cartel (la pantalla se lo ofrece y falla); las salidas que no puntúan prometen «+293 puntos» y «¡Puntual! +25»; «Retirar sus textos» borra de un toque y sin preguntar el mote, el «sobre mí» y el nombre de todas sus motos; «Cambiar el enlace» de entrada sigue sin preguntar; quitar «Lo lleva» a otro no pregunta; los kilómetros con punto decimal se guardan mal en «Mi taller»; el correo «hace días que no te vemos» le llegó a alguien que había entrado 5 minutos antes.
- **Vocabulario**: muy limpio. Quedan una docena de sitios (lista completa abajo); los más visibles: «tu club» en la página de darse de baja de los correos, «tuclub» en un mensaje de error, la columna «Cargo» del Excel, «Liga de clubes / Los clubes de Jauría…» y «salida oficial / rutas libres» en varios textos.
- Cuotas, documentos y comercios: no salen en ningún menú y sus direcciones mandan al inicio (con sesión) o a «Entrar» (sin sesión). Bien.

---

# 1. Quien lo lleva (Quique, `lleva.grupo@aud.test`)

## Lo que más gusta

- **«Pon en marcha tu grupo»** en el inicio: pasó sola de 1/5 a 3/5 según creé salidas y puse la radio, y cada paso lleva a donde se hace.
- **Entrada con enlace**: abrirla es un toque; la pantalla trae WhatsApp ya escrito, copiar y QR, y cuenta «Han entrado 2 personas con este enlace». Dos personas nuevas se crearon la cuenta y cayeron directamente en el inicio del grupo. Con un email que ya existe dice «Ya hay una cuenta con ese email. Entra con ella y vuelve a abrir este enlace». Quien ya está dentro ve «Ya estás en este grupo…». El enlace viejo, tras cambiarlo: «Este enlace ya no sirve… Pide el nuevo a quien te lo pasó».
- **Quien se fue no vuelve por el enlace**: «Ya estuviste aquí. Para volver, pide que te manden una invitación personal». Con la invitación personal volvieron los dos con su cuenta de siempre; Tomás conservó su fecha de alta y sus puntos.
- **Invitación desde «Quiero unirme»**: «Invitar» lleva a una pantalla con «Enviar a su WhatsApp (611 222 333)», «Enviar por correo», copiar y QR, y además le llega un correo bonito («¡Te esperan en el grupo!»). Si el email ya es de alguien de dentro: «Esa persona ya está dentro: no hace falta invitarla».
- **Dar «Lo lleva» ahora pregunta**: «¿Seguro? Luis tendrá todo el poder: podrá cambiar roles, dar de baja y administrar todo». Al rechazar no cambia nada. (Ayer no preguntaba.)
- **No se puede dejar el grupo sin nadie al frente**: «Tiene que quedar alguien al frente: antes nombra a otra persona para que lo lleve».
- **Cambiar de grupo a club y volver**: pregunta en los dos sentidos y lo explica bien («…aparecen cuotas, documentos y descuentos, y el plan pasa a ser el de club. ¿Seguro?»). Como club: los nombres pasan a Presidente / Jefe de ruta / Socio, aparece «Junta», `/cuotas` se abre, el plan pasa a «Club · 95 € al año (la mitad, por ser fundadores)» y la salida de última hora de un miembro pasa a «Libre · no oficial». De vuelta a grupo: todo como estaba, plan «Gratis… Y después también», puntos iguales (733 antes, durante y después).
- **Web del grupo**: logo, portada, color, lema, botón propio («Vente un domingo»), sede con mapa y «Cómo llegar», apartado propio, galería y contacto: todo salió a la primera en la web pública. Instagram y Facebook aceptan solo el nombre (`@losdeldomingo`) y lo convierten en dirección buena.
- **Noticias**: con fotos, pública o solo miembros; «La ha leído 1 de 7»; quien entra desde fuera no ve nombres, y la de miembros da «no existe» sin sesión.
- **Denuncias**: la de un mensaje del chat llegó al panel con quién, cuándo y el texto, y botones claros.
- **Privacidad de fichas**: quien lo lleva ve teléfono y contacto de emergencia; el Excel de miembros sale bien para abrirlo en Excel.

## Errores

### MEDIA — «Retirar sus textos» actúa de un toque, sin preguntar, y borra más de lo que parece
- Pasos: Miembros → ficha de Rafa → «Retirar sus textos (mote, moto y «sobre mí»)».
- Esperaba: una pregunta de confirmación (es moderar a un compañero) y que se retirara lo que dice el botón.
- Pasó: no pregunta nada. Se borraron el mote, el «sobre mí» y **el nombre de sus 5 motos** (en «Mis motos» y en «Mi taller» pasan a llamarse «Moto sin nombre»; las matrículas, los tipos y el cuaderno se conservan). A Rafa no le llega ningún aviso de que le han retirado algo ni por qué.
- Propuesta: preguntar antes, decir en el botón que incluye los nombres de todas sus motos y dejarle una nota al afectado.

### MEDIA — «Cambiar el enlace» de entrada sigue sin preguntar
- Pasos: Organizar → Invitar → Entrada con enlace → «Cambiar el enlace».
- Esperaba: «¿Seguro? El enlace que hay en el WhatsApp del grupo dejará de valer».
- Pasó: un toque y el enlace viejo deja de servir (ya salió en la auditoría de ayer). El contador vuelve a «Han entrado 0 personas».

### MEDIA — Quitar «Lo lleva» a otra persona no pregunta
- Pasos: hice «Lo lleva» a Luis (cuenta creada 10 minutos antes). Luis abrió la ficha de Quique, marcó «Miembro» y «Guardar rol».
- Esperaba: una confirmación parecida a la de dar «Lo lleva» y, al menos, un aviso a Quique.
- Pasó: Quique dejó de llevar el grupo en el acto y sin enterarse (al entrar en «Organizar» lo manda al inicio). Dar el poder pregunta; quitarlo, no.

### LEVE
- **«Descartar» una solicitud** y **«Cerrarla ya»** (encuesta) no preguntan; la encuesta cerrada no se puede volver a abrir.
- **Se admiten dos solicitudes «Quiero unirme» con el mismo email**: la segunda sale duplicada en el panel.
- **Quien es dado de baja con la app abierta** va a parar a la web pública del grupo sin ninguna explicación (ve «Soy del grupo: entrar»).
- **Al volver al grupo llega otra vez el correo «Bienvenido a…»**, y dice «Bienvenido» también a Marta y a Pili.
- **Una salida cancelada** sigue enseñando «Vas a esta salida · Ya no voy» y «El día de la salida, desde 2 horas antes, aquí podrás compartir tu ubicación…».
- **Quien publica una noticia** tiene su propio botón «Lo he leído» (sigue de ayer).
- **Mensaje de error de «Otra web»**: «Pega la dirección entera, como https://www.instagram.com/tuclub» (habla de Instagram y de «tuclub» cuando el fallo está en la web).
- **Los roles se llaman de forma que confunde**: al invitar hay «Guía de ruta» («Además, organiza salidas») y «Organiza» («Además, lleva la gente, las noticias y las salidas»); en cada salida pone «Organiza: Rafa Ortiz» aunque Rafa sea miembro; y el canal del chat «Organizan» no lo ve la guía de ruta, que es quien organiza las salidas.

## Mejoras propuestas (por valor para un grupo de amigos)

1. **Aviso a quien lo lleva cuando alguien entra por el enlace** («Luis ha entrado en el grupo»): hoy solo sube un contador.
2. **Confirmaciones donde faltan** (cambiar enlace, retirar textos, quitar «Lo lleva», descartar solicitud) con la misma pieza que ya usan cancelar salida y cambiar de tipo.
3. **Un solo nombre para cada papel**: por ejemplo «Lo lleva», «Ayuda a llevarlo» y «Guía de ruta», y en la salida «La propone: Rafa».
4. **Que la bienvenida no se repita** al volver y que hable sin género («Te damos la bienvenida a…»).
5. **Lista de espera** en las salidas con plazas: hoy solo dice «Está completa. Si alguien se borra, podrás apuntarte» y nadie se entera cuando queda un hueco.

---

# 2. Quien organiza (Bea, guía de ruta, `organiza.grupo@aud.test`)

## Lo que más gusta

- **Ve la matrícula de quien va, y solo ella y quien lo lleva**: en «Quién va», bajo Rafa «Matrícula: 1234BCD» y bajo Noelia «Matrícula: 5678FGH».
- **Editar cualquier salida** (también las de los miembros): punto en el mapa pegando coordenadas, GPX («Unos 193,1 km»), cartel, datos prácticos y bloque de inscripción. Un GPX que no lo es: «No hemos encontrado una ruta en ese fichero…».
- **Cancelar pregunta** («¿Cancelar la salida? A quien estaba apuntado le llega un aviso») y a los apuntados les llega el correo «Cancelada: …»; volver a ponerla en pie también pregunta.
- **Radio del grupo**: rechaza enlaces que no son de llamada con un mensaje claro y, al guardarla, en cada salida sale «Entrar en la radio del grupo». Con BT Talk ve quién la tiene («La Noe · 622 333 444») y descarga los contactos; un miembro raso que pide ese fichero recibe «no existe».
- **El día de la salida**: «Estoy aquí» (a 88 km dice «Todavía no estás en el punto de encuentro: te faltan unos 88 km»; en el punto, «Has llegado a las 15:18. ¡Puntual! +25 puntos»), mapa en directo con cada uno, tarjeta de la persona («Señal ahora mismo · Ver su ficha · Ir hasta él») y, al dejar de compartir, la posición se borra.
- **«Tengo un problema en ruta»**: Noelia marcó «Pinchazo» y apareció en las dudas de la salida con su posición, más «Mandarlo por WhatsApp» y «Llamar al 112». Bea contestó desde la misma pantalla.
- **Teléfono y emergencia** de Noelia a la vista en su ficha («Llamar», «WhatsApp», «En caso de emergencia: Mi hermana Pilar»); los miembros rasos no ven ninguno de los dos.

## Errores

### MEDIA — Si quien organiza deja de serlo, sus salidas de última hora dejan de contar para todos
- Pasos: Bea (guía de ruta) crea «Vuelta rápida de hoy» una hora antes; van 7. Empieza la salida: Marta y Luis, que solo fueron a esa, tienen 368 puntos y rango Rodador. Quien lo lleva abre la ficha de Bea y la pasa a «Miembro».
- Esperaba: que lo ya ganado se quedara como estaba.
- Pasó: Marta y Luis pasan a **0 puntos** («Todavía no hay puntos», aunque siguen viéndose «Rodador · 0 pts») y Rafa pierde los 200 de «Trajiste a Marta Amiga» y los 25 de «Puntual». Al devolverle a Bea «Guía de ruta», vuelven todos. Lo mismo pasaría si Bea dejara el grupo.
- Por qué: la app mira si quien creó la salida organiza **hoy**, no si organizaba el día de la salida. (Para esta prueba adelanté con la base de datos la hora de esa salida 15 minutos, para no esperar.)

### LEVE
- **«Ir hasta él»** y **«Si lo bloqueas… No se entera»** siempre en masculino, también con Noelia y Bea.
- **«Estoy aquí · Antes de la hora: +25 puntos»** sigue saliendo cuando la hora ya ha pasado.
- **Borrar una foto de la galería** no pregunta.
- **Intro en la casilla de coordenadas** de «Editar salida» guarda el formulario entero y sale de la pantalla.
- **Aviso de salida cancelada**: a Rafa le llegó el correo, pero en su campana no vi el aviso justo después de cancelar.
- En una salida recién empezada, a quien no se apuntó le dice **«Esta salida ya ha pasado»** (había empezado 7 minutos antes).

## Mejoras propuestas

1. **Un botón «Avisar a los que van»** que escriba en las dudas y mande el WhatsApp de una vez (cambio de hora, lluvia…).
2. **Lista de espera** cuando la salida se llena.
3. **Que el cartel y el GPX se puedan poner al crear la salida**, no solo al editar después.
4. **Matrículas en el Excel de la salida** (para reservas de aparcamiento o ferry), solo para quien ya las ve.
5. **Pasar lista con «Estoy aquí» ya marcado**: quien llegó al punto debería venir marcado y destacado.

---

# 3. Miembro raso (Rafa, Noelia, Tomás y los nuevos)

## Lo que más gusta

- **«Mis motos»**: añadí 6 (la sexta entra, la séptima no: «Ya tienes 6 motos, que es el tope. Quita alguna para añadir otra»). «Hacerla mi moto principal» cambia al momento la moto de la cabecera, la ficha y «Quién va». Quitar una pregunta («¿Quitar Yamaha MT-07 de tu garaje?») y, al rechazar, no la quita. En la ficha, los compañeros ven «Sus otras motos».
- **Matrícula**: opcional, con la explicación justa («Solo la ves tú y quien organiza las salidas a las que te apuntas. Nadie más»). La guarda sin espacios ni guiones (`1234 bcd` → `1234BCD`) y rechaza lo raro («Esa matrícula no parece correcta: solo letras y números, como 1234 BCD»). **No sale** en la ficha, ni para compañeros, ni para quien propone la salida.
- **«Mi taller»**: se entiende a la primera. Fechas con «Vencida» / «Pronto», cuaderno con total gastado y últimos kilómetros, y el aviso en el inicio («ITV de Honda Africa Twin: vence en 12 días… Solo lo ves tú»). Borrar un apunte o una fecha pregunta. El correo «ITV de tu Honda Africa Twin: vence en 12 días» llega y está bien escrito. Otro miembro y quien lo lleva, con la dirección exacta de mi taller: «no existe». Pidiéndolo por detrás con la sesión de otro: nada.
- **Proponer una salida**: el aviso está donde toca («Para que dé puntos en La Manada, proponla con al menos un día de antelación…»). Nace oficial, puede ser abierta y sale en la web del grupo y en «Rutas abiertas».
- **Apuntarse / «Me interesa» / «Ya no voy»**: sin fallos; «me interesa» se quita solo al apuntarse; con las plazas llenas, «Está completa…».
- **Encuestas**: un miembro raso las crea; hasta 12 opciones (el botón de añadir desaparece al llegar), opción repetida → «Esa opción ya está en la encuesta», se puede añadir una opción después («Va al final. Los votos que ya hay no cambian») y borrar pregunta.
- **Moto del día y fotos**: no puedo votarme; quien no fue no vota ni sube fotos («Votan quienes fueron a la salida»); cambiar el voto funciona; a la foto 13 dice «Ya has subido 12 fotos de esta salida». El visor a pantalla completa abre con «1 / 12».
- **Historial de puntos**: cada línea con su porqué (gracias a él se ve todo lo de abajo).
- **Dejar el grupo**: casilla + botón, pantalla «Hasta pronto» clara, y se me quita de las salidas que vienen (no de las ya empezadas).
- **Chat**: el texto con etiquetas sale como texto; 600 letras seguidas no rompen la pantalla; denunciar pregunta («¿Denunciar este mensaje a quien lleva el grupo?»).
- **Carné**: «Miembro de Los del Domingo», y al escanearlo no enseña el teléfono.
- **Ordenador (1440)**: ninguna pantalla se desborda; el menú lateral trae «Mi taller» y no trae cuotas, documentos ni comercios.

## Errores

### MEDIA — El miembro que propone una salida no puede ponerle cartel, y la pantalla se lo ofrece
- Pasos: como Rafa, «Proponer una salida» → en «Editar salida» elegir «Subir cartel», marcar el punto, importar el GPX → «Guardar cambios».
- Esperaba: que se guardara todo, o que no me ofreciera el cartel.
- Pasó: «No se han podido subir las imágenes. Comprueba que tienes permiso y que queda sitio, e inténtalo de nuevo» y **no se guarda nada** (ni punto, ni ruta, ni datos; siguen escritos en la pantalla, pero sin guardar). Quitando el cartel, guarda. Como quien organiza, el mismo cartel se sube sin problema.

### MEDIA — Las salidas que no van a puntuar prometen puntos
- Pasos: como miembro, proponer una salida para dentro de un rato (o crear una con días de margen y adelantarla al mismo día).
- Esperaba: que la salida dijera «Esta no puntúa (se propuso con menos de un día)».
- Pasó: el inicio de todos enseña «+293 puntos», la salida dice «Si vas: +293 puntos para tu rango en la manada 🐺» y «Estoy aquí» contesta «¡Puntual! +25 puntos». Después no llega ninguno y nadie explica por qué. Tras pasar lista tampoco se dice.

### MEDIA — «Mi taller»: los kilómetros con punto decimal se guardan multiplicados
- Pasos: Mi taller → una moto → apuntar con Kilómetros `24500.5` y Costó `85.50`.
- Esperaba: 24.500 km (o un aviso).
- Pasó: guarda «245.005 km» y lo enseña como «últimos km apuntados: 245.005». En cambio el coste `1.250,00` lo rechaza («Lo que costó tiene que ser un número (por ejemplo, 89,50)»): un gasto de más de mil euros no se puede escribir como se escribe en España.

### MEDIA — «Hace días que no te vemos» a quien acaba de entrar
- Luis se creó la cuenta por el enlace a las 15:21 y a las 15:26 recibió el correo «Hace días que no te vemos por Los del Domingo y hay cosas nuevas» (el envío semanal lo lanzó otra prueba en ese momento). El correo no mira cuándo entró la persona en el grupo, solo si hay rastro de uso; un recién llegado que aún no ha abierto el chat lo recibiría el primer jueves.

### LEVE
- **«Mi taller» acepta fechas sin sentido y repetidas**: «Impuesto · 1 ene 1990 · venció hace 13480 días», «Seguro · 1 ene 2999 · vence en 11835 meses», y dos ITV iguales el mismo día (llegaron dos correos idénticos). Al guardar una fecha ya vencida contesta igualmente «Te avisaremos… cuando falte un mes».
- **La misma matrícula en dos motos mías** se acepta.
- **Moto sin tipo**: sale «Sin tipo» en «Mis motos» (las que venían del perfil antiguo); estaría bien invitarle a elegirlo.
- **Un error de pantalla suelto** (aviso técnico de React nº 418) saltó una vez en «Mi taller» justo después de guardar una fecha; en 4 recargas no volvió a salir y la pantalla se veía bien.
- **Borrar un mensaje propio del chat** no pregunta.
- **Correo de salida nueva**: «Hola, Rafa Ortiz.» con nombre y apellidos; queda frío para un grupo de amigos.
- Los avisos nativos del navegador en campos vacíos salen en inglés en mi navegador de pruebas («Please fill out this field»); en un móvil en español saldrán en español.

## Mejoras propuestas

1. **Decir en la propia salida si puntúa o no, y por qué** (y quitar el «+N puntos» cuando no).
2. **«Mi taller» con aviso por kilómetros** («cada 6.000 km aceite») y **fotos de facturas** cuando haya almacén privado; y poder **editar** un apunte en vez de borrarlo.
3. **Recordatorio la víspera** con quién va y el tiempo previsto (el correo de la tarde antes ya existe: añadir el WhatsApp del grupo no cuesta).
4. **Un «primer paseo» para el recién llegado**: hoy cae en el inicio sin más; tres pasos (pon tu foto, mira la próxima salida, instala la app) como los que tiene quien lo lleva.
5. **Ver mi matrícula y quién la ve desde la salida** («Bea y Quique ven tu matrícula en esta salida»), para dar confianza.

---

# 4. Visitante (sin cuenta)

## Lo que más gusta

- **La web del grupo** queda como una web de verdad: portada, lema, botón propio, próximas salidas abiertas, noticias, quiénes somos, apartado propio, fotos, «Dónde estamos» con mapa y botones para llegar, contacto e Instagram.
- **Página pública de la salida abierta**: fecha, punto, «193,1 km de ruta», cartel, «Quiero ir» (lleva a «Quiero unirme» con el mensaje ya puesto) y botones para compartir. Una salida que no es abierta da «no existe».
- **«Quiero unirme»**: teléfono con letras → «Ese teléfono no parece correcto: escribe solo el número, como 600 123 456»; una palabra larguísima no rompe el panel de quien lo lleva.
- **Nada privado a la vista**: `/inicio`, `/cuotas`, `/comercios`, `/documentos` y las salidas de dentro mandan a «Entrar» y, tras entrar, vuelven a la pantalla pedida. La noticia de miembros da «no existe». El carné escaneado solo enseña nombre, mote, grupo y fecha.
- **Enlaces que ya no valen** se explican bien («Esta invitación ya no sirve…», «Este enlace ya no sirve…», «Carné no válido»).

## Errores

### GRAVE (se ve desde fuera) — La «Liga de clubes» de la portada se infla sin rodar
Ver «Trampas de puntos», punto 2: cualquiera que abra Jauría ve «Los del Domingo · 2703 km entre 7 miembros · 386,1 km por cabeza», primero, con kilómetros que nadie ha hecho.

### LEVE
- **Dos solicitudes iguales** con el mismo email se aceptan una detrás de otra (la segunda con la misma respuesta «¡Recibido!»).
- En la página de **darse de baja de los correos**: «Todo lo demás sigue igual: tu cuenta, **tu club** y los avisos dentro de la app».

## Mejoras propuestas

1. **«Quiero ir» sin hacerse del grupo**: para una salida abierta, dejar nombre y teléfono y que le llegue a quien la organiza (hoy obliga a pedir entrar en el grupo).
2. **Que la web diga cuántos somos y cuándo fue la última salida** («7 personas · última salida, el sábado»): da vida y confianza.
3. **Botón «Añadir a mi calendario»** también en la página pública de la salida.

---

# Vocabulario (palabras de club que se cuelan en el grupo)

Revisadas todas las pantallas de los tres roles (25 direcciones cada uno), la ayuda entera (19.000 letras), las pantallas nuevas (Mis motos, Mi taller), los correos del buzón local y los mensajes de error que provoqué. **No aparece «socio», «junta» ni «presidente» en ninguna pantalla de dentro del grupo.** Lo que queda:

| Dónde | Texto exacto | Qué pasa |
|---|---|---|
| `/correo/baja/<enlace>` (darse de baja de correos) | «Todo lo demás sigue igual: tu cuenta, **tu club** y los avisos dentro de la app.» | Debería ser «tu grupo» o «tu club o grupo» |
| Organizar → Web del grupo, error de «Otra web» | «…como https://www.instagram.com/**tuclub**» | «tugrupo» o un ejemplo neutro |
| Excel de miembros (`miembros-…csv`) | columna «**Cargo**» (vacía) | En un grupo no hay cargos |
| La Manada (y portada) | «**LIGA DE CLUBES** DE NOVIEMBRE · **Los clubes** de Jauría por kilómetros por cabeza este mes» | La ayuda sí dice «Los clubes y grupos» |
| Organizar → Web del grupo | «Salir en la **Liga de clubes** de Jauría · **Los clubes** ordenados por km por miembro cada mes» | Igual |
| La Manada → «Cómo se ganan puntos» | «Cuentan las **salidas oficiales** ya celebradas (y las **rutas libres** que se hacen oficiales o donde 3 marcan «Estoy aquí»)» | En un grupo no hay rutas libres; aquí debería explicar la regla del día de antelación |
| Proponer / editar salida | «…sale en la web del grupo y, **si es oficial**, en «Rutas abiertas»…» | En un grupo todas lo son |
| Avisos → Por correo | «Cuando se crea una **salida oficial** y si se cancela una a la que vas.» | Igual |
| Ayuda | «…más 1 por kilómetro **si es oficial**»; «Crea la salida (**oficial**) y…» | Igual |
| Resumen del año | «km en **salidas oficiales**» | Igual |
| Ayuda | «¿Hay un **mapa de clubes**?» · «Ver el mapa de clubes» | Nombre de función; valdría «mapa de clubes y grupos» |
| Enlaces de baja de los correos | `…?tipo=club` en la dirección | No se lee, pero se ve al copiar el enlace |
| Direcciones de las pantallas | `/socios`, `/junta`, `/junta/web`… | Solo se ven en la barra del navegador |

Textos que nombran «club» con razón (no los cuento como fallo): «Tu cuenta sigue (para otros clubes o grupos)», «¿Tienes club o grupo? Pide el tuyo», «Un motoclub: con presidente, junta y socios…» (la opción de cambiar de tipo), y los nombres de otros clubes en la Liga («919 km entre 11 socios» es un club).

**Correos leídos** (salida nueva, cancelada, bienvenida, invitación, recordatorio de «Mi taller», «lo que se mueve», recuperar contraseña): todos dicen «grupo» y «miembro». Detalles: «Bienvenido» fijo en masculino y «Hola, Nombre Apellidos».

**Cuotas, documentos y comercios**: no salen en inicio, Perfil, panel, menú del ordenador, carné, web pública ni ayuda. `/cuotas`, `/documentos`, `/comercios` → al inicio. El Excel de cuotas (`/junta/exportar?que=cuotas`) → «no existe».

---

# Trampas de puntos que intenté

Para no esperar días, toqué la base de datos dos veces y solo en fechas: la fecha en que se creó la salida del punto 1 (como si llevara 2 días creada) y la hora de la salida del punto 5 (15 minutos antes). Lo demás pasó en tiempo real: las salidas empezaron de verdad mientras probaba.

### 1. La salida comodín — FUNCIONA (grave)
- Rafa (miembro raso) propone «Comodín guardado» para dentro de 5 días. **Simulé con la base de datos que la había creado hace 2 días** (cambié solo su fecha de creación).
- Se apuntan los 5. Rafa abre «Editar salida», cambia el día y la hora a **dentro de 6 minutos** y le importa un GPX de 193 km. La app lo guarda sin decir nada.
- Al minuto de «empezar», Rafa pasa lista con todos.
- Resultado: **Rafa 558 puntos** (+293 por ir, +190 por organizar, +75 del reto «ruta de 150 km») y **368 cada uno de los otros cuatro**; todos suben a Rodador (y el rango ya no baja). Con votos y fotos entre ellos, Rafa llegó a 733 en diez minutos.
- Por qué: la regla mira cuándo se **creó** la salida, no cuándo se **puso esa fecha**. Basta tener guardadas unas cuantas salidas «para más adelante» y usarlas como comodín cuando apetezca.
- Arreglo propuesto: que cuente el margen entre el **último cambio de fecha** y la salida (o que adelantar una salida a menos de un día la deje sin puntos).
- La misma jugada **el mismo día** no funciona: creada para dentro de 3 días y adelantada a dentro de 30 minutos, deja de contar (bien). Eso sí, la pantalla sigue diciendo «Si vas: +100 puntos».

### 2. La Liga de clubes no tiene la regla — FUNCIONA (grave, y es público)
- «Vermú de última hora» (propuesta por un miembro 7 minutos antes) y «Café exprés ahora» (30 minutos antes) **no dieron puntos a nadie**, como debe ser.
- Pero la Liga de clubes pasó de 966 a 2.124 km al empezar la primera y a 2.703 km al empezar la segunda, **sin que nadie pasara lista**. El grupo quedó primero de Jauría («386,1 km por cabeza», frente a 83,5 del segundo); al final de la tarde iba por 4.055 km y 579,3 por cabeza.
- La meta de km del grupo («Entre todos…») usa la misma cuenta.
- Por qué: la Liga y la meta suman cualquier salida oficial ya empezada con ruta, y en un grupo todo lo que propone un miembro es oficial. Tampoco tienen el tope de una salida por persona y día.
- Arreglo propuesto: que la Liga y la meta usen la misma regla que los puntos.

### 3. Borrar la cuenta de quien propuso — FUNCIONA (grave, rebuscada)
- Pili (cuenta nueva, entrada por el enlace) propuso «Vermú de última hora»; no contaba.
- Pili borró su cuenta desde Perfil. La salida se quedó sin autor y **pasó a contar**: Tomás recibió «+293 · Fuiste a Vermú de última hora (Pili)» (lo vi en su historial cuando su otra salida del día dejó de contarle).
- Un grupo puede repetirlo con cuentas de usar y tirar que entran por el enlace abierto.
- Arreglo propuesto: una salida sin autor, en un grupo, no debería contar salvo que tuviera el día de margen.

### 4. Añadir en la lista a quien no se apuntó — NO funciona (bien)
- Como miembro que propone, la pantalla solo me deja marcar a los apuntados. Llamando por detrás a «pasar lista» con Marta (no apuntada), no la añade.

### 5. Cambiar el rol de quien creó la salida — cambia los puntos de todos hacia atrás (media)
- Al quitarle «Guía de ruta» a Bea, su salida de última hora dejó de contar y dos personas se quedaron a cero (detalle en el apartado de quien organiza).
- Al revés también vale como trampa, pero necesita a quien lo lleva: nombrar «Guía de ruta» a un miembro hace que **todas sus salidas de última hora pasadas** empiecen a contar de golpe.
- Arreglo propuesto: apuntar en la propia salida, al crearla, si puntúa o no, y no volver a calcularlo.

### 5 bis. «Trae a un amigo» — funciona como debe
Marta pidió entrar desde el enlace de Rafa, quien lo lleva la invitó desde la solicitud y, cuando fue a su primera salida que contaba, Rafa recibió «+200 · Trajiste a Marta Amiga». (Se presta a traer cuentas de mentira, pero hace falta que quien lo lleva las invite.)

### 6. Tocar los datos por detrás con la sesión de un miembro — NO funciona (bien)
Probé, con la sesión de Rafa y sin pasar por las pantallas: apuntar a otra persona, pasar lista en la salida de otro, cambiar la fecha de creación de mi salida, ponerme de autor a quien organiza, marcarme «fue», apuntarme una llegada, darme puntos a mano, subirme el rango, hacerme «lo lleva», poner 9.999 km a mi salida y cambiar la fecha de una salida ya empezada. **Todo rechazado o ignorado.**
- Lo único que pasa: **«Estoy aquí» con coordenadas inventadas** (le mandé las del punto de encuentro sin estar) queda apuntado. Es inevitable en una web (la posición la dice el móvil); solo vale 25 puntos y solo si la salida cuenta.

### 7. Varias salidas el mismo día — NO funciona (bien)
Rafa fue a dos salidas que contaban el mismo día y solo le puntuó una.

### 8. Fotos y votos de quien no fue — NO funciona (bien)
Marta (no fue) no puede votar ni subir fotos. No puedo votarme. La moto del día necesita 2 votos y sin empate.

### 9. Inherente y sin arreglo fácil (para que conste)
Un miembro que propone con su día de margen una quedada para tomar café puede colgarle un GPX de 193 km y pasar lista al minuto de empezar: todos cobran los kilómetros. En un club eso lo frena que la ruta libre no da km; en un grupo, no. Ideas: que los km solo cuenten si pasa lista quien organiza, o si 3 marcan «Estoy aquí», o cuando hayan pasado unas horas desde la salida.

---

# Lo que NO pude probar

- **Los mapas**: en esta máquina no hay salida a internet para las imágenes del mapa (el mapa sale gris), así que no he visto el fondo ni he podido marcar el punto «tocando el mapa»; sí pegando coordenadas y con «Estoy aquí» simulando la posición.
- **Mensajes de voz de la radio**: mandé uno con un micrófono de mentira («Tú · 3 s», guardado bien), pero no he podido **oírlo** ni probarlo con dos móviles. Tampoco la **llamada real** de WhatsApp o BT Talk.
- **Avisos en la pantalla del móvil** y el número en el icono (el navegador de pruebas los tiene bloqueados).
- **Instalarla en un móvil de verdad** y el carné moviendo el móvil.
- **El recordatorio de la tarde antes** por correo: no tenía ninguna salida entre 12 y 36 horas vista cuando lancé el envío.
- **Administración de Jauría** (no era mi papel) y la respuesta al aviso que mandé desde «Avisar de un problema».
- Otros probadores usaban la misma instalación a la vez: durante unos segundos la app estuvo «En boxes» (respuesta 503) porque alguien lo encendió; no es un fallo.

# Qué dejé creado (todo en `/c/auditoria-grupo`, base local)

- **El grupo sigue siendo grupo**, plan Gratis. Web del grupo rellena (logo, portada, color verde, lema, sede, contacto, un apartado propio y 3 fotos de galería). Entrada con enlace **abierta** (segundo enlace). Radio: llamada de WhatsApp de mentira.
- **Personas**: las 5 de partida más **Luis Nuevo** (`nuevo.grupo@aud.test`) y **Marta Amiga** (`marta.amiga@aud.test`), contraseña la de todos. Pili Trampas borró su cuenta. Tomás y Luis salieron y volvieron.
- **Perfiles tocados**: Rafa tiene 5 motos **sin nombre** (por «Retirar sus textos»), 3 matrículas, 3 apuntes y 5 fechas en «Mi taller»; Noelia perdió mote y «sobre mí» por la misma prueba y conserva teléfono, emergencia y «Tengo BT Talk».
- **Salidas**: «Comodín guardado», «Vermú de última hora», «Café exprés ahora» y «Vuelta rápida de hoy» (hoy, ya empezadas, con ruta de 193 km); «Domingo a Cabo de Gata» (abierta, 1 dic), «Ruta de las Alpujarras» (2 dic, cancelada y vuelta a poner) y «Adelantada el mismo día (Tomás)» (2 dic).
- **Puntos y rangos inflados por las trampas**: Rafa 958 y los demás entre 368 y 443, todos «Rodador» (el rango no baja). La Liga de clubes de noviembre tiene al grupo primero con kilómetros falsos.
- Además: 1 encuesta cerrada, 2 noticias, 3 mensajes en el chat general y 1 en «Organizan», 1 mensaje de voz, 10 fotos en la galería de «Comodín», 1 denuncia sin resolver, 1 aviso a la administración, 1 solicitud aceptada.
- Guiones y capturas de la prueba: `/tmp/claude-0/-home-user-jauria/4c497409-2cf6-5076-b3b6-173eaf375730/scratchpad/aud-gru/`.
