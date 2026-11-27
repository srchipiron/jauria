# Auditoría del club «Motoclub Sierra Alhamilla (prueba)» — jefa de ruta, socio, aspirante y simpatizante

- Fecha: noche del 27 al 28/11/2026 · Versión probada: v0.46.0 en `http://localhost:3002/c/auditoria-club`
- Cómo: recorridos automáticos con un navegador en tamaño móvil (390×844), con ubicación y micrófono de mentira, y una pasada en ordenador (1440×900).
- Capturas: `/tmp/claude-0/aud/capturas/club-socios/` (los nombres de fichero que cito están ahí, acabados en `.png`).
- «U» en las direcciones = `http://localhost:3002/c/auditoria-club`.
- Resumen rápido: **no he encontrado ningún fallo grave** (nada se rompe, nadie ve lo que no debe, nadie puede hacer lo que no le toca). Sí hay una docena de fallos medios y menores, casi todos de «falta una confirmación», «un rótulo equivocado» o «texto muy largo que se sale».

---

## 1. Jefa de ruta (Inés Molero, `ruta@auditoria.test`)

### Lo que me gusta
- **Crear una salida es rápido y lleva de la mano**: se pone lo básico y pasa sola a la pantalla de mapa, ruta y cartel. El doble toque en «Crear la salida» crea una sola (no duplica).
- **El GPX funciona muy bien**: lo lee al momento, dice «auditoria.gpx · Unos 27,1 km», y un fichero que no es GPX da un mensaje claro («No hemos encontrado una ruta en ese fichero…»). Luego se descarga bien desde la salida y «Añadir a mi calendario» genera el evento correcto.
- **La salida en directo**: «Estoy aquí» lejos del punto dice a cuánto estás; en el punto dice «Has llegado a las 23:57. ¡Puntual! +25 puntos». La ubicación se ve entre dos móviles en unos segundos, con la lista «ahora mismo», y al dejar de compartir desaparece para el otro.
- **«Tengo un problema en ruta»** está muy bien resuelto: 6 botones grandes, escribe solo en las dudas con el enlace al mapa y ofrece WhatsApp y 112 (captura `ruta-17-problema`, `ruta-18-problema-enviado`).
- **Radio de la ruta**: mantener pulsado y soltar manda el mensaje, y al otro móvil le aparece en segundos. El botón de la radio del club (WhatsApp) y el bloque de BT Talk salen en la salida nada más guardarlos (`ruta-54-boton-radio-club`, `ruta-55-boton-bttalk`). El enlace que no es de WhatsApp/Zello/etc. se rechaza con buen mensaje.
- **Pasar lista** es claro: «Lista guardada: fueron 3», «Rosa Gil · no fue» atenuado, y se corrige sin problema.
- **Galería y visor nuevo de fotos**: subir 3 fotos a la vez va bien (el doble toque no las duplica), un fichero que no es foto se rechaza con mensaje. El visor a pantalla completa enseña «1 / 3», se desliza, cierra con la X, con «atrás» del móvil y con Escape, y no deja la pantalla bloqueada (`ruta-45-visor-1`, `ruta-46-visor-2`).
- **Una salida ya celebrada está bien protegida**: no deja cambiar la fecha ni cancelarla y lo explica («Una salida que ya ha empezado no se cancela ni se borra: los puntos de quien fue dependen de ella…»).
- **Privacidad correcta**: ve el teléfono y el contacto de emergencia del socio aunque él no lo enseñe a los demás (`ruta-60-ficha-oscar-telefono`); en cambio no puede sacar el Excel de socios ni de cuotas, ni entrar en «Web del club», «Plan» o «Entrada con enlace».
- **Inscripciones**: precio «abc» se rechaza, las plazas cuentan acompañantes, la lista de inscritos da cifras, camisetas, «Sin pagar / ✓ Pagada» de un toque y el Excel.

### Errores

**Medios**

1. **«Cancelar la salida» actúa con un solo toque, sin preguntar.**
   Pasos: U`/salidas/<id>/editar` → bajar a «¿Se suspende?» → tocar «Cancelar la salida».
   Pasa: se cancela al instante (y a los apuntados les llega aviso y correo). Esperaba: «¿Seguro? Se avisará a los N apuntados». Lo mismo con «Volver a ponerla en pie». Está pegado a «Guardar la inscripción» y a «Borrar la salida» (que sí pide casilla), así que un dedo torpe la cancela. Captura: `ruta-27-cancelada`.

2. **Quien se añade por error al pasar lista ya no se puede quitar.**
   Pasos: U`/salidas/5a000000-0000-4000-8000-000000000003` → «Pasar lista» → marcar a «Hugo Varela» en «¿Vino alguien sin apuntarse?» → Guardar → desmarcarlo → Guardar.
   Pasa: Hugo se queda para siempre en la salida como «Hugo Varela · no fue», el contador pasa a «Quién fue (4 de 5)» y «5 apuntados», y a Hugo le sale «Estabas apuntado». Esperaba: que al desmarcar a alguien que nunca se apuntó desaparezca. **Lo he dejado así en los datos de prueba.** Captura: `ruta-42-lista-vacia`.

3. **Radio: un toque muy rápido deja la grabación «enganchada».** (lo reproduje con el toque instantáneo del robot; en un móvil real dependerá de lo que tarde el micrófono en arrancar, sobre todo con intercomunicador: **duda razonable**).
   Pasos: salida de hoy → «Encender la radio» → un toque seco al botón grande.
   Pasa: se queda en «Grabando… suelta para mandar» aunque ya has soltado; el segundo toque no manda, solo cambia a «Grabando… toca para mandar»; hace falta un tercero. Con un toque de 60 milésimas o manteniendo pulsado, va bien. Captura: `ruta-14-radio-grabando`. Dirección: U`/salidas/5a000000-0000-4000-8000-000000000002`.

4. **En la lista de inscritos y en su Excel el socio sale con el mote y sin teléfono ni moto.**
   Pasos: como socio con mote, inscribirse en una salida con inscripción; como jefa, U`/salidas/<id>/inscritos` → «Sacar la lista a Excel».
   Pasa: fila «El Rayo ⚡;1;Sí;;;;;XL;Sí;…»: ni nombre real, ni teléfono (lo tiene puesto), ni moto. Esperaba: para cobrar y organizar, nombre y apellidos, y el teléfono que la jefa ya puede ver en su ficha. Además el campo «Nombre y apellidos» de la inscripción viene relleno con el mote. Captura: `ruta-70-inscritos`.

**Menores**

5. **Borrar una foto de la galería no pide confirmación** (papelera pequeña encima de cada foto; un toque y se borra). U`/salidas/5a000000-…0003`. Captura: `ruta-44-galeria`.
6. **Se puede guardar la lista con cero asistentes** («Lista guardada: fueron 0») sin aviso: todos pierden los puntos de esa salida de un toque. Propongo confirmar cuando se desmarca a todos.
7. **El enlace de «Detalles» no se puede tocar dentro de la app**, pero sí en la página pública de la misma salida (ahí sale «example.com» como enlace). Capturas: `ruta-24-salida-creada` frente a `ruta-26-salida-publica-anon`.
8. **Un título con una ristra larga sin espacios se sale de la pantalla** (probé 30 «!» seguidas): se corta por la derecha en la salida y en la página pública. Poco probable en la vida real. Capturas: `ruta-24-salida-creada`, `ruta-26-salida-publica-anon`.
9. **En «Editar» una ruta libre de un socio sale la casilla «Salida abierta»**, pero marcarla no hace nada (sigue «Solo socios», bien) y no lo explica. En «Proponer» ya no sale; falta quitarla aquí.
10. **Tras publicar una encuesta, el formulario se queda con los huecos de opciones que se añadieron** (12 huecos vacíos). Captura: `ruta-53-encuesta-creada`.
11. **Textos sueltos**: «te faltan unos 403245 m» (mejor «403 km») en «Estoy aquí» (`ruta-11-estoy-aqui-lejos`); con BT Talk guardado el desplegable dice «¿No estás en la llamada? Mensajes de voz» (no hay llamada); bajo «Añadir fotos» de la galería pone «La primera es la que sale en grande» (en la galería no hay foto grande); tras votar la moto del día sigue a la vista el mensaje viejo «Lista guardada: fueron 3»; en la ficha de la presidenta sale «Presidenta» y debajo «Presidente», y en la de la jefa «Jefa de ruta / Jefe de ruta».
12. **Los mensajes de voz en «Dudas» enseñan «0:00 / 0:00»** en el reproductor (no dice lo que duran, aunque la radio sí: «2 s»). Captura: `socio-30-salida-hoy-directo`.
13. **La jefa no puede inscribirse en su propia salida si no ha puesto el tipo de su moto**, y el formulario entero se enseña igualmente: solo al pulsar «Inscribirme» dice «Esta salida es solo para ciertos tipos de moto». Mejor avisar arriba, antes de rellenar. Captura: `ruta-30-inscripcion-form`.
14. En la cabecera del móvil el nombre se corta a «Inés …» para dejar sitio a la etiqueta «Jefa de ruta» (con «Simpatizante» queda «Mar…»).

### Mejoras que propongo (de más a menos valor)
1. Confirmación antes de cancelar (diciendo a cuántos se avisa) y antes de borrar una foto.
2. En «Pasar lista», poder quitar del todo a quien se añadió por error.
3. En inscritos y Excel: nombre real (y mote entre paréntesis), teléfono y moto de los socios.
4. Radio: que un toque corto siempre sea «manos libres» aunque el micrófono tarde en arrancar.
5. Un botón «Duplicar salida» (las rutas se repiten) y que al crearla quien la organiza quede apuntada si quiere.
6. En la pantalla «Editar», separar más «Cancelar» y «Borrar» del resto (hoy es una página muy larga con cuatro botones de guardar distintos).

### Lo que no he podido probar y por qué
- **«Hacer oficial» una ruta libre**: exige que la ruta ya se haya celebrado y con la lista pasada, y la app (bien) no deja crear salidas en el pasado. Solo he comprobado que en una libre futura el botón no sale y que la jefa puede editarla y cancelarla.
- **El mapa con calles**: este equipo no tiene salida a internet para las teselas de OpenStreetMap; he visto el punto, la ruta y las personas sobre fondo gris, no el mapa real.
- **Sonido real de la radio, llamada de WhatsApp y abrir BT Talk**: no hay móvil de verdad; el botón «Abrir BT Talk» de Android no me ha salido (el navegador de prueba no se presenta como Android), solo el texto para iPhone.
- **Correos** de salida nueva/cancelada: no he abierto el buzón de pruebas.
- **Inscripción de alguien de fuera** desde la web pública: no entraba en mis papeles.

---

## 2. Socio (Óscar Peña, `socio@auditoria.test`; Rosa Gil como «la otra persona»)

### Lo que me gusta
- **El inicio se entiende de un vistazo**: próxima salida con «Hoy / Vas», rango con barra, rival («Te faltan 191 puntos para adelantar a Inés Molero»), retos, meta del club, tu voto y accesos. En el móvil el orden es el bueno (`socio-01-inicio`) y en ordenador las dos columnas quedan muy bien (`pc-01-inicio`).
- **Apuntarse, borrarse y «me interesa»** responden al momento y el doble toque no hace nada raro. «Les interesa (1)» aparece y desaparece bien.
- **Proponer una ruta libre** lo explica perfecto antes de crearla (no oficial, no da puntos salvo…), y luego se ve con la insignia «Libre · no oficial» y su aviso. No sale en la web pública ni en «Rutas abiertas» (comprobado sin sesión: «no existe»).
- **Chat**: no deja mandar vacío, los mensajes larguísimos y las palabras sin espacios se parten bien, el HTML se enseña como texto (nada se ejecuta), y la ráfaga de mensajes se frena con «Vas muy rápido: espera unos segundos…» (`socio-21-chat-rafaga`).
- **Bloquear** funciona de verdad: el mensaje de Rosa desaparece del chat al bloquearla y vuelve al desbloquear.
- **Noticias**: «Lo he leído» cambia a «Ya la has leído» y quita «Sin leer» en el inicio; los comentarios van bien.
- **Moto del día**: votar, cambiar el voto y ver «Tu voto · 2 votos» y la ganadora, todo al momento. La Manada me subió de 100 a 185 (reto de votar + foto) y el historial lo cuadra.
- **Perfil**: nombre vacío rechazado, fotos subidas (cara y moto), mote aplicado en todas partes, «Tengo BT Talk» llega a la pantalla de la jefa con el teléfono y al fichero de contactos.
- **Cambiar la contraseña**: actual equivocada → «La contraseña actual no es esa»; no coinciden → mensaje claro; cambio y vuelta atrás correctos y sigo dentro.
- **El teléfono oculto es oculto**: Rosa (socia) y el aspirante no lo ven; la jefa sí.
- **Avisos**: «Darlo todo por visto» deja «Estás al día» y la campana sin número; las preferencias de la app y del correo se guardan y siguen ahí al volver.
- **Puertas cerradas**: `/junta`, `/junta/web`, `/junta/radio`, `/junta/plan`, `/junta/entrada`, editar salidas ajenas → vuelta al inicio o a la salida; Excel de socios/cuotas/inscritos y contactos de BT Talk → «no existe»; `/admin` → «no existe»; otros clubes (`/c/demo/inicio`, `/c/auditoria-grupo/chat`) → su web pública; el chat de junta devuelve vacío.
- **Carné, documentos y resumen del año** funcionan; el PDF de «Estatutos» se abre; el carné público con un código inventado no enseña nada.
- **«Dejar el club»** (solo mirado): pide casilla y el servidor la exige («Marca la casilla para confirmar que te vas»).

### Errores

**Medios**

1. **El teléfono admite cualquier texto.**
   Pasos: U`/perfil` → «Tu teléfono» = «no es un teléfono» → Guardar.
   Pasa: «Perfil guardado». Esperaba: aviso. Ese dato alimenta «Llamar», WhatsApp, el recordatorio de cuotas y los contactos de BT Talk.

2. **Un texto largo sin espacios en «Sobre ti» rompe la ficha en el móvil**: la página se ensancha unas 5 pantallas y el menú de abajo se descoloca.
   Pasos: U`/perfil` → «Sobre ti» con 400 letras seguidas → Guardar → «Ver mi ficha como la ven los demás».
   Captura: `socio-51-mi-ficha` (la primera versión; luego lo dejé normal). Lo mismo, más leve, en las **tarjetas de noticias del inicio**: una palabra larguísima se corta por el borde (`socio-01-inicio`, `pc-01-inicio`). En el chat esto está bien resuelto; falta aplicarlo aquí.

**Menores**

3. **Se puede denunciar el mismo mensaje varias veces** y, tras denunciar, la banderita sigue igual (no queda «ya denunciado»). Al denunciar una foto de la galería no vi ningún mensaje de confirmación (**duda**: puede que salga y se vaya rápido). U`/chat`, captura `socio-23-denunciado`.
4. **Borrar un mensaje propio no pregunta** (un toque en la papelera pequeña). Aceptable en un chat, pero la papelera está pegada a la hora.
5. **Puesto distinto en inicio y en La Manada cuando hay empate**: con Óscar y Felipe a 100 puntos, el inicio decía «VAS 3º» y La Manada «VAS 4º» en el mismo minuto (`socio-01-inicio` frente a lo que leí en U`/ranking`). Al deshacerse el empate coincidían. **Duda** sobre si entre medias cambió algún dato.
6. **Singulares**: «Te faltan 1 puntos para adelantar a Felipe Sanz», «1 mes seguidos».
7. **En mi carné pone «Tiene cuotas pendientes»** (en tercera persona; es mi carné: «Tienes…» o «Cuotas pendientes»). Captura `socio-55-carne-dorso`.
8. **La ayuda ofrece «Ir al plan del club» a quien no puede entrar** (socio, aspirante, simpatizante): el botón devuelve al inicio sin decir nada. U`/ayuda`.
9. **Inscripción**: con 1 plaza libre y pidiendo +1, el mensaje es «No quedan plazas en la inscripción» (mejor «Solo queda 1 plaza»). Captura `socio2-02-inscripcion-error`. Los redondeles de XXL y 3XL son más pequeños que los demás (`ruta-30-inscripcion-form`).
10. **«Denunciar esta salida» sale en sitios raros**: entre «La moto del día» y las fotos en una salida celebrada, y por debajo del pie de página en el ordenador (`pc-03-salida`).
11. **Bloquear a una mujer**: «Lo tienes bloqueado», «Si lo bloqueas…» (Rosa). Detalle.

### Mejoras que propongo
1. Partir las palabras largas en ficha, noticias, títulos de salida y encuestas, igual que ya hace el chat.
2. Validar el teléfono (9 cifras o con prefijo) y avisar de que sin él BT Talk y «Recordar cuota» no funcionan.
3. Tras denunciar: dejar la banderita marcada («Denunciado») y no admitir otra del mismo.
4. En la ruta libre recién propuesta, ofrecer «Apuntarme yo» (ahora nace con 0 apuntados, que queda raro).
5. En el aviso de inscripción, decir cuántas plazas quedan y avisar del tipo de moto antes de rellenar.
6. En el desempate de la liga, usar el mismo criterio en inicio y en La Manada (y decir «empatado con…»).

### Lo que no he podido probar y por qué
- **Confirmar «Dejar el club» y «Borrar mi cuenta»**: por indicación, solo miré.
- **El brillo del carné al inclinar el móvil y el QR escaneado**: no hay móvil real; no pude sacar el enlace del QR de la pantalla (va dibujado), así que la página pública del carné solo la probé con un código inventado (responde bien: no enseña nada).
- **«Trae a un amigo» de principio a fin** (que el amigo pida entrar, lo inviten y den los 200 puntos): necesita a la junta, que la lleva otro probador.
- **Avisos en la pantalla del móvil y número en el icono**: el navegador de prueba los tiene bloqueados (la app lo dice bien).
- **Documentos «solo junta»**: en el club solo había un documento para socios; no pude comprobar que uno de junta quede oculto.
- **Comprobar los correos** (bienvenida, salida nueva): no abrí el buzón.

---

## 3. Aspirante (Hugo Varela, `aspirante@auditoria.test`)

### Lo que me gusta
- Ve y hace lo que parece razonable para alguien «a prueba»: inicio completo, salidas (también las de solo socios y las libres), apuntarse y borrarse, chat, directorio, La Manada, encuestas (vota), noticias de socios y comentarios, carné «de aspirante», documentos de socios y comercios.
- **Lo que no puede está escondido, no roto**: no tiene «Proponer una ruta libre» (y la dirección directa le devuelve a Salidas), no tiene «Junta», no puede crear encuestas y **se lo explican**: «Tú no puedes crear encuestas en este club… pídeselo por el chat».
- En una salida celebrada a la que no fue: «Votan quienes fueron a la salida» y «Las fotos las suben quienes fueron» — claro.
- **No ve teléfonos** (ni el del socio que lo tiene oculto) ni contactos de emergencia; el Excel de socios y el chat de junta, cerrados.

### Errores
**Medio (más bien decisión pendiente, ya apuntada en vuestras notas)**
1. **Un aspirante que se apunta a la salida en marcha ve al momento dónde está cada uno.**
   Pasos: como aspirante, U`/salidas/5a000000-0000-4000-8000-000000000002` → «Me apunto».
   Pasa: aparece el mapa en directo con «Inés Molero · hace 18 min», la radio y «Estoy aquí». Se puede apuntar, mirar y borrarse en un minuto. Funciona como está escrito («la ven quienes van»), pero conviene decidir si un aspirante (o cualquiera) debe ver posiciones nada más apuntarse a una salida ya empezada. Captura: `aspi-20-salida-hoy-apuntado`.

**Menores**
2. **Al aspirante le salen cuotas** («Cuota 2027 · 50,00 €», «Cuota vencida 2026») y «1 pendiente» en el inicio. Si los aspirantes no pagan, sobra (**duda de producto**; las cuotas las creó el otro probador). Captura `aspi-10-cuotas`.
3. Tiene «Trae a un amigo (te llevas 200 puntos)» y «+100 puntos» como un socio; correcto si los aspirantes puntúan, que parece que sí.
4. Quedó en la salida celebrada como «Hugo Varela (tú) · no fue · Estabas apuntado» por mi prueba de pasar lista (error 2 de la jefa): para él es desconcertante porque nunca se apuntó.

### Mejoras que propongo
1. Una línea en su inicio o perfil que diga qué es ser aspirante y qué le falta para ser socio (hoy no se nota la diferencia salvo en la etiqueta).
2. Decidir y escribir la regla de ubicación para aspirantes y para quien se apunta con la salida ya empezada.

### Lo que no he podido probar y por qué
- Si un documento marcado «solo junta» se le oculta (no había ninguno).
- El paso de aspirante a socio (lo hace la junta).

---

## 4. Simpatizante (Marta Luján, `simpatizante@auditoria.test`)

### Lo que me gusta
- **Ve lo mismo que la web pública y poco más, como está decidido**: menú de 3 botones (Inicio, Salidas, Perfil), solo noticias públicas y salidas abiertas.
- **Lo prohibido se explica en español claro**: «El chat del club es solo para los socios», «La lista de socios solo la ven los socios del club», «La Manada es para la gente del club», «Las encuestas son para la gente del club», y en la salida: «Con tu papel en el club no puedes apuntarte desde la app. Habla con la junta» y «La lista de quién va solo la ven los socios».
- **No se escapa nada**: salidas de solo socios, la ruta libre, la noticia de socios, fichas de socios, resumen del año y el documento → «no existe»; chat, dudas y ubicaciones devuelven vacío; en la salida abierta no se le enseña ni quién organiza.

### Errores
**Medio**
1. **En su inicio, la próxima salida (oficial y abierta) lleva la etiqueta «Libre · no oficial».**
   Pasos: entrar como simpatizante → U`/inicio`.
   Pasa: «Ruta al Cabo de Gata» sale con «Libre · no oficial»; a los socios esa misma salida les sale como oficial y, dentro, «Abierta». Esperaba «Abierta». Le dice a alguien de fuera que el club no organiza una salida que sí organiza. Captura: `simp-01-inicio`.

**Menores**
2. **Tiene cuotas y su carné dice «Tiene cuotas pendientes»**, cuando vuestras notas dicen que las cuotas no cuentan a los simpatizantes. Sale además el acceso «Cuotas» en su inicio. **Duda**: puede venir de cómo creó la cuota el otro probador. Capturas `simp-10-carne`, `simp-10-cuotas`.
3. **Sus avisos dicen «Salida nueva: ¿te apuntas?»** y no puede apuntarse. Mejor «Salida nueva abierta».
4. **Su carné enseña «RANGO · Cachorro»** aunque La Manada no es para ella.
5. Las páginas privadas a las que llega por un enlace (por ejemplo una salida de socios que le pasen por WhatsApp) dan el «Por aquí no hay carretera» genérico; sería más amable «Esto es solo para socios del club».
6. La ayuda le enseña las 58 preguntas, casi todas de cosas que no puede usar (rangos, plan del club…).

### Mejoras que propongo
1. Arreglar la etiqueta de la próxima salida (es lo primero que ve).
2. Un cartel en su inicio: «Eres simpatizante: ves lo público del club. Para apuntarte a salidas, habla con la junta» (con botón de WhatsApp o correo del club, que ya están en la web).
3. Quitarle cuotas y rango del carné, y adaptar el texto de los avisos.
4. Mensaje propio de «solo para socios» en vez del «no existe» cuando la página existe pero no es para ella.

### Lo que no he podido probar y por qué
- La inscripción a un evento abierto como simpatizante (la salida con inscripción era solo para motos Trail y Naked y ella no tiene moto apuntada).
- Recibir correos como simpatizante.

---

## Otras comprobaciones comunes
- **Formularios vacíos o inválidos**: los campos obligatorios los para el propio móvil; fecha pasada → «Esa fecha ya ha pasado. Revisa el día y el año»; opción repetida en encuesta → «Esa opción ya está en la encuesta»; votar sin elegir → «Elige una opción».
- **Emojis y HTML**: se guardan y se enseñan bien en títulos, chat, mote, encuestas, inscripción y Excel; `<script>` y `<b>` salen como texto, nunca se ejecutan.
- **Doble toque** en crear salida, publicar encuesta, subir fotos, apuntarse, inscribirse y guardar perfil: nunca duplicó nada.
- **«Atrás» del navegador** tras apuntarse o inscribirse: vuelve a la pantalla anterior sin repetir la acción; en el visor de fotos, cierra el visor.
- **Ordenador (1440×900)**: inicio, salidas, salida, salida de hoy, celebrada y La Manada sin desbordes; el visor enseña flechas (`pc-01-inicio` … `pc-07-visor`).
- **Ojo, cosa del entorno**: a mitad de la prueba alguien encendió «En boxes» un par de minutos (todas las pantallas daban «Estamos en boxes»); volvió solo.

## Lo que he dejado cambiado en los datos de prueba
- Salidas nuevas: «AUD Ruta de la jefa por la Alpujarra 🏍️» (6 dic, abierta, con inscripción, 1 inscrito pagado) y «AUD libre: café en Cabo de Gata ☕» (29 nov, libre).
- Salida celebrada: lista pasada (Hugo como «no fue»), 3 fotos, votos de moto del día. Salida de hoy: llegada de Inés, mensajes de voz y aviso de pinchazo en las dudas.
- Radio del club: guardado BT Talk, grupo «Sierra Alhamilla».
- Perfil de Óscar: mote «El Rayo ⚡», tipo Naked, teléfono 611 222 333 (oculto), BT Talk, contacto de emergencia y fotos. Su contraseña vuelve a ser la común.
- Una encuesta («¿Dónde comemos el día 6?»), mensajes en el chat, un comentario, un aviso a la administración («AUD prueba de aviso…») y tres denuncias (dos del mismo mensaje de Rosa y una foto).
