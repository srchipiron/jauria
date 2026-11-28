# Auditoría del club como PRESIDENTA, JUNTA y JEFA DE RUTA

Fecha: 28/11/2026 · Versión probada: 0.49.0 en local (`http://localhost:3002`) · Club: «Motoclub Sierra Alhamilla» (`/c/auditoria-club`).

Cuentas usadas: `pres.club@aud.test` (Carmen Ibáñez, presidenta), `junta.club@aud.test` (Felipe Roca, secretario) y `ruta.club@aud.test` (Rosa Medina, jefa de ruta). Para bajas, roles y altas creé cuentas mías: `dir1@prueba.test`, `dir2@prueba.test` y `dir4@prueba.test`.

Cómo se probó: con un navegador automático en tamaño móvil (390 × 844) y una pasada en ordenador (1440 × 900), vigilando errores de la página, respuestas de fallo del servidor y las ventanas de «¿Seguro?» (probando a aceptar y a rechazar). Las capturas están en `/tmp/claude-0/-home-user-jauria/4c497409-2cf6-5076-b3b6-173eaf375730/scratchpad/aud-dir/` (se pierden al reiniciar la máquina).

## Avisos antes de leer

- **No he encontrado ningún error grave**: nada que rompa la app, pierda datos o enseñe lo que no debe. Hay 7 errores medios y una lista de leves.
- **Para simular que el tiempo pasa moví a mano la fecha de tres salidas mías en la base de datos** (saltándome la regla que lo impide): «[DIR] Vuelta al Cabo» al 27/11, «[DIR] Libre de Uno a Rodalquilar» al 26/11 y «[DIR] Salida en marcha» a «dentro de 20 minutos». También les puse fecha de creación de días atrás. No toqué nada más por SQL.
- **Toqué sin querer a una persona del otro probador**: al probar «¿Vino alguien sin apuntarse?» añadí a Óscar Vidal (aspirante) a «[DIR] Vuelta al Cabo» y, como la app no deja quitarlo (error M4), se ha quedado en esa salida como «no fue». No le da ni le quita puntos.
- Durante unos segundos la app entera salió «En boxes» (lo encendió otro probador). No es un fallo.
- Varios errores que salieron ayer **siguen igual** en la 0.49.0; los marco con «(sigue de ayer)».
- Una vez, tras mandar un «Quiero unirme» desde la web del club, la página dio un error interno al recargarse (error de React 418). No conseguí repetirlo en otras cuatro cargas; lo dejo anotado.

---

# 1. PRESIDENTA (Carmen Ibáñez)

## Lo que más gusta

- **«Mis motos» está redondo.** Añadí seis motos con tipo, foto y matrícula; a la séptima sale «Ya tienes 6 motos, que es el tope. Quita alguna para añadir otra». Al hacer principal la Vespa cambió sola la moto que sale junto a mi nombre, y al quitar la principal volvió a serlo la BMW sin tener que hacer nada. Quitar una moto pregunta «¿Quitar … de tu garaje?» y, si dices que no, no pasa nada.
- **La matrícula se guarda como promete.** La vieron en «Quién va» la jefa de ruta, la junta y yo; un socio normal (dir1) no la vio ni en la salida ni en mi ficha, y tampoco estaba escondida en la página. En mi ficha salen «Sus otras motos» sin matrícula.
- **«Mi taller» se entiende a la primera.** Fechas con «Vencida» y «Pronto», el aviso en el inicio («ITV de BMW R 1250 GS: vence en 17 días… Solo lo ves tú»), el cuaderno con total gastado y últimos km. Otro usuario que abre la dirección de mi moto recibe «Por aquí no hay carretera». El correo de recordatorio llegó («ITV de tu BMW R 1250 GS: vence en 17 días»).
- **Web del club**: Instagram con solo `@sierraalhamilla` y Facebook con solo el nombre quedan bien montados; el teléfono «no tengo» se rechaza con un mensaje claro; el orden de apartados se guarda; la foto de portada de 8 MB subió sin problema; al cambiar la galería el contador de imágenes cuadra (las viejas se borran de verdad).
- **Entrada con enlace**: abrir, pasar por WhatsApp, QR; quien ya está dentro ve «Ya estás en este club»; el enlace viejo deja de valer al cambiarlo y, cerrado, lleva a la web del club.
- **Invitaciones**: a quien ya es socio no deja invitarle (ni con el email en mayúsculas); dos veces al mismo email avisa y manda a «Invitaciones sin usar»; con email exige ese email («Esta invitación es para otro email…»); la usada y la anulada dicen «Esta invitación ya no sirve». Llegan el correo de invitación y el de bienvenida.
- **Nombrar presidente pregunta** («¿Seguro? … tendrá todo el poder») y si dices que no, no cambia. La única presidenta no puede irse: «Tiene que quedar alguien al frente».
- **Baja y vuelta**: el dado de baja ve un mensaje amable al entrar; al reinvitarlo, con su cuenta de siempre, entra en dos toques («Ya tienes cuenta en Jauría… Unirme»).
- **Plan del club** claro: «95 € al año (la mitad, por ser fundadores)», gratis hasta el 30 de abril.
- **En el ordenador** todo lo que miré (inicio, panel, web, salidas, salida, socios, La Manada, cuotas, motos, taller, inscritos) sale ordenado y sin nada que se salga de la pantalla.

## Errores

### Medios

**M1. Cosas sin vuelta atrás que se hacen con un solo toque, sin preguntar.** (En parte sigue de ayer.)
La app ya pregunta al cancelar una salida, borrar una encuesta, quitar la radio o nombrar presidente. Pero estas otras no preguntan nada (lo comprobé rechazando las ventanas: no salió ninguna y la acción se hizo):
- «Encuestas» → **«Cerrarla ya»**: cerré de un toque la encuesta de la jefa de ruta y **no hay forma de volver a abrirla** (solo queda «Borrarla»).
- «Entrada con enlace» → **«Cambiar el enlace»** y **«Cerrar la entrada»**: el enlace que ya está en el grupo de WhatsApp deja de valer al instante.
- Panel → Solicitudes → **«Descartar»**: la solicitud (nombre, email, teléfono) se borra del todo.
- En una salida celebrada → **«Borrar foto»** de otra persona (el cubo está pegado a la banderita de denunciar).
- Chat y comentarios → **«Borrar mensaje»** de otra persona. (sigue de ayer)
- Invitación → «Anular invitación» (esta es poco grave: se crea otra).
Esperaba: la misma pregunta de «¿Seguro?» que ya tienen las otras. Gravedad: **media** (por la de la encuesta, el enlace y las fotos ajenas).

### Leves

1. **Galería de la web, noticias y apartados: si eliges fotos de más, se queda con las que caben sin decir nada.** Con 5 fotos en la galería elegí 8 más: guardó 12 y descartó una en silencio. En una noticia con 7 fotos, igual (se queda con 6). (sigue de ayer) Esperaba: «Solo caben 12; he dejado fuera 1».
2. **Año de fundación 2099** se guarda sin avisar. (sigue de ayer)
3. **Coordenadas mal escritas** («hola, mundo», «95.5, 400») en «Dónde estamos»: no dice nada ni mueve el punto. (sigue de ayer)
4. **«Otra web» mal escrita** («mi web») responde «Pega la dirección entera, como https://www.instagram.com/tuclub»: el ejemplo es de Instagram y confunde.
5. **«Los que estén vacíos no salen aunque estén encendidos»** no se cumple del todo: en la web pública sí salen «Próximas salidas abiertas» y «Noticias» vacías, con su recuadro «Todavía no hay…».
6. **Un apartado propio solo con título** (sin texto ni foto) se acepta y en la web sale un titular suelto.
7. **Matrícula**: «esto no es una matrícula larguísima 123456789» se guardó como «ESTONOESU», recortada sin avisar. Y la misma matrícula se puede poner en dos motos.
8. **Mi taller, fechas**: acepta una fecha de 1990 («venció hace 13480 días») y una de 2999 («vence en 11835 meses»); y dos ITV para la misma moto.
9. **Mi taller, cuaderno**: «38000 km» o «180 €» se rechazan («tiene que ser un número, sin letras»); apunté 100 km después de 42.500 y no avisó: «últimos km apuntados: 100».
10. **Mensajes verdes que se quedan pegados**: tras guardar una cosa, el «Guardado…» anterior sigue ahí al hacer otra (en «Radio del club», tras «Quitar la radio», seguía «Guardado: en cada salida saldrá el botón…»). (sigue de ayer)
11. **Mi ficha dice «Presidenta» y debajo «Presidente»**. (sigue de ayer)
12. **El carné dice «Pon tu foto y la de tu moto en Perfil»** aunque la de la moto ya está puesta.
13. **Cuota con fecha ya pasada**: al crearla, el carné de todos pasa en el acto a «Tiene cuotas pendientes».
14. **Al entrar por el enlace abierto o por invitación con una contraseña corta**, el aviso lo da el navegador, no la app (en un móvil en español saldrá en español, pero no con las palabras de Jauría).

## Mejoras propuestas (de más a menos valor para el club)

1. **Poner «¿Seguro?» en lo de M1** y, en la encuesta, un «Volver a abrirla».
2. **Avisar a la junta cuando llega un «Quiero unirme»**: hoy no sale en la campana ni llega correo; hay que acordarse de mirar el panel. Es la puerta de entrada de socios nuevos.
3. **En «Mi taller», un botón «Ya está hecha: poner la del año que viene»** en cada fecha. Hoy, al pasar la ITV, hay que quitar la fecha y crear otra; y la vencida se queda en el inicio hasta que la quitas.
4. **Aceptar «38.000 km» y «180 €»** en el cuaderno (quitar las letras en vez de rechazar).
5. **Decir cuántas fotos se han quedado fuera** al pasarse del tope.
6. **En la web pública, esconder de verdad los apartados vacíos** (o cambiar la frase del editor).
7. **Poder editar un apunte del cuaderno** (ahora se borra y se apunta otro).

---

# 2. JUNTA (Felipe Roca, secretario)

## Lo que más gusta

- **Noticias**: publicar con fotos, fijar, pasar a pública, corregir (queda «Publicada por Felipe Roca · Modificada por Felipe Roca el 28 nov»), y «La ha leído 1 de 8» con el nombre de quien la leyó. Sin sesión, la de socios da «no existe» y la pública se lee bien.
- **Documentos**: el PDF falso y el GPX se rechazan («Ese fichero no vale…»); el de 5 MB avisa antes de subir («pesa 5,0 MB y el tope es 4 MB»); el acta «Solo la junta» no la ve ni la descarga la jefa de ruta (ni por dirección directa); sin sesión manda a «Entrar».
- **Cuotas**: marcar y desmarcar al toque, «Recaudado: 40,50 € de 283,50 €», «Recordar» con el WhatsApp ya escrito, y borrar exige casilla.
- **Comercios amigos**: la web sin «https» se arregla sola, el público sale en la web del club y el de «solo socios» no.
- **Denuncias**: llegan al panel con quién, cuándo y el texto; «Borrar el mensaje», «Ya está resuelta» y «Descartar» funcionan y la lista se vacía. Lo borrado desaparece solo de la pantalla de los demás en unos segundos.
- **Chat de la junta**: la jefa de ruta no ve la pestaña ni recibe sus mensajes aunque pida la dirección a mano.
- **Lo que no le toca no lo ve**: «Web del club» y «Plan del club» no salen en su panel y por dirección directa vuelve al panel. En las fichas de la presidenta y de otro de la junta pone quién puede cambiarlas, sin botones que luego fallen.
- **«Radio del club» con BT Talk**: en cuanto la jefa de ruta marcó «Tengo BT Talk», salió en «Quién la tiene ya» con su teléfono y el fichero de contactos se descargó bien (nombre, mote y móvil con +34).
- **Excel de socios e inscritos**: se abren bien, con punto y coma y tildes correctas.

## Errores

### Medios

**M2. Un miembro de la junta puede meter a cualquiera en la junta y luego no puede deshacerlo.** (sigue de ayer)
Pasos: como junta, ficha de un socio (dir1) → marcar «Junta» → «Guardar rol». No pregunta nada. Al volver a su ficha ya pone «A alguien de la junta solo lo cambia… la presidencia». Tuve que entrar como presidenta para devolverlo a socio.
Esperaba: que solo la presidencia suba a alguien a la junta, o al menos una pregunta con el aviso «después no podrás cambiarlo tú».

**M3. «Retirar sus textos» borra de un toque el mote, la moto y el «sobre mí» de otra persona, sin preguntar y sin poder deshacerlo.**
Pasos: como junta, ficha de dir2 (que además era de la junta) → «Retirar sus textos». Con la ventana de confirmación preparada para decir «no», no salió ninguna: se le borró «Ducati Monster» al instante. El botón también le sale a la junta en la ficha de la presidenta. No salió ningún mensaje de «hecho».
Esperaba: «¿Seguro? Se borra su mote, su moto y su texto» y un aviso de que se ha hecho. (La persona tampoco recibe ningún aviso de que se lo han retirado.)

### Leves

1. **El Excel de cuotas no cuadra con la pantalla**: en pantalla 7 personas (sin la simpatizante), en el Excel 8 (con Inés Bravo como «Pendiente»); y los importes de la cabecera salen «40.5 €» con punto. (sigue de ayer)
2. **Cuota de 0 €** se acepta. (sigue de ayer)
3. **«Recordar» sale también en la fila de uno mismo** y la junta se marca a sí misma como pagada sin que quede dicho quién lo marcó. (sigue de ayer)
4. **En «Documentos» viene marcada «Actas»** de entrada. (sigue de ayer) Además, **el documento se descarga con el nombre del fichero original**, no con el título: mi «Acta de la junta de noviembre» se bajó como «estatutos.pdf».
5. **A quien escribe la noticia le sale como «Sin leer»** en su propio inicio.
6. **Título de noticia larguísimo**: se corta a 140 letras sin avisar.
7. **Al corregir una noticia que ya tiene fotos**, si quitas 2 y añades 3 (serían 7), deja 6 sin decir cuál se ha quedado fuera.
8. **En «Comercios amigos» la junta no ve cuáles son públicos y cuáles solo de socios** hasta que abre cada uno.
9. **La tarjeta «Radio del club» del panel sigue diciendo «Una llamada de WhatsApp…»** aunque esté puesto BT Talk. (sigue de ayer)
10. **La ayuda no encuentra «contraseña olvidada»** (0 respuestas) y con «baja socio» saca una respuesta que no es. (sigue de ayer)
11. **«Editar o borrar la noticia» está al final del todo**, debajo de los comentarios y de «Denunciar».
12. **Bajo cada solicitud se repite la misma frase** («Invitar crea su invitación como aspirante…»); con cinco solicitudes, cinco veces.

## Mejoras propuestas

1. **Que subir a «Junta» sea cosa de la presidencia** (o que pregunte).
2. **Pregunta y aviso en «Retirar sus textos»**, y que a la persona le llegue una nota («La junta ha retirado tu mote…»).
3. **Que el Excel de socios lleve el email**: es lo primero que pide una gestoría o un seguro, y hoy no sale.
4. **Poder cambiar el título, la categoría y quién ve un documento** sin quitarlo y volver a subirlo.
5. **En cuotas, apuntar quién marcó cada pago y cuándo**, y quitar «Recordar» de la fila propia.
6. **Aviso a la junta de solicitudes nuevas** (ver presidenta, mejora 2).
7. **En las encuestas de «elegir varias», enseñar cuántas personas han marcado cada opción** además del tanto por ciento (con 2 votos, «50 % · 50 % · 50 %» despista).

---

# 3. JEFA DE RUTA (Rosa Medina)

## Lo que más gusta

- **Crear una salida es rápido y te deja en «Editar»** para rematarla. Fecha pasada: «Esa fecha ya ha pasado. Revisa el día y el año».
- **El GPX**: uno roto o una foto en su lugar dicen «No hemos encontrado una ruta en ese fichero»; el bueno enseña «Unos 26,8 km» y pone solo el punto de encuentro al principio de la ruta. Si el formulario falla por otra cosa, el cartel y la ruta elegidos no se pierden.
- **La salida terminada se ve completa**: cartel, datos prácticos, mapa, «Cómo llegar» con las tres apps, GPX, enlace a Calimoto, calendario y compartir.
- **Inscripción**: precio con coma, plazas contando acompañantes («No quedan plazas en la inscripción» al pedir +3 con 2 libres), desde fuera exige teléfono o email y rechaza «no tengo». La pantalla de inscritos es de lo mejor de la app: «4 personas (3 inscripciones) · 0/3 pagadas · 0 € de 102 € · camisetas M: 1 · L: 1 · XL: 1».
- **Cancelar pregunta** («A quien estaba apuntado le llega un aviso») y volver a ponerla en pie también; los apuntados y los inscritos se conservan. A la presidenta le llegó el correo «Cancelada: …».
- **Pasar lista y hacer oficial**: «Lista guardada: fueron 5», «no fue» atenuado; en la ruta libre pone «Pasa lista primero: luego podrás hacerla oficial» y después aparece el botón. Los puntos salieron bien en «Tus últimos puntos».
- **La moto del día**: no enseña los votos hasta que votas, «hacen falta 2 votos o más y sin empate», se puede cambiar el voto y quien no fue ve «Votan quienes fueron».
- **Galería**: «6 fotos subidas», y al llegar a 12 «Ya has subido 12 fotos de esta salida. Borra alguna para subir otra». El visor a pantalla completa se cierra con «atrás».
- **El día de la salida** (con ubicación simulada): «Estoy aquí» → «Has llegado a las 15:51. ¡Puntual! +25 puntos»; «Entrar en la radio del club» abre la llamada de WhatsApp; «Tengo un problema en ruta» escribe en las dudas con el enlace al mapa y ofrece WhatsApp y 112; al dejar de compartir la ubicación se borra.
- **Lo que no le toca**: `/junta/web`, `/junta/plan`, `/junta/entrada`, editar apartados, editar noticias, ver invitaciones, la ficha de editar un comercio, el Excel de socios y el de cuotas… todo devuelve al panel, al inicio o «no existe». Su panel solo tiene «Radio del club», «Nueva salida», «Resumen del año» y «Nueva encuesta».
- **El freno del chat**: a los 10 mensajes seguidos, «Vas muy rápido: espera unos segundos» y lo escrito no se pierde.

## Errores

### Medios

**M4. Quien se añade por error al pasar lista ya no se puede quitar.** (pendiente conocido; sigue)
Pasos: salida celebrada → «Pasar lista» → en «¿Vino alguien sin apuntarse?» marcar a Óscar Vidal → «Guardar la lista». Volver a quitarle la marca y guardar. Resultado: Óscar se queda en la salida como «no fue», la salida pasa de 5 a 6 apuntados y el título dice «Quién fue (5 de 6)».
Esperaba: que al desmarcarlo desaparezca, porque nunca se apuntó.

**M5. Alguien de fuera se puede inscribir dos veces con el mismo teléfono.**
Pasos: sin sesión, en la página pública de la salida con inscripción, me inscribí como «Fuera Dos» con el 633 444 555. Sale «¡Inscripción hecha!» al final, pero **el formulario sigue ahí relleno**. Volví a enviarlo igual: lo aceptó. En «Inscritos» salieron dos «Fuera Dos» y una camiseta de más. (Con el mismo email sí lo impide; con el mismo teléfono, no.)
Esperaba: «Ya hay una inscripción con ese teléfono» y que, una vez inscrito, el formulario se cambie por un «Ya estás inscrito».

**M6. Si se cancela una salida con inscripción, a los inscritos de fuera no se les avisa; y si se vuelve a poner en pie, no se avisa a nadie.**
Pasos: cancelar «Ruta de los Filabres» con dos socias y un inscrito de fuera que dejó su email. Llegó correo a la socia apuntada; al de fuera, nada. Al «volver a ponerla en pie», ningún correo: quien recibió «Cancelada» no se entera de que al final sí se hace.
Esperaba: correo al inscrito de fuera (puede haber pagado) y un aviso de «Vuelve a estar en pie» a quienes recibieron la cancelación. Tampoco recibe ningún correo de confirmación al inscribirse.

**M7. Se puede crear una salida para el año 2099 (o 9999) y se manda el correo a todo el club.**
Pasos: «Nueva salida» con fecha 13/12/2099. La acepta, y a todos les llega «Nueva salida: [DIR] Año lejano · domingo, 13 de diciembre», sin año: parece que es dentro de dos semanas. En la lista de salidas también sale «13 DIC» sin año (hay otra de otro probador, del año 9999, que sale como «LUN 6 DIC»).
Esperaba: «Esa fecha queda muy lejos. Revisa el año», como ya se hace con las pasadas.

### Leves

1. **En el móvil, las tallas «XXL» y «3XL» y el botón «Solo» se parten en dos líneas** («XX / L», «3X / L», «Sol / o») en el formulario de inscripción. Y «Teléfono» y «Email» van uno al lado del otro tan estrechos que un email no cabe a la vista.
2. **Dos cuentas de plazas en la misma salida**: «2 apuntados · quedan 10 plazas» (las de la salida) y más abajo «Quedan 1 de 4 plazas» (las de la inscripción). Con inscripción, las primeras sobran y lían. Además «Quedan 1 de 4» debería ser «Queda 1».
3. **Inscripción «hasta» una fecha ya pasada** se guarda con «Ya se pueden inscribir»; y «hasta» después de la propia salida, también. (lo segundo sigue de ayer)
4. **Bajar las plazas de la inscripción por debajo de los ya inscritos** (de 4 a 2 con 4 dentro) se acepta sin avisar.
5. **El enlace a la ruta sin «https://»** («calimoto.com/ruta») lo para el navegador con su propio mensaje; en otros sitios de la app (Instagram, web del comercio) se arregla solo.
6. **En el Excel de inscritos, los socios salen sin moto ni teléfono** (esas columnas solo se rellenan para la gente de fuera).
7. **La página pública de una salida cancelada sigue diciendo «2 apuntados · quedan 10 plazas»**.
8. **En «La moto del día» se puede votar a quien no tiene moto puesta** (sale «Su moto · [nombre]»).
9. **En la galería de la salida pone «Hasta 6 fotos. La primera es la que sale en grande»**: lo segundo es de las noticias y aquí no pinta nada.
10. **Encuesta con «se vota hasta» ya pasado** se publica cerrada y dice «Ya pueden votar». (sigue de ayer)
11. **«Tengo un problema en ruta» manda el aviso al elegir el motivo**, de un toque: un dedo torpe con guantes avisa a todo el grupo de una avería que no hay.
12. **Al entrar por dirección directa a algo que no le toca, vuelve al panel o al inicio sin decir por qué**, y no siempre al mismo sitio (`/junta/web` → panel; `/junta/entrada` → inicio). (sigue de ayer)
13. **En su ficha pone «Jefe de ruta»** aunque sea jefa (igual que «Socio» para las socias en inscritos).
14. **«Añadir a mi calendario», «Avisar por WhatsApp» y «Editar o cancelar la salida»** tienen el mismo aspecto y van seguidos: «Editar o cancelar» merecería estar aparte.

## Mejoras propuestas

1. **Avisos alrededor de la inscripción**: correo de «Estás inscrito» al de fuera con el precio y cómo pagar; aviso si se cancela o se retoma; y, para quien organiza, un «Avisar a los inscritos por WhatsApp».
2. **Decir el total a pagar al inscribirse con acompañantes** («Sois 2: 51 €»): hoy solo se ve el precio por persona.
3. **Quitar de la lista a quien se añadió por error** (M4).
4. **Que la salida con inscripción use solo las plazas de la inscripción** y esconda las otras.
5. **Tope de fecha razonable** (por ejemplo, dos años) al crear salidas, encuestas e inscripciones, y el año a la vista cuando no es el actual.
6. **Un «¿Seguro?» o un «Deshacer» de 5 segundos en «Tengo un problema en ruta».**
7. **En «Pasar lista», un botón «Marcar a todos / a nadie»** para salidas grandes.

---

# Lo que no pude probar y por qué

- **El fondo de los mapas** (calles): esta máquina no llega a OpenStreetMap. Vi puntos, rutas y botones, pero no pude «tocar el mapa» para elegir un sitio ni juzgar cómo queda.
- **WhatsApp, llamadas, Google Maps/Waze, BT Talk, el QR con una cámara, el micrófono (mensajes de voz)**: solo comprobé que los enlaces están bien formados. «Estoy aquí» y la ubicación los probé con una posición simulada, no en un móvil en marcha.
- **Imprimir o guardar en PDF el resumen del año**, y el giro y el brillo del carné con el dedo.
- **El diseño de los correos**: comprobé que salen y a quién (invitación, bienvenida, salida nueva, cancelada, recordatorio del taller), pero no los abrí uno a uno. No probé el recordatorio del día antes ni «Lo que se mueve en tu club».
- **Cambiar la contraseña y «Borrar mi cuenta»**: no lo hice para no dejar una cuenta de la auditoría inservible.
- **Avisar de un problema a la administración**: vi la pantalla, no envié nada.
- **Bloquear y cómo se ve el chat con alguien bloqueado**: bloqueé y desbloqueé desde la ficha (funciona y lo dice), pero no comprobé que sus mensajes dejen de verse.
- **Topes grandes**: 40 comercios, 60 documentos, 10 apartados, 300 imágenes, 300 apuntes del taller.
- **Cambiar el club a grupo y volver** («¿Qué sois?»): no lo toqué para no descolocar al otro probador.
- **Avisos en la pantalla del móvil y número en el icono**: necesitan la app instalada.
- **Nada de los otros clubes** (`auditoria-grupo`, `demo`, `ejemplo-norte`), como se pidió.

# Lo que dejé creado en el club

- **Web del club**: logo y portada de prueba, color turquesa oscuro, lema «[DIR] Rodar sin prisa, llegar con hambre», botón «Ven a rodar con nosotros», sede «[DIR] Bar La Curva, Níjar» con su punto, contacto y redes inventados, meta de 20.000 km, 10 fotos en la galería (apartado «Galería» apagado), «Dónde estamos» subido dos puestos, y dos apartados: «[DIR] Nuestra historia» y «[DIR] Cómo hacerse socio».
- **Radio del club**: un enlace de WhatsApp inventado. **Entrada con enlace**: cerrada.
- **Personas**: `dir1@prueba.test` (socio, «[DIR] Uno Conemail»), `dir4@prueba.test` (socio, «[DIR] Quique Enlace») y `dir2@prueba.test` (dejó el club; era junta). Una invitación sin usar («[DIR] Sol Invitar») y una solicitud pendiente («[DIR] Sol Yasocia»).
- **Noticias**: «[DIR] Cena de Navidad el 19 de diciembre» (socios, 6 fotos) y «[DIR] Nueva equipación del club…» (pública).
- **Salidas**: «[DIR] Ruta de los Filabres» (13/12, abierta, con cartel, ruta e inscripción de 25,50 €; inscritos Rosa +1, Carmen, «[DIR] Fuera Bien» y «[DIR] Fuera Dos»); «[DIR] Vuelta al Cabo» (27/11, lista pasada, 12 fotos, votos de moto del día); «[DIR] Libre de Uno a Rodalquilar» (26/11, hecha oficial); «[DIR] Salida en marcha» (28/11, con una llegada y un aviso de avería en sus dudas).
- **Encuesta** «[DIR] ¿Qué día os viene mejor para la cena?» (cerrada). **Cuota** «[DIR] Cuota 2027» (40,50 €, Felipe pagada). **Documentos** «[DIR] Estatutos del club» y «[DIR] Acta de la junta de noviembre» (solo junta). **Comercios** «[DIR] Motos Paco» (público) y «[DIR] Bar La Curva (solo socios)».
- **Chat**: unos 12 mensajes «[DIR]» en el general y 2 en el de la junta.
- **Perfiles**: Carmen con 3 motos (BMW con matrícula 1234BCD y foto, Montesa, KTM), 4 fechas y 2 apuntes en «Mi taller»; Rosa con mote «La Brújula», fotos, teléfono, contacto de emergencia y «Tengo BT Talk».
- **Puntos**: Rosa, Felipe, Carmen y dir1 tienen puntos de las salidas que moví al pasado.
