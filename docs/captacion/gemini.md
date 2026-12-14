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
- La mitad izquierda debe quedar tranquila (cielo, asfalto, montaña desenfocada): ahí va el titular.
- La mitad derecha, de arriba a abajo, la tapará un móvil: lo importante de la foto, abajo o en el centro-izquierda.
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
