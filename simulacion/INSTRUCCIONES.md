# Simulación del club «Lobos del Cabo» — cómo se hace una ronda

Pedido por el dueño el 25/11/2026: simular un motoclub de verdad en el sitio de pruebas (perfiles, mensajes,
problemas, movidas, rutas, fotos…) durante 2 o 3 días, con un registro por usuario, para analizarlo después y
mejorar Jauría. **Todo es inventado** y va **solo** al sitio de pruebas (`https://jauria-pruebas.vercel.app`).

- Personajes: `personajes.json` (personalidad, forma de escribir, costumbres y «movidas» de cada uno).
- Motor: `motor.mjs`. Cada personaje entra con su propia cuenta y hace las cosas por las mismas reglas que la app.
- Registros: `registros/<clave>.jsonl` (lo que hizo cada uno, con lo que pensaba y si salió bien), `todo.jsonl`,
  `errores.jsonl` y capturas `captura-*.png` cuando una pantalla falla. Las observaciones de cada ronda, en
  `registros/observaciones.md`.

## Una ronda (cada 3 horas, más o menos)

1. `node simulacion/motor.mjs estado > simulacion/rondas/estado-actual.json` y leerlo entero.
2. Mirar la hora (`ahora`): quién estaría despierto y con el móvil a esa hora según sus `costumbres`. De
   madrugada, casi nadie; por la tarde-noche, más. Elegir **de 4 a 9 personajes** y **de 8 a 25 acciones**.
3. Escribir `simulacion/rondas/<AAAA-MM-DD-HHMM>.json`: una lista de acciones, en orden, **en personaje**:
   - Responder a lo que se dijo antes en el chat (es una conversación que sigue), con la forma de escribir de cada
     uno. Nada de mensajes genéricos: nombres, sitios de Almería reales (Cabo de Gata, Níjar, Los Escullos,
     Tabernas, Sierra Alhamilla, Alpujarra, Filabres, Mojácar…), motos, bares, averías, el tiempo.
   - Que pasen cosas de un club de verdad, y también las **movidas** de cada personaje: trucos con los puntos,
     broncas, alguien que no encuentra algo, una foto que no toca, alguien que se apunta y no va, el nuevo que
     pregunta, la junta que modera, una salida que se cancela por viento…
   - Las salidas siguen el calendario de verdad: el **sábado 28 y el domingo 29 de noviembre** hay salidas; ese día
     los que van marcan «Estoy aquí» cerca de la hora (de 2 h antes a 1 h después), después se pasa lista, se suben
     fotos y se vota la moto del día. Las acciones que no se pueden hacer todavía, se dejan para su momento.
   - En `piensa`, una frase de lo que siente o quiere esa persona (sirve para el análisis: «no encuentro dónde se
     ve el punto de encuentro», «quiero mis puntos», «qué pesado este»).
4. `SIM_RONDA=<AAAA-MM-DD-HHMM> node simulacion/motor.mjs ejecutar simulacion/rondas/<AAAA-MM-DD-HHMM>.json`
5. `node simulacion/motor.mjs visitar` (3 personajes al azar recorren las pantallas en tamaño móvil).
6. Añadir a `registros/observaciones.md` un apartado con la hora: qué ha pasado, **qué ha fallado y por qué**
   (leer `errores.jsonl`: separar lo que la app frena bien —una regla que funciona, como un truco de puntos
   rechazado— de lo que es un fallo de verdad o algo mal pensado), qué echaría en falta un usuario real y
   tiempos lentos (más de 2 s).
7. No arreglar nada del código durante la simulación: solo observar y apuntar. El análisis se hace con el dueño.

## Acciones (campo `hace`; `quien` = clave del personaje)

Para referirse a algo creado en la misma ronda: `"guardar_como": "nombre"` en la acción que lo crea y `"$nombre"`
después. Si no, los `id` que salen en el estado.

| hace | campos |
|---|---|
| `escribir` | `canal` (`general`, `junta`, `salida`, `noticia`), `sobre` (id de la salida o noticia), `texto` |
| `leer` | `canal`, `sobre` (marca la conversación como vista) |
| `borrar_mensaje` | `mensaje` |
| `publicar_noticia` | `titulo`, `cuerpo`, `visibilidad` (`socios`/`publica`), `fijada`, `fotos` (número) |
| `leer_noticia` | `noticia` («Lo he leído») |
| `crear_salida` | `titulo`, `dias` (desde hoy) y `hora` («09:30»), `punto`, `lat`, `lon`, `puntos` ([[lat,lon]…] puntos de paso de la ruta), `descripcion`, `plazas`, `abierta`, `solo_para` ([tipos]), `comida`, `precio`, `dificultad` (`facil`/`media`/`exigente`), `repostaje`, `vuelta`, `llevar` |
| `editar_salida` | `salida`, `campos` ({…}), y si cambia la fecha `dias`+`hora`; `puntos` para cambiar la ruta |
| `cancelar_salida` | `salida` |
| `apuntarse` / `borrarse` / `me_interesa` | `salida` |
| `estoy_aqui` | `salida`, `desde_casa` (true = a 5 km, para probar el truco) |
| `pasar_lista` | `salida`, `fueron` ([claves]) |
| `hacer_oficial` | `salida` |
| `subir_foto` | `salida`, `n` (1-6), `pie`, `meme` (true = foto que no toca) |
| `votar_moto` | `salida`, `a` (clave) |
| `crear_encuesta` | `pregunta`, `opciones` ([textos]), `varias`, `dias_para_cerrar` |
| `votar_encuesta` | `encuesta`, `opciones` ([números desde 1]) |
| `denunciar` | `tipo` (`mensaje`, `foto`, `perfil`, `salida`, `noticia`, `encuesta`), `ref` (id), `contra` (clave), `motivo` |
| `atender_denuncia` | `denuncia`, `estado` (`resuelta`/`descartada`) |
| `borrar_foto` | `foto` |
| `bloquear` | `a` (clave) |
| `moderar_perfil` | `a`, `foto`, `moto`, `textos` (true/false) |
| `cambiar_perfil` | `mote`, `sobre_mi`, `moto`, `moto_tipo`, `localidad`, `foto` (`nueva`/`quitar`), `foto_moto` (`nueva`) |
| `avisar_problema` | `texto` (llega a la administración de Jauría) |
| `crear_cuota` / `marcar_pagada` | `nombre`, `importe`, `vence` (AAAA-MM-DD) / `cuota`, `de` (clave) |
| `cambiar_rol` | `a`, `rol`, `cargo` |
| `quiero_unirme` | (sin cuenta) `nombre`, `email`, `telefono`, `moto`, `mensaje`, `traido_por` (clave) |
| `alta_nuevo` | (quien es de la junta) `persona`: {clave, nombre, mote, rol, tipo, moto, localidad, fotos, personalidad, estilo} |
| `salir_del_club` | — |

Ejemplo:

```json
[
  { "quien": "curvas", "hace": "crear_salida", "titulo": "Vuelta al Cabo de Gata", "dias": 3, "hora": "09:00",
    "puntos": [[36.9667, -2.2064], [36.8337, -2.0796], [36.7487, -2.1112], [36.9667, -2.2064]],
    "comida": "Bar del Pozo de los Frailes", "dificultad": "facil", "guardar_como": "cabo",
    "piensa": "Ruta tranquila para que venga la nueva" },
  { "quien": "gaviota", "hace": "apuntarse", "salida": "$cabo", "piensa": "¡Con comida, voy seguro!" },
  { "quien": "pepe", "hace": "escribir", "canal": "general", "texto": "donde se ve donde quedamos el sabado",
    "piensa": "No encuentro el punto de encuentro" }
]
```
