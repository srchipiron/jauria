# Auditoría del GRUPO «Los del Domingo (prueba)» — los tres roles

- Sitio probado: `http://localhost:3002/c/auditoria-grupo` (v0.46.0), noche del 27 al 28/11/2026.
- Cómo: recorridos automáticos con un móvil de 390×844 (con ubicación y micrófono de mentira) y una pasada en ordenador de 1440×900.
- Capturas: `/tmp/claude-0/aud/capturas/grupo/` (el nombre de cada una va entre paréntesis). El texto de cada pantalla está en `/tmp/claude-0/aud/textos-grupo/`.
- Ojo con las capturas largas: el menú de abajo sale «en medio» de la imagen. Es cosa de la captura, no de la app.
- Las fotos que subí (logo, portada, galería, perfil) son capturas de pantalla de la propia app; por eso se ven raras.
- A mitad de prueba alguien encendió «En boxes» un minuto (otra auditoría); esperé y repetí lo que se cortó.

## Resumen en una pantalla

| Gravedad | Qué |
|---|---|
| **GRAVE** | La trampa de puntos sigue viva: un miembro crea una salida para «dentro de 2 minutos», pasa lista marcando a todo el grupo y se lleva 608 puntos (y regala 268 a cada uno). Nadie puede borrar esa salida y los rangos subidos no bajan aunque se deshaga. |
| MEDIO | Instagram: si se escribe `@usuario` o solo el usuario, el botón de la web pública lleva a una dirección que no existe. «Otra web» acepta cualquier cosa. |
| MEDIO | Inscripción desde fuera: quien ocupa las últimas plazas no ve «¡Inscripción hecha!», ve «No quedan plazas». Y se acepta un teléfono «abc» (la persona queda inscrita sin forma de contactarla). |
| MEDIO | Cambiar de grupo a club (y volver) es un toque, sin aviso: cambian palabras, aparecen cuotas y el plan pasa a 95 €/año. |
| MEDIO | Dar «Lo lleva» a alguien recién llegado es un toque, sin confirmar. |
| Menor | Frases: «Te faltan 1 puntos», «1 mes seguidos», «unas 1 salida», «Grupo del grupo en BT Talk», «instagram.com/vuestroclub». |
| Menor | Nombres de rol que se pisan: el rol «Organiza» y el «Guía de ruta» (que es quien «organiza» las salidas), y la pestaña «Organizar». |

Lo mejor: **el grupo habla como un grupo**. En más de 60 pantallas revisadas con sesión no he encontrado ni un «socio», «junta», «presidente» ni «cuota» fuera de sitio (los pocos casos están al final). Cuotas, documentos y comercios no aparecen y sus direcciones mandan al inicio.

---

# 1. Quien lo lleva (lleva@grupo.auditoria.test, Quique)

## Lo que me gusta
- **«Pon en marcha tu grupo»** en el inicio (2/5 al empezar): cada paso lleva a donde se hace y la lista desapareció sola al completarlos (`lleva-inicio.png`).
- **Entrada con enlace, de principio a fin, funciona muy bien** (`entrada-01-abierta.png` … `entrada-10-cerrado-visita.png`):
  - Abrirla da enlace, WhatsApp ya escrito, copiar y QR.
  - En un navegador limpio creé `nuevo1@grupo.auditoria.test`: entró directo al inicio como **Miembro**, con su «+100 puntos» en la próxima salida y el aviso de poner foto (`entrada-04-nuevo-dentro.png`).
  - Le llegó el correo «Bienvenido a Los del Domingo (prueba)», todo con palabras de grupo.
  - Contador «Ha entrado 1 persona con este enlace».
  - «Cambiar el enlace»: el viejo dice «Este enlace ya no sirve… Pide el nuevo a quien te lo pasó» y el nuevo funciona. «Cerrar la entrada»: deja de valer.
  - Volver a abrir el enlace estando dentro: «Ya estás en este grupo» + «Ir a mi grupo».
  - Formulario vacío, contraseña corta y email ya usado: bien avisados. Doble toque en «Crear mi cuenta»: una sola cuenta.
- **Dar de baja**: Eva (miembro2) desapareció de la lista, su ficha da «no existe», al entrar le dice «Tu cuenta no está ahora en ningún club ni grupo…» y el enlace abierto la rechaza con «Ya estuviste aquí. Para volver, pide que te manden una invitación personal» (`baja-07-eva-rechazada.png`). Tal como está pensado.
- **Invitación personal**: pantalla con WhatsApp, correo, copiar y QR; avisa si ya hay una sin usar para ese email; Eva volvió con su cuenta de siempre y conservó sus puntos (`invitar-01-lista.png`, `invitar-06-eva-dentro.png`).
- **Radio del grupo**: rechaza enlaces que no son (http, dominios falsos) con un mensaje claro; BT Talk en 5 pasos se entiende y el WhatsApp de instrucciones está muy bien escrito (`radio-02-bttalk.png`).
- **Web del grupo**: orden y apagado de apartados funciona; al apagar «Quiero unirme», el botón grande lleva a «Contacto» (buen detalle). Apartado propio, galería, color, lema y botón: todo se ve al momento en la web pública (`web-07-publica-sin-sesion.png`, `web-09-publica-sin-unirme.png`).
- **Denuncias**: llegan al panel con quién, cuándo y por qué, con «Ver dónde está», «Borrar el mensaje», «Ya está resuelta» y «Descartar». Borré el mensaje denunciado desde ahí.
- **Plan del grupo**: «Gratis… Y después también». Claro y tranquilizador (`lleva-junta_plan.png`).
- En **ordenador** el inicio, las salidas y el panel quedan muy bien en dos columnas (`pc-lleva-inicio-vista.png`, `pc-lleva-junta-vista.png`, `pc-lleva-salidas-vista.png`).

## Errores

### MEDIO — Instagram y «Otra web» guardan direcciones que no funcionan
- Pasos: «Organizar» → «Web del grupo» → en Instagram escribir `losdeldomingo` (o `@losdeldomingo`) → «Guardar la web del grupo» → abrir la web pública y tocar «Instagram».
- Pasa: dice «Guardado. Ya se ve en la web pública», pero el botón lleva a `https://losdeldomingo` (o `https://@losdeldomingo`), que no existe. Solo funciona si se escribe `instagram.com/losdeldomingo`.
- En «Otra web» escribí `javascript:alert(1)` y lo guardó como `https://javascript:alert(1)` (no es peligroso, pero es un enlace roto que sale en la web).
- Esperado: que con el usuario o con la @ monte `https://instagram.com/usuario`, y que avise si lo escrito no es una dirección.
- URL: `/c/auditoria-grupo/junta/web`. Capturas: `web-02-guardada-con-web-mala.png`, `web-07-publica-sin-sesion.png`.

### MEDIO — Pasar de grupo a club (y volver) no avisa de nada
- Pasos: «Web del grupo» → «¿Qué sois?» → marcar «Un motoclub» → «Guardar la web del grupo».
- Pasa: se guarda sin preguntar. Al momento todo el mundo ve «socios», «junta», «Presidente»; aparecen Cuotas, Documentos y Descuentos; el plan pasa a «Club · 95 € al año (la mitad, por ser fundadores)»; y los miembros pasan a «Proponer una ruta libre». Al volver a «grupo», todo vuelve (plan Gratis incluido). Lo he dejado en grupo.
- Esperado: una confirmación que diga lo que cambia, sobre todo el precio. La opción está en medio del formulario de textos, fácil de tocar sin querer.
- Capturas: `comoclub-inicio.png`, `comoclub-junta-plan.png`, `vuelta-grupo-plan.png`.

### MEDIO — «Lo lleva» se da con un toque
- Pasos: ficha de un miembro (probé con el recién llegado) → «Rol en el grupo» → «Lo lleva» → «Guardar rol».
- Pasa: «Rol cambiado», sin confirmar. Desde ese momento esa persona puede cambiar la web, el tipo, dar de baja… (pude quitárselo después).
- Esperado: confirmación («Va a poder hacer lo mismo que tú»), como ya hay casilla para dar de baja.
- Captura: `rol-04-nuevo-lolleva.png`.

### Menor
- **«Te faltan 1 puntos para adelantar a Eva Cano»** en el inicio y en La Manada; también «1 mes seguidos» y «unas 1 salida» (`lleva-inicio.png`, `miembro-manada-despues.png`).
- **Quien publica una noticia la ve como «Sin leer»** en su propio inicio (`noticia-01-inicio.png`).
- **«Bloquear a Sonia / Eva: Si lo bloqueas… No se entera»**: siempre en masculino.
- **Cambiar el enlace de entrada no pide confirmación** (un toque y el que está en el WhatsApp del grupo deja de valer).
- Tras ser rechazada, a quien fue dado de baja le sigue saliendo el botón «Unirme a…» encima del mensaje de que no puede (`baja-07-eva-rechazada.png`).
- En el formulario de nueva salida, el aviso «Esa fecha ya ha pasado» se queda en pantalla después de corregir la fecha, hasta volver a enviar.
- En el móvil, la cabecera corta el nombre del grupo («LOS DEL DOMINGO (P…») y el de la persona («Soni…», «Tomás V…») para dejar sitio a la etiqueta del rol (`org-salida-nueva-inscripcion.png`).

## Mejoras que propongo (por valor)
1. Confirmación con lo que cambia al pasar de grupo a club, y al dar «Lo lleva».
2. Instagram/Facebook: aceptar el usuario a secas y enseñar debajo «Así quedará el enlace».
3. Los nombres de rol: en la invitación salen «Miembro», «Guía de ruta» y «Organiza». «Organiza» (lleva gente, noticias y salidas) y «Guía de ruta» (organiza salidas) se confunden, y además la pestaña se llama «Organizar» y en cada salida pone «Organiza: Sonia». Propongo algo como «Miembro / Organiza salidas / Ayuda a llevarlo / Lo lleva».
4. En la pantalla del recién llegado, un saludo de bienvenida la primera vez (hoy llega al inicio normal; la bienvenida solo va por correo).
5. En «Entrada con enlace», decir quiénes han entrado por él, no solo cuántos.
6. La opción «Salir en la Liga de clubes de Jauría» podría llamarse «Liga de Jauría» en un grupo.

## Lo que no he podido probar y por qué
- Abrir de verdad WhatsApp, el QR con una cámara y BT Talk: no hay móvil real.
- Los mapas se ven grises: desde aquí no hay salida a internet para las teselas de OpenStreetMap.
- El correo de invitación «Enviar por correo» (abre el programa de correo del móvil).
- Solicitudes de la web: había una («Visitante Grupo») que no es mía; no la toqué.

---

# 2. Quien organiza (organiza@grupo.auditoria.test, Sonia — en la app sale como «Guía de ruta»)

## Lo que me gusta
- Su panel es justo lo suyo: «Radio del grupo», «Nueva salida», «Resumen del año», «Nueva encuesta». Web, plan y entrada con enlace le mandan fuera. En las fichas no le salen botones de rol ni de baja.
- **Crear y editar salidas**: fecha pasada → «Esa fecha ya ha pasado. Revisa el día y el año»; plazas negativas no pasan; doble toque crea una sola. Coordenadas pegadas, GPX (41 km calculados), enlace a Kurviger, cartel, datos prácticos y dificultad: todo guardó y se ve en la salida (`org-salida-nueva-detalle.png`).
- **Salida abierta**: sale en la web del grupo y en `/rutas`, con su página pública y botones de compartir (`org-salida-nueva-publica.png`).
- **Cancelar y volver a poner en pie**: claro en las dos direcciones; la página pública enseña «Cancelada» (`org-cancelada.png`).
- **Ventana del directo** en «Hoy: café en Aguadulce»:
  - «Estoy aquí» lejos: «Todavía no estás en el punto de encuentro»; cerca: «Has llegado a las 00:06. ¡Puntual! +25 puntos» y 📍 en «Quién va» (`directo-01-lejos.png`, `directo-02-cerca.png`).
  - Ubicación: Sonia y Tomás compartiendo; al tocar a Tomás, tarjeta con moto, «Señal ahora mismo · a 4,8 km de ti», «Ver su ficha» e «Ir hasta él» (`directo-04-tarjeta.png`).
  - Mensaje de voz: se grabó con el micrófono de mentira y apareció en las dudas de la salida.
  - «Tengo un problema en ruta» (lo pulsó Tomás): Avería/Pinchazo/Sin gasolina…, escribió «🆘 Tengo un problema en ruta: avería. Estoy aquí: (enlace al mapa)» en las dudas, con WhatsApp y 112 (`directo-06-problema.png`, `directo-07-averia.png`).
- **Teléfonos**: Sonia ve el teléfono y el contacto de emergencia de Tomás («Solo lo ven quienes organizan»); otra miembro (Eva) no ve ninguno de los dos. Correcto.
- **Salida celebrada**: pasar lista («Lista guardada: fueron 3», Eva «no fue» y vuelta atrás), subir 3 fotos, **visor a pantalla completa** con «1 / 3», compartir, guardar, flecha siguiente y Escape para cerrar (`org-celebrada-03-visor.png`), moto del día (la suya no sale, «Tu voto · 1 voto», «hacen falta 2 votos o más»).
- **Inscripción**: lista de inscritos con cifras, camisetas por talla, «Sin pagar» → «✓ Pagada» de un toque y Excel correcto (`inscripcion-03-pagada.png`).

## Errores

### MEDIO — Quien ocupa las últimas plazas de una inscripción cree que no ha entrado
- Pasos: salida abierta con inscripción de 2 plazas → sin sesión, abrir su página pública → nombre, email, «+1» → «Inscribirme».
- Pasa: la inscripción se guarda (sale en la lista de Sonia), pero a la persona la pantalla le cambia a «Inscripción completa · No quedan plazas.», sin ningún «¡Inscripción hecha!» ni cómo pagar. Pensará que llegó tarde.
- Con plazas de sobra sí sale «¡Inscripción hecha! Si tiene precio, paga como se indica…», aunque pequeño y pegado al botón, con el formulario otra vez delante.
- Esperado: una confirmación grande con su nombre, lo que debe y cómo pagarlo, también cuando se llena.
- URL: `/c/auditoria-grupo/salida/786ebaca-676c-440b-b7bc-fa4bf687871c`. Captura: `inscripcion-01-fuera.png`.

### MEDIO — La inscripción de fuera acepta un teléfono que no es un teléfono
- Pasos: misma página → nombre «Otra De Fuera», teléfono `abc`, sin email → «Inscribirme».
- Pasa: «¡Inscripción hecha!». En la lista de inscritos sale sin ningún contacto.
- Esperado: pedir un teléfono con números o un email válido (el propio formulario dice «Al menos uno de los dos, para que la organización pueda avisarte»).
- Captura: `inscripcion-04-fuera-ok.png`, `inscripcion-02-inscritos.png`.

### Menor
- **«Grupo del grupo en BT Talk: Los del Domingo»** en la salida (`directo-06-problema.png`). Debería ser «Vuestro grupo en BT Talk».
- **Dos «plazas» distintas en la misma salida**: «3 plazas · 0 apuntados · quedan 3 plazas» arriba y «Quedan 2 de 2 plazas» en la inscripción; con la inscripción llena seguía diciendo «quedan 3 plazas» (`inscripcion-01-fuera.png`).
- «Te faltan unos **10178 m**» en «Estoy aquí»: mejor «unos 10 km».
- En la galería de la salida pone «Hasta 6 fotos. La primera es la que sale en grande», que es el texto de las noticias.
- En la lista de salidas, la salida abierta no lleva etiqueta («Abierta») mientras las demás llevan «Solo miembros» (`pc-lleva-salidas-vista.png`).
- El botón «Denunciar esta salida» queda **por debajo del pie de página** (después de «Novedades · Aviso legal…»), y su caja se abre ahí abajo (`miembro-denunciar-abajo.png`).
- Con el formulario de inscripción lleno sigue saliendo «Soy del grupo: entrar y apuntarme».

## Mejoras que propongo (por valor)
1. Confirmación de inscripción bien visible (y por correo si dio email).
2. Cuando hay inscripción, esconder las «plazas» de la salida o unificarlas.
3. En «Pasar lista», separar más «¿Vino alguien sin apuntarse?»: hoy es una casilla más y es justo por donde entra la trampa (ver miembro).
4. Tras guardar BT Talk, recordar en grande que el enlace de WhatsApp se ha quitado (lo dice, pero en letra pequeña).

## Lo que no he podido probar y por qué
- Que el audio **suene** en el otro móvil y la radio con guantes: sin altavoz ni móvil real.
- «Abrir BT Talk» (enlace `intent:`) y la llamada de WhatsApp: necesitan las apps.
- Ubicación con el móvil bloqueado o con Maps delante.
- El correo de «salida nueva» y el de «cancelada»: no los abrí en el buzón por falta de tiempo.
- Borrar del todo una salida futura (solo comprobé que sin marcar la casilla no borra).

---

# 3. Miembro (miembro@grupo.auditoria.test, Tomás; miembro2 = Eva como «la otra persona»)

## Lo que me gusta
- **Proponer una salida**: el botón se llama «Proponer una salida», nace oficial (sin aviso de «ruta libre»), con «+N puntos» y él como «Organiza: Tomás Vera». Puede editarla y pasar lista en la suya, y **no** puede editar las de otros (le devuelve a la salida).
- **Direcciones directas**: `/cuotas`, `/documentos`, `/comercios`, `/junta`, `/junta/web`, `/junta/plan`, `/junta/entrada`, `/junta/radio` → al inicio. Excel de miembros, de inscritos, contactos de BT Talk y la lista de inscritos → «no existe». `/c/auditoria-club/inicio` → solo la web pública del otro club. Perfecto.
- **Apuntarse / borrarse / «Me interesa»**: funciona, el doble toque no duplica y «me interesa» se quita solo al apuntarse.
- **Inscripción como miembro**: «Estás inscrito. Falta que la organización marque el pago. Talla XL» y queda apuntado.
- **Chat**: el texto con `<b>` y `<script>` sale como texto, sin hacer nada; una palabra de 400 letras no rompe la pantalla; a los 10 mensajes seguidos avisa «Vas muy rápido: espera unos segundos…» y no pierde lo escrito; borrar el propio funciona.
- **Encuestas**: en un grupo **el miembro sí puede crear encuestas** (creé una); votar enseña porcentajes y «Cambiar mi voto»; opciones repetidas → «Esa opción ya está en la encuesta».
- **Denunciar y bloquear**: «Denunciado. Lo revisará quien lleva el grupo» (texto de grupo, también en la pregunta de confirmación). Al bloquear a Eva dejé de ver su mensaje; desbloquear lo devuelve.
- **Avisos**: guardar preferencias de la app y de correo funciona y se mantiene al recargar; «Darlo todo por visto» → «Estás al día».
- **Perfil**: fotos, mote larguísimo y «sobre mí» de 1.300 letras no desbordan nada. «Dejar el grupo» lleva a «Hasta pronto… pide a quien lleva el grupo una invitación» (`nuevo-hasta-pronto.png`).
- **Ayuda**: 17.000 letras revisadas con todas las respuestas abiertas: ni un «socio», «junta», «presidente» ni «cuota». Buscar «cuota» da solo «¿Cuánto cuesta Jauría?» con el texto de grupo.
- **Historial de puntos**: cada línea dice de dónde sale (gracias a eso se ve la trampa con todo detalle).

## Errores

### GRAVE — La trampa de puntos sigue viva: un miembro solo, en 2 minutos, se pone el segundo del grupo y sube de rango a todos
Lo que hice exactamente, como miembro raso y sin moverme de la silla:
1. «Salidas» → «Proponer una salida» → nombre «Café exprés de Tomás», **hora: dentro de 2 minutos**, punto «Mi portal» → «Crear la salida». La acepta (solo rechaza fechas pasadas).
2. En «Editar», importé un GPX inventado de 168,7 km → «Guardar cambios». La salida ya anunciaba «Si vas: +268 puntos».
3. «Me apunto».
4. Esperé los 2 minutos. Al recargar aparece «Pasar lista» con mi nombre y debajo «¿Vino alguien sin apuntarse? Márcalo aquí» con **todos los demás del grupo**.
5. Marqué a los cinco → «Guardar la lista» → «Lista guardada: fueron 5».

Resultado inmediato (`miembro-manada-antes.png` → `miembro-manada-despues.png`, `miembro-historial-despues.png`):
- **Yo: de 100 a 708 puntos** y de Cachorro a Rodador. El historial lo desglosa: +268 «Fuiste a Café exprés de Tomás», +190 «Organizaste…», +75 «Reto: ruta de 150 km o más», +75 «Reto: 2 salidas este mes».
- **Los otros cuatro: +268 cada uno** sin enterarse (Sonia pasó a Lobo; Eva, Quique y el recién llegado a Rodador).
- **El grupo se puso primero en la Liga pública de Jauría**: «Los del Domingo (prueba) · 844 km entre 5 miembros · 168,8 km por cabeza», por delante de un club de 11.
- A los demás les sale «Vas» y «5 apuntados» en una salida a la que nunca se apuntaron (`pc-lleva-inicio-vista.png`).
- No lo repetí, pero nada de lo que vi impide hacerlo otro día y con una ruta de 200 km (duda: solo lo hice una vez).

Y **no se puede limpiar**:
- Quien lleva el grupo entra en «Editar» esa salida y solo ve «Ya ha empezado»: **no hay cancelar ni borrar** (`lleva-editar-trampa.png`).
- Lo único que pudo hacer fue pasar lista otra vez quitando a todos («fueron 0»). Los puntos volvieron a 100, pero **los rangos se quedaron**: Quique y Tomás siguen de «Rodador» con 100 puntos («Te faltan 700 para Lobo») y Sonia de «Lobo» con 385. La salida sigue en el calendario para siempre (`lleva-trampa-deshecha.png`, `lleva-manada-final.png`, `miembro-carne-vista.png`).

Esperado (ideas, de más a menos sencilla): que la salida de un miembro solo dé puntos si se propuso con 24 h de antelación **y** hay 3 o más «Estoy aquí» (la regla que ya tienen las rutas libres de los clubes); que quien no organiza de verdad no pueda añadir a la lista a quien no se apuntó; que quien lleva el grupo pueda anular una salida ya empezada; y que anularla también baje el rango ganado con ella.
- URL: `/c/auditoria-grupo/salidas/d4394d2a-1fa8-4357-8c14-ef44e703c050`. Capturas: `miembro-salida-propia.png`, `miembro-trampa-01-empezada.png`, `miembro-trampa-02-lista.png`.

### Menor
- **El buscador de la ayuda no encuentra «contrasena olvidada»** (0 respuestas) aunque existe «He olvidado mi contraseña»: exige las palabras exactas y «olvidada» no es «olvidado».
- En La Manada de un grupo el apartado se titula **«Liga de clubes de noviembre»** y dice «Los clubes de Jauría por kilómetros por cabeza» (ver la lista de palabras).
- «Rodador · 100 pts · Te faltan 700 para Lobo»: tras lo anterior, el rango y los puntos no casan y la app no lo explica.
- Duda (no es error seguro): a quien entra nuevo le salen de golpe en «Avisos» todas las salidas que ya existían como «Salida nueva: ¿te apuntas?»; a quien lleva el grupo le salían 22 avisos.

## Mejoras que propongo (por valor)
1. Cerrar la trampa (arriba).
2. En «Proponer una salida», pedir un mínimo de antelación (por ejemplo 2 horas) aunque sea solo para que a la gente le dé tiempo a verla.
3. En la ayuda, que el buscador entienda palabras parecidas (olvidada/olvidado, contraseña/clave).
4. En «Tu historial de puntos», un botón «Esto no es correcto» en cada línea que mande el aviso ya escrito.
5. Que el miembro vea en su salida un aviso de «tú la organizas: acuérdate de pasar lista», con lo que implica.

## Lo que no he podido probar y por qué
- El carné moviéndolo (brillos con la inclinación) y su QR escaneado: no encontré la dirección pública del QR en la pantalla sin girar el carné, y no hay móvil real.
- Avisos en la pantalla del móvil y número en el icono: el navegador de pruebas los tiene bloqueados (la app lo dice bien: «Este móvil tiene bloqueados los avisos»).
- Cambiar la contraseña y «Borrar mi cuenta»: no quise tocar las cuentas principales.
- La moto del día con dos votos y ganadora: solo llegué a un voto.
- Comentarios en las noticias y «Lo he leído» (solo vi que están y con palabras de grupo).

---

# Palabras de club que se cuelan en el grupo

Con el grupo en modo grupo. No hay ninguna en inicio, salidas, miembros, chat, encuestas, carné, avisos, calendario, resumen, plan, entrada con enlace, ni en la ayuda.

| Dónde (URL) | Qué pone | Captura | Comentario |
|---|---|---|---|
| `/c/auditoria-grupo/junta/web` → campo Instagram | Texto de ejemplo: «instagram.com/vuestro**club**» | `lleva-junta_web.png` | Debería ser «vuestrogrupo» |
| `/c/auditoria-grupo/junta/web` → La Manada del grupo | «Salir en la Liga de **clubes** de Jauría» · «Los **clubes** ordenados por km por miembro cada mes» | `lleva-junta_web.png` | Es el nombre de la liga; en un grupo chirría |
| `/c/auditoria-grupo/ranking` | «LIGA DE **CLUBES** DE NOVIEMBRE» · «Los **clubes** de Jauría por kilómetros por cabeza este mes» | `lleva-ranking.png` | Igual. (Debajo, «919 km entre 11 socios» es de otro club y está bien) |
| `/c/auditoria-grupo/salidas/…` (ventana del directo, con BT Talk) | «**Grupo del grupo** en BT Talk» | `directo-06-problema.png` | Viene de «Grupo del club» |
| `/c/auditoria-grupo/junta/web` → «¿Qué sois?» | «Un moto**club**: Con **presidente**, **junta** y **socios**. Las salidas las organizan la **junta** y los **jefes de ruta**» | `lleva-junta_web.png` | Correcto: es la descripción de la otra opción |
| Todas las direcciones del grupo | `/socios`, `/junta`, `/junta/web`… | — | Las pantallas dicen «Miembros» y «Organizar», pero la dirección que se ve en el navegador (y en el ordenador) sigue diciendo «socios» y «junta» |
| `/c/auditoria-grupo/ayuda`, `/perfil`, salida nueva, `/hasta-pronto`, pie de la web | «clubes y grupos», «club o grupo», «Mapa de clubes», «¿Tienes club o grupo? Pide el tuyo» | `miembro-ayuda-abierta.png` | Correctos: hablan de todo Jauría |
| Excel de inscritos | Columna «Club de origen» | — | Correcto: es el club de quien viene de fuera |

Sin palabras de club, pero para repasar: los roles «Guía de ruta» y «Organiza» (ver mejoras de quien lo lleva).

---

# Cómo he dejado el grupo
- Sigue siendo **grupo**, con plan Gratis. La entrada con enlace está **cerrada**.
- Web: color verde, lema, botón «Vente con nosotros», localidad, un apartado propio, 2 fotos de galería, logo y portada de prueba; Instagram quedó como `https://instagram.com/losdeldomingo` y «Otra web» vacía.
- Radio: puesta con **BT Talk** («Los del Domingo»); el enlace de WhatsApp de prueba se quitó al guardarlo.
- Miembros: los 4 de siempre. Eva (miembro2) fue dada de baja y **vuelta a invitar** (ya no está apuntada a la salida de hoy). Tomás tiene mote «Tomate», teléfono y contacto de emergencia de prueba, y fotos de prueba.
- `nuevo1@grupo.auditoria.test` (creada por el enlace) **dejó el grupo**; la cuenta sigue existiendo.
- Salidas nuevas: «Vuelta a Cabo de Gata» (abierta, con inscripción y 3 inscritos de prueba) y «Café exprés de Tomás» (la de la trampa, con la lista a cero; **no se puede borrar**).
- Quedan: 1 noticia, 2 encuestas, unos 20 mensajes de prueba en el chat, 3 fotos en la galería de «Vuelta por Enix» y un voto de moto del día.
- **Rangos alterados por la trampa** (no se pueden bajar desde la app): Sonia «Lobo»; Quique, Tomás y Eva «Rodador».
