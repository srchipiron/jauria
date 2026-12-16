# Fotos de fondo con Gemini (Nano Banana) para las publicaciones

Decidido por el dueño el 14/12/2026: las imágenes de Facebook e Instagram son **híbridas**. Gemini (la app, con la
suscripción del dueño; gratis para nosotros) hace **solo la foto de fondo**; encima, `scripts/creatividades/plantilla.cjs`
pone la captura real de la app, el titular y la marca. Así nunca hay pantallas inventadas ni letras rotas.

**Cómo va cada semana:** Paco deja los miércoles en `docs/captacion/` tres textos para pegar en Gemini (uno por
publicación), sacados de la plantilla de abajo. Javi los pega en la app de Gemini y manda las fotos a Juanjo o a Paco;
se montan con `"fondo"` en el JSON de la plantilla y se programan. Sin fotos de Gemini, la plantilla lisa de siempre.

## Lo que hay que contarle a Gemini (pegar una vez al empezar la conversación)

```
Vas a hacer fotos de fondo para las publicaciones de Jauría, una app española para motoclubes y grupos de amigos que
salen a rodar en moto. Encima de tu foto pondremos nosotros el texto, el logo y una captura del móvil, así que:

FORMATO
- Vertical 4:5 (1080 × 1350 píxeles).
- Arriba a la izquierda va el titular y la mitad derecha la tapa entera un móvil: arriba, cielo o monte tranquilo.
- Lo importante (las motos, la gente, el pueblo) va ABAJO A LA IZQUIERDA, en el tercio de abajo. Si va a la derecha,
  el móvil lo tapa (aprendido el 14/12/2026: el pueblo blanco quedó escondido).
- Ninguna letra, logo, marca de moto legible, matrícula, cartel ni marca de agua.

ESTILO
- Fotografía realista, como hecha por un motero con buena cámara, no un anuncio de estudio ni una ilustración.
- Luz natural de verdad: primera hora de la mañana o atardecer, sol bajo y cálido. Nada de neón, halos ni brillos.
- Paleta: asfalto casi negro, tierras y piedra del sur de España, y el naranja del sol (#F97316) como único color vivo.
  Nada de azules eléctricos ni morados.
- Sitios del sur de España: carreteras de montaña de Almería, Granada o Málaga, Cabo de Gata, Sierra Nevada, la
  Alpujarra, desierto de Tabernas, pueblos blancos, miradores, gasolineras de carretera, ventas y bares de carretera.
- Motos reales y corrientes (trail, naked, custom, scooter grande), sin marca visible. Moteros con casco, chaqueta y
  guantes como los de verdad, de cualquier edad, hombres y mujeres; sin caras en primer plano.
- Grupos de 2 a 6 motos: rodar juntos, parar a desayunar, esperar en el punto de encuentro.

QUE NO
- Nada de caras reconocibles, ni gente famosa, ni marcas, ni texto.
- Nada de velocidad exagerada, caballitos, derrapes ni nada peligroso o ilegal (sin casco, en dirección contraria).
- Nada de estética de videojuego, 3D, dibujo o «IA»: manos raras, motos imposibles, reflejos de plástico.
```

## Una petición por publicación (cambiar lo de entre corchetes)

```
Foto de fondo para Jauría, con todo lo de antes. Escena: [tres motos trail paradas en un mirador sobre el Cabo de
Gata, a primera hora, sus pilotos con el casco en la mano mirando el mar]. Momento: [amanecer]. Deja la mitad
izquierda tranquila para el titular.
```

## Banco de peticiones listas (14/12/2026)

Para pegar tal cual en la conversación de Gemini, una a una, después del texto de arriba. Javi va mandando las fotos a
Juanjo o a Paco y se monta cada una con su captura. Paco repone el banco cuando queden menos de seis. Las filas tachadas (1-12) ya se usaron; el 16/12/2026 se repusieron la 13 a la 20. Ya usados (no
repetir tema): una sola app, apuntarse, web del club, ranking, carné, Mi taller, mapa de la ruta, crear salida y
calendario.

| # | Tema (captura de la app) | Petición para Gemini |
|---|---|---|
| ~~1~~ | ~~Desayuno de la salida (la salida con sus paradas)~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: terraza de una venta de carretera en la Alpujarra a media mañana, mesa de madera con cafés, tostadas con tomate y cascos encima, cuatro motos aparcadas detrás. Todo eso abajo a la izquierda; arriba, monte y cielo tranquilos. |
| ~~2~~ | ~~El directo en ruta (el mapa con el grupo)~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: cinco motos en fila por una carretera de curvas de Sierra Nevada, vistas desde arriba y de lejos, en el tercio de abajo a la izquierda; arriba, cumbres con algo de nieve y cielo de tarde. |
| ~~3~~ | ~~Nadie se queda atrás (aviso de rezagado)~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: un motero parado en el arcén de una carretera de montaña mirando atrás, esperando a otro que asoma por la curva, abajo a la izquierda; arriba, ladera y cielo de atardecer. |
| ~~4~~ | ~~Peligros en la carretera (gravilla avisada)~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: curva de montaña con gravilla suelta en el asfalto y una moto que entra despacio, abajo a la izquierda; luz baja de mañana que hace brillar la gravilla; arriba, cielo limpio. |
| ~~5~~ | ~~Cortes y obras de la DGT~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: tres motos paradas ante unos conos naranjas de obra en una carretera comarcal de Almería, abajo a la izquierda; sin carteles con letras; arriba, sierra y cielo. |
| ~~6~~ | ~~Quiero unirme (gente nueva que encuentra grupo)~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: un motero solo llegando a una gasolinera de carretera al amanecer donde le esperan cuatro motos, abajo a la izquierda; arriba, cielo naranja tranquilo. |
| ~~7~~ | ~~Rutas abiertas con otros clubes~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: dos grupos de motos (unas ocho en total) juntándose en la explanada de un mirador del Cabo de Gata, abajo a la izquierda; arriba, el mar y el cielo de la mañana. |
| ~~8~~ | ~~Encuestas («¿dónde comemos?»)~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: tres moteros de pie junto a sus motos en la plaza de un pueblo blanco, uno señalando calle abajo, abajo a la izquierda; arriba, fachadas blancas y cielo de tarde. |
| ~~9~~ | ~~Avisos y noticias del club~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: un motero sentado en su moto aparcada, con el casco en el depósito, mirando el móvil al atardecer, abajo a la izquierda y sin cara visible; arriba, valle y cielo. |
| ~~10~~ | ~~Cuotas sin perseguir a nadie (tesorería)~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: la puerta abierta del local de un motoclub de pueblo, de piedra, con tres motos aparcadas delante a última hora, abajo a la izquierda; arriba, tejado y cielo tranquilo. |
| ~~11~~ | ~~Fotos de la salida (galería)~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: un grupo de seis moteros de espaldas haciéndose una foto con el móvil en un mirador sobre el desierto de Tabernas, abajo a la izquierda; arriba, cielo de atardecer. |
| ~~12~~ | ~~Gratis hasta mayo de 2027~~ | Foto de fondo para Jauría, con todo lo de antes. Escena: carretera recta que se pierde hacia la sierra en invierno, con dos motos al fondo a la izquierda, luz fría de mañana con el sol naranja saliendo; arriba, mucho cielo. |
| 13 | El tiempo de la ruta (lluvia o viento por tramos) | Foto de fondo para Jauría, con todo lo de antes. Escena: cuatro motos por una carretera de montaña con nubes oscuras que se acercan por la sierra, el grupo abajo a la izquierda con chaquetas impermeables y un rayo de sol naranja entre las nubes; arriba, sierra y cielo cargado, sin lluvia fuerte. |
| 14 | Antes de salir (ruedas, luces, depósito, papeles) | Foto de fondo para Jauría, con todo lo de antes. Escena: un motero agachado junto a la rueda delantera de su trail revisando la presión, en el aparcamiento de un pueblo a primera hora, casco en el suelo, abajo a la izquierda; arriba, fachadas y cielo claro. |
| 15 | Sin cobertura (la hoja de ruta, guardada en el móvil) | Foto de fondo para Jauría, con todo lo de antes. Escena: tres motos paradas en una pista ancha de la sierra, con un motero mirando su móvil, abajo a la izquierda, sin pantalla legible; arriba, monte y cielo enorme, ninguna señal de población. |
| 16 | Gasolineras de la ruta con el precio de hoy | Foto de fondo para Jauría, con todo lo de antes. Escena: una moto repostando en una gasolinera de carretera al amanecer, otra esperando detrás, abajo a la izquierda; surtidores sin precios ni letras legibles; arriba, cielo naranja tranquilo. |
| 17 | Las paradas de siempre (el bar de todos los domingos) | Foto de fondo para Jauría, con todo lo de antes. Escena: cuatro motos aparcadas ante la puerta de un bar de carretera con luz cálida dentro, cascos colgando de los manillares, abajo a la izquierda; sin cartel legible; arriba, fachada de piedra y cielo de mañana. |
| 18 | Si pasa algo (avisar al grupo y llamar al 112) | Foto de fondo para Jauría, con todo lo de antes. Escena: un motero parado en el arcén junto a su moto, con el casco puesto y las manos en el depósito, y otra moto frenando con calma detrás para ayudarle, abajo a la izquierda; sin accidentes ni nada peligroso; arriba, ladera y cielo. |
| 19 | Ya estoy en casa (avisar de que has llegado) | Foto de fondo para Jauría, con todo lo de antes. Escena: una moto aparcada ante la puerta de una casa de pueblo al anochecer, casco sobre el asiento y una ventana con luz cálida, abajo a la izquierda; arriba, tejados y cielo violeta apagado con un poco de naranja. |
| 20 | Invitar a alguien nuevo (por correo o por enlace) | Foto de fondo para Jauría, con todo lo de antes. Escena: dos moteros en la plaza de un pueblo blanco, uno con casco en la mano tendiendo la otra mano a un recién llegado junto a su moto, abajo a la izquierda, sin caras en primer plano; arriba, fachadas blancas y cielo de tarde. |

Escenas que encajan con cada tema:

| Tema de la publicación | Escena |
|---|---|
| Las salidas, quién va | Cuatro motos aparcadas en fila en una gasolinera de carretera al amanecer, esperando al resto |
| El mapa y la ruta | Una carretera de curvas en la Alpujarra vista desde arriba, con dos motos pequeñas en una curva |
| La web del club | Un grupo de seis motos rodando en fila por una recta del desierto de Tabernas al atardecer |
| El desayuno / la parada | Mesa de bar de carretera con cafés y tostadas, cascos encima, motos al fondo desenfocadas |
| Ranking y kilómetros | Cuentakilómetros de una moto con la carretera desenfocada detrás, sin marca |
| Gratis hasta mayo | Pueblo blanco de Almería con dos motos aparcadas en la plaza, luz de tarde |

## Referencias para Gemini (subirlas como imágenes)

- Las tres publicaciones del 15, 17 y 19/12/2026 (fondo liso): enseñan dónde va el texto, el móvil y las franjas.
- El lobo: `public/iconos/icono-512.png`.
- Colores: asfalto `#0B0908`, naranja `#F97316`, blanco hueso `#FBFAF9`. Letra de titulares: Barlow Condensed,
  negrita, cursiva y en mayúsculas; texto: Barlow. (Esto lo pone la plantilla; a Gemini solo le sirve para el tono.)
