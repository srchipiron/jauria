# Auditoría del club como PRESIDENTA y como JUNTA

Club probado: `http://localhost:3002/c/auditoria-club` («Motoclub Sierra Alhamilla (prueba)»), versión v0.46.0, madrugada del 27 al 28/11/2026.
Cuentas: `presi@auditoria.test` (Carmen Robles) y `junta@auditoria.test` (Felipe Sanz, secretario).
Cómo: con un navegador automático a tamaño de móvil (390×844) y una pasada a tamaño de ordenador (1440×900). Capturas en `/tmp/claude-0/aud/capturas/club-junta/` (las de presidenta empiezan por `p-`, las de junta por `j-`, las de ordenador por `d-`, y `anon-` son vistas sin sesión).

## Avisos importantes antes de leer

- **Di de baja a `socio2@auditoria.test` (Rosa Gil) y la volví a meter** con una invitación personal. Volvió como socia y con su fecha de alta original, pero la baja le borró el apunte a la «Salida de hoy»; la volví a apuntar yo entrando con su cuenta. También le cambié el rol varias veces (jefa de ruta, presidenta, junta) y la dejé otra vez como **socia sin cargo**.
- **Borré sin querer tres mensajes de otros probadores en el chat general** (uno de Óscar «Hola a todos…», uno de Rosa «Mensaje de Rosa para denunciar» y uno de Hugo «Hola, soy Hugo»). Fue un fallo de mi guion al limpiar mis propios mensajes: como presidenta el botón de borrar sale en todos y no pide confirmación. Volví a escribir el de Rosa con su cuenta; los de Óscar y Hugo no los repuse. (De ahí sale una mejora: ver el error 9 de presidenta.)
- La radio del club estaba puesta por otro probador como BT Talk, grupo «Sierra Alhamilla». La cambié a WhatsApp, la quité y la **dejé otra vez como BT Talk «Sierra Alhamilla»**, pero la nota de «cómo entrar», si la había, se ha perdido.
- Durante la prueba otro probador encendió «En boxes» dos veces; lo que falló por eso lo repetí después.
- Cosas mías que quedan en el club: logo, portada, color azul, textos y sede en «Web del club»; 3 fotos en la galería de la web; noticia «Cena de Navidad del club (corregida)»; salida «Ruta de la auditoría a Mojácar» (13 dic, con inscripción, yo inscrita y pagada); cuotas «Cuota 2027» y «Cuota vencida 2026»; documentos «Estatutos del club», «estatutos» (solo junta) y «Grande 3.5»; comercio «Motos Almería Racing»; perfil de Carmen con mote «La Jefa», fotos y teléfono. La contraseña de la presidenta la cambié dos veces y **la dejé como estaba** (comprobado entrando de nuevo).

---

# 1. PRESIDENTA (presi@auditoria.test)

## Lo que me gusta

- **«Pon en marcha tu club»** es clarísimo: seis pasos, barra de avance, cada paso lleva donde se hace, y al completar los seis desaparece solo (comprobado: pasó de 3/6 a desaparecer). `p-inicio.png`
- **El doble clic no duplica nada.** Probé doble pulsación en publicar noticia, crear salida, crear invitación, añadir apartado, añadir comercio, publicar encuesta, inscribirme, marcar cuota pagada y enviar en el chat: siempre salió una sola cosa.
- **Las cosas que no se pueden deshacer piden casilla** («Sí, quiero borrarla para siempre») en noticia, apartado, salida, cuota, documento, comercio, baja de socio e inscripción. Y el mensaje si se te olvida es claro: «Marca la casilla para confirmar».
- **La invitación**: pantalla con WhatsApp, correo, copiar y QR, muy fácil. Si invitas dos veces al mismo email te lo dice y te manda a «Invitaciones sin usar». Anulada, a la persona le sale «Esta invitación ya no sirve», bien explicado. `p-invitacion.png`, `anon-unirse-anulada.png`
- **La entrada con enlace** funciona entera: abrir, cambiar (el enlace viejo deja de valer al momento) y cerrar. A quien fue dado de baja le dice «Ya estuviste aquí. Para volver, pide que te manden una invitación personal». `p-entrada-abierta.png`, `socio2-enlace-rechazado.png`
- **La baja y la vuelta** están bien pensadas: quien está de baja y entra ve «Tu cuenta no está ahora en ningún club ni grupo. Si te invitan…»; al volver conserva sus puntos y su fecha de alta. `socio2-de-baja-entra.png`
- **Inscripciones**: plazas contando acompañantes («No quedan plazas en la inscripción» al pedir +3 con 2 plazas), la pantalla de inscritos con cifras, camisetas por talla, pagos y Excel. Desde fuera, con todo lleno, sale «No quedan plazas». `p-inscritos-pagada.png`, `anon-salida-inscripcion.png`
- **Los mensajes de error están en español llano** casi siempre: «Esa fecha ya ha pasado. Revisa el día y el año», «El importe no parece correcto», «Ese fichero no vale: sube un PDF, una foto…», «La contraseña actual no es esa», «Vas muy rápido: espera unos segundos…».
- **Privacidad bien cuidada**: una noticia solo de socios, abierta sin sesión, da «no existe»; lo escrito con `<script>` o `<b>` sale como texto, no se ejecuta; el enlace de la radio solo admite direcciones de verdad de WhatsApp, Zello, etc. (probé una falsa `call.whatsapp.com.evil.com` y la rechazó).
- **La web pública** queda resultona con logo, portada, color, galería, sede con botones para llegar y contacto. El orden de apartados y «Volver al orden de siempre» funcionan. `p-publica.png`
- **Cuotas**: «Recordar» abre WhatsApp con el texto ya escrito y el teléfono del socio si lo tiene; el carné cambia a «Tiene cuotas pendientes».
- **En el ordenador** el inicio, el panel de la junta y la salida se ven ordenados, en dos columnas, sin desbordes. `d-p-inicio.png`, `d-p-junta.png`, `d-p-salida.png`

## Errores

### Graves
No he encontrado ninguno que rompa la app o enseñe datos a quien no debe.

### Medios

1. **Una solicitud «Quiero unirme» con una palabra larguísima rompe el panel de la junta en el móvil.**
   Pasos: sin sesión, en la web del club, mandar «Quiero unirme» con un nombre o mensaje de cientos de letras sin espacios (lo hizo otro probador). Entrar como presidenta en `/c/auditoria-club/junta`.
   Pasó: la pantalla entera se ensancha (medí 16.257 puntos de ancho en vez de 390) y se puede arrastrar de lado; el nombre se sale de la tarjeta. Esperado: que el texto se parta dentro de la tarjeta. Como eso lo puede mandar cualquiera sin cuenta, es una forma fácil de fastidiar a una junta. Captura: `p-solicitudes.png`.

2. **Subir un documento de más de 4 MB da «ALGO HA FALLADO. No es cosa tuya».**
   Pasos: `/c/auditoria-club/documentos` → elegir un PDF de 4,2 MB (o 5 MB) → «Subir el documento».
   Pasó: pantalla de error general «Algo ha fallado. No es cosa tuya. Prueba otra vez» (y sí es cosa del fichero: reintentar falla igual). Esperado: «El fichero pesa más de 4 MB», a ser posible al elegirlo. Con 3,5 MB sube bien. Capturas: `p-doc-4.2mb.png`, `p-doc-5mb.png`.

3. **Instagram (y «Otra web») guardan enlaces rotos sin avisar.**
   Pasos: `/junta/web` → en Instagram escribir `@sierraalhamilla` o `sierraalhamilla` (lo que escribiría cualquiera) → Guardar.
   Pasó: dice «Guardado» y lo convierte en `https://@sierraalhamilla` / `https://sierraalhamilla`, que en la web pública es un botón «Instagram» que no lleva a ningún sitio. Igual en «Otra web»: `javascript:alert(1)` queda como `https://javascript:alert(1)` y `ftp://cosa` como `https://ftp://cosa` (no es peligroso, pero es basura). Esperado: con `@nombre` o `nombre`, montar `https://instagram.com/nombre`; con algo que no es una dirección, avisar. Captura: `p-web-sede.png` (se ve `https://@sierraalhamilla`).

4. **Se puede invitar a alguien que ya es socio, y le llega el correo de invitación.**
   Pasos: `/junta` → «Invitar a un socio» → nombre «Óscar», email `socio@auditoria.test` (ya es socio activo) → «Crear invitación».
   Pasó: la crea sin avisar y manda el correo «Carmen Robles te invita a…» (lo vi en el buzón de pruebas). Esperado: «Esa persona ya está en el club». La anulé después.

5. **«Cancelar la salida» actúa con un solo toque, sin confirmación**, y avisa a los apuntados.
   Pasos: `/salidas/<id>/editar` → pulsar «Cancelar la salida». Pasó: cancelada al instante. Está justo encima de «Borrar la salida» y al final de una pantalla larga; un toque sin querer manda avisos a todos. Se puede «Volver a ponerla en pie» (funciona y conserva apuntados e inscritos), pero el aviso ya ha salido. Esperado: una casilla o un «¿Seguro?», como en el resto. Captura: `p-salida-cancelada.png`.

6. **Puede haber dos presidentes sin que nadie avise.**
   Pasos: ficha de Rosa (`/socios/a1000000-…05`) → Rol «Presidente» → «Guardar rol».
   Pasó: «Rol cambiado» y el club queda con dos presidentas, las dos con todo el poder (web, plan, quitar a la otra). No pregunta nada ni explica que no es un traspaso. Lo marco como **duda de diseño**: si es a propósito, al menos debería avisar («Va a poder hacer lo mismo que tú, incluido quitarte»). Además a la nueva le pone «Presidente» aunque sea mujer, y a Carmen «Presidenta» porque lo lleva escrito en el cargo. Captura: `p-ficha-socio2-presidente.png`.

### Menores

7. **Borrar una encuesta no pide confirmación** («Borrarla», un toque, con votos y todo). Lo mismo «Quitar la radio». `/encuestas`, `/junta/radio`.
8. **Encuesta que «se vota hasta» una fecha ya pasada se publica igual** y nace cerrada con 0 votos, con el mensaje «Encuesta publicada. Ya pueden votar». Esperado: «Esa fecha ya ha pasado». Y una **opción larga sin espacios se corta** y no se lee entera. Captura: `p-encuestas.png`.
9. **Borrar un mensaje del chat (propio o ajeno) no pide confirmación ni se puede deshacer.** Como presidenta el cubo de basura sale junto a todos los mensajes, pegado a la banderita de denunciar; es fácil equivocarse (a mí me pasó con el guion). `/chat`.
10. **Al elegir 7 fotos en una noticia se queda con 6 sin decir nada.** Esperado: «Solo caben 6; he dejado fuera 1». Captura: `p-noticia-7fotos.png`.
11. **Cuota de 0 € se acepta** («Cuota cero», recaudado 0 de 0). Y el **teléfono admite cualquier texto** («no tengo») tanto en el perfil como en el teléfono del club; **año de fundación 2099** se acepta; la **contraseña «12345678»** se acepta.
12. **El Excel de cuotas no cuadra con la pantalla**: en la pantalla hay 6 personas (sin la simpatizante) y en el Excel salen 7 (con Marta Luján, simpatizante, como «Pendiente»). Además los importes de la cabecera salen con punto («40.5 €») y en la pantalla con coma («40,50 €»). `/junta/exportar?que=cuotas`.
13. **Inscripción «hasta» una fecha posterior a la propia salida se acepta** (puse 10 de enero para una salida del 13 de diciembre).
14. **Salida «solo motos Trail» con inscripción**: a quien no ha dicho su tipo de moto le enseña el formulario de inscripción entero y solo al enviar dice «Esta salida es solo para ciertos tipos de moto». El aviso está, pero mucho más abajo. Mejor no enseñar el formulario. Captura: `p-salida-inscripcion.png`.
15. **En «Documentos» la categoría que viene marcada es «Actas»**: mis «Estatutos del club» acabaron bajo ACTAS por no tocarla. Mejor que no venga ninguna o que venga «Otros». Captura: `p-documentos.png`.
16. **Coordenadas mal escritas no dicen nada**: en «O pega las coordenadas» escribí «hola, mundo» y «95.5, 400» y no salió ningún aviso (ni se movió el punto). Captura: `p-web-coords-malas.png`.
17. **La ficha propia enseña «Presidenta» y debajo «Presidente»** (cargo y rol, uno en femenino y otro en masculino). Captura: `p-ficha-propia.png`.
18. **«Denunciar esta noticia / esta salida» le sale también a quien la ha escrito**, y en la salida aparece **por debajo del pie de página** (después de «Jauría v0.46.0…»). Capturas: `p-noticia-cena.png`, `p-salida-hoy.png`.
19. **Mensajes de «hecho» que se quedan pegados**: tras guardar algo, el aviso verde anterior sigue en pantalla cuando haces otra cosa (por ejemplo «Rol cambiado» junto a «Marca la casilla para confirmar», o «Guardado: saldrá el botón de BT Talk» después de pulsar «Quitar la radio»). Confunde.
20. **En la cabecera del móvil, con logo puesto, el nombre de la persona se queda en «Carm…»**. Capturas: `p-web-sede.png`, `p-carne.png`.
21. **En el ordenador (900 de alto) el menú lateral se corta**: con un nombre de club largo (4 líneas) «Rutas abiertas» queda cortado por la mitad y lo de debajo no se ve sin desplazar. Captura: `d-p-inicio.png`.
22. **La ayuda no encuentra «contraseña olvidada» ni «baja socio»** (0 y 1 resultado que no es): exige todas las palabras tal cual. Con «contraseña» sí salen 3. Captura: `p-ayuda-sin-resultados.png`.
23. (Técnico, sin efecto que yo viera) En la pantalla de una salida y en la web pública el navegador anota un error interno de «la página no coincide con lo que mandó el servidor» (React 418). Puede venir de textos que dependen de la hora.

## Mejoras que propongo (de más a menos valor)

1. **Confirmación en todo lo que avisa a gente o no tiene vuelta atrás**: cancelar salida, borrar encuesta, quitar radio, borrar mensaje ajeno. Ya existe el patrón de la casilla; solo falta ponerlo ahí.
2. **Cortar las palabras largas** en todo lo que escribe gente de fuera (solicitudes) y en opciones de encuesta.
3. **Instagram y Facebook «a prueba de despistes»**: aceptar `@nombre` y montarlo bien; enseñar debajo «Así quedará: instagram.com/…».
4. **Avisar del peso antes de subir** un documento (el móvil lo sabe al elegir el fichero).
5. **Al dar el rol de presidente, explicar qué pasa** y ofrecer «Traspasar la presidencia» (yo paso a junta) como opción aparte.
6. **En «Editar salida» hay dos botones de guardar** («Guardar cambios» y «Guardar la inscripción») en la misma pantalla. No pierde lo escrito arriba si falla lo de abajo (lo comprobé), pero conviene un aviso «Tienes cambios sin guardar arriba» o un solo botón.
7. **«Sin pagar» / «Pendiente» como botón** se lee como un estado, no como algo que se pulsa. Mejor «Marcar pagada» y, ya pagada, «✓ Pagada · deshacer».
8. **En la invitación, no ofrecer «Recordar por WhatsApp» a uno mismo** en cuotas (a Carmen le sale «Recordar» en su propia fila).
9. **Noticia solo de socios abierta desde fuera**: en vez de «Por aquí no hay carretera», «Esta noticia es solo para socios: entra para leerla».
10. **El correo de «Nueva salida» sale en el instante de crearla**, antes de poner mapa, cartel o inscripción (lo vi llegar a 5 personas). Un botón «Avisar ahora» al terminar de editarla daría un correo más completo.
11. En el resumen del año y La Manada no tengo pegas; quizá en el historial vacío («Todavía no hay puntos») añadir «Apúntate a la próxima salida».

## Lo que no he podido probar y por qué

- **Los mapas no pintan el fondo** (calles): este equipo no tiene salida a internet hacia OpenStreetMap. Vi el punto, los botones y las coordenadas, pero no pude tocar un sitio «a ojo» en el mapa ni juzgar cómo queda.
- **Importar un GPX y descargar la ruta**: no llegué a probarlo.
- **WhatsApp, llamadas, Google Maps/Waze, BT Talk, el QR con una cámara, «Estoy aquí», micrófono y ubicación**: solo comprobé que los enlaces están bien formados; hacen falta móviles de verdad.
- **Imprimir o guardar en PDF el resumen del año**: no se puede en un navegador automático.
- **Correos**: vi en el buzón de pruebas que salen (invitación, bienvenida, salida nueva), pero no revisé su diseño uno a uno. No pude comprobar el correo de «salida cancelada» porque la única apuntada era yo.
- **Pasar lista, galería, moto del día y «hacer oficial»** en la salida celebrada: no lo toqué para no pisar a quien prueba como jefa de ruta y socios.
- **Carné**: lo vi y cambia a «cuotas pendientes», pero no probé el giro ni el brillo con el dedo, ni la página pública del QR.
- **«Plan del club»**: solo se puede leer (está bien y claro: «95 € al año, la mitad por ser fundadores»); no hay nada que pulsar.
- **«Atrás» del navegador tras enviar**: solo lo probé tras borrar un apartado (sale la página «Por aquí no hay carretera», correcto). No en el resto.
- **Mi recuento de imágenes del club** («lleva N de 300») no lo pude comprobar: otros probadores subían fotos a la vez y el número bailaba.

---

# 2. JUNTA (junta@auditoria.test, Felipe Sanz, secretario)

## Lo que me gusta

- **Lo que no le toca, no lo ve**: en su panel no salen «Web del club» ni «Plan del club»; sí «Radio del club», noticias, salidas, invitar, solicitudes, socios, cuotas, documentos, comercios, resumen y encuestas. `j-junta.png`
- **En las fichas está bien resuelto**: en la de la presidenta pone «El cargo de presidente solo lo cambia quien administra el club» y no hay botones de rol ni de baja; en la de otro de la junta, «A alguien de la junta solo lo cambia o da de baja quien administra el club (la presidencia)». En la suya propia solo «Editar mi perfil». Nada de botones que luego fallan. `j-ficha-rosa-junta.png`
- **No puede invitar como presidente** (la opción no existe) ni dar ese rol desde una ficha.
- **Las direcciones directas a lo de la presidenta no cuelan**: `/junta/web`, `/junta/plan` y `/junta/web/bloque/<id>` devuelven al panel o al inicio, sin enseñar nada.
- **Todo lo demás le funciona igual que a la presidenta**: corregí y borré una noticia de la presidenta (y queda firmado «Modificada por Felipe Sanz»), edité su salida, vi los inscritos y el Excel, marqué y desmarqué una cuota, vi el documento «solo la junta» y el canal «Junta» del chat, y descargué los contactos de BT Talk.
- En el ordenador su inicio y su panel se ven bien. `d-j-inicio.png`, `d-j-junta.png`

## Errores

### Graves
Ninguno.

### Medios

1. **Un miembro de la junta puede meter a quien quiera en la junta, y luego no puede deshacerlo.**
   Pasos: como Felipe, ficha de Rosa (`/c/auditoria-club/socios/a1000000-0000-4000-8000-000000000005`) → Rol «Junta», cargo «Vocal» → «Guardar rol».
   Pasó: Rosa pasa a ser de la junta al momento (sin mensaje de confirmación) y a Felipe le desaparecen los controles: «A alguien de la junta solo lo cambia… la presidencia». Un toque equivocado no lo puede arreglar él. También puede **invitar directamente como «Junta»**. Lo marco como **duda de diseño**: si la presidencia es la única que quita a alguien de la junta, lo lógico es que también sea la única que lo pone, o al menos que haya un aviso antes. (Lo devolvió a socia la presidenta.) Captura: `j-ficha-rosa-junta.png`.

### Menores

2. **Entrar por dirección directa a «Web del club» o «Plan del club» te devuelve al panel sin decir por qué.** Esperado: una línea «Eso lo lleva la presidencia». `/c/auditoria-club/junta/web`, `/c/auditoria-club/junta/plan`. Captura: `j-junta-web.png`.
3. **La ayuda «¿Cuánto cuesta Jauría?» le ofrece a la junta el botón «Ir al plan del club»**, que a ella la devuelve al panel (lo deduzco de lo anterior: el botón sale en la ayuda y la pantalla no le abre; no llegué a pulsarlo como junta, así que tómalo como **duda**).
4. **La tarjeta «Radio del club» del panel sigue diciendo «Una llamada de WhatsApp…»** aunque el club tenga puesto BT Talk.
5. **La junta puede marcarse a sí misma una cuota como pagada** con un toque (y desmarcarla), sin que quede dicho quién lo marcó. No es un fallo, pero en un club con tesorero conviene que se vea «marcada por…».
6. **La junta puede «Retirar la foto» y «Bloquear» a la presidenta.** Probablemente es lo querido (moderación), lo dejo anotado como duda; no lo pulsé.
7. Le valen los mismos fallos menores de la presidenta en las pantallas compartidas (encuesta sin confirmación, chat, 7 fotos, etc.).

## Mejoras que propongo

1. **Que subir a alguien a «Junta» lo haga solo la presidencia**, o que a la junta le pida confirmación con el aviso «después no podrás cambiarlo tú».
2. **Decir quién puede** cuando algo no te toca («Esto lo lleva la presidencia: Carmen Robles»), tanto al entrar por dirección directa como en la ayuda.
3. **Que el panel enseñe qué radio hay puesta** («BT Talk · grupo Sierra Alhamilla») en vez del texto fijo.
4. **En cuotas, anotar quién marcó cada pago y cuándo** (a la vista de la junta).

## Lo que no he podido probar y por qué

- **Dar de baja a alguien como junta**: no lo hice para no tocar más cuentas que la de socio2 (ya la di de baja como presidenta). Vi que el botón está en las fichas de jefa de ruta, socios y aspirante, y que no está en las de presidenta y junta.
- **Retirar fotos o textos de un perfil y bloquear**: no lo pulsé porque afecta a las cuentas que usan otros probadores.
- **Resolver o descartar denuncias**: las vi (4, con «Ver dónde está», «Borrar el mensaje», «Ya está resuelta», «Descartar»), pero no las toqué porque eran de otros probadores. `p-denuncias.png`
- **Dejar el club como junta y borrar la cuenta**: no, por no romper la cuenta de prueba.
- Lo mismo que en presidenta: mapas sin fondo, móviles de verdad, GPX, impresión.
