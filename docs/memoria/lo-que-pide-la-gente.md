# Lo que pide la gente

Mensajes de moteros de fuera (foros, redes) que el dueño nos pasa para contestarles. Se apuntan aquí para saber qué
preocupa y qué se pide, y pulir la app con eso. Sin nombres ni apodos de quien escribe: solo dónde, cuándo, qué dijo
(resumido, con alguna frase literal) y qué se le contestó o se hizo.

Antes de decidir algo de una pantalla, buscar aquí: `grep -n -i "palabra" docs/memoria/lo-que-pide-la-gente.md`.

## Lo que más se repite

| Tema | Veces | Qué hacer con ello |
|---|---|---|
| Privacidad de la ubicación en directo | 2 | Que se vea claro quién la ve y cuándo se acaba |
| No depender del móvil en ruta | 1 | La app ayuda antes y después; en ruta, lo mínimo |
| Moteros sin grupo que buscan con quién salir | 1 | Dar a conocer «Rutas abiertas» y el calendario de concentraciones |

## Mensajes

### 10/12/2026 · foro · ubicación en directo y avisos sin señal

- **Pide:** que quede muy claro quién puede ver la ubicación y que deje de compartirse al acabar la salida, para que «el
  enlace del grupo no se convierta sin querer en un localizador permanente». En los avisos, distinguir bien «última
  posición recibida hace X minutos» de «se ha quedado atrás», para saber qué ve de verdad el que cierra antes de
  ponerse a buscar a nadie. Pregunta cómo se presenta la pérdida de señal. Le importa más que los rangos y logros.
- **Ya lo hace la app:** solo se comparte si pulsas «Compartir mi ubicación»; la ven quienes van a la salida y quien la
  organiza; se borra al dejar de compartir y como mucho a las 6 h; en Android, aviso fijo con «Parar». Sin señal más de
  5 min: en gris en el mapa y «señal hace…»; «se ha quedado atrás» es aparte (más de 5 km de quien abre) y solo lo ven
  quien abre y quien cierra.
- **Hecho (v0.87.1):** bajo «Compartir mi ubicación» pone quién la ve y cuándo se borra, no solo en `/privacidad`.

### 10/12/2026 · foro · seguimiento: señal antigua frente a distancia (mismo forero de la ubicación)

- **Dice:** que el «Parar» y el borrado a las 6 h responden a lo que preguntaba. Propone dos pruebas con móviles quietos
  antes de llevarlo a una salida: (1) quien abre sigue avanzando y del otro solo queda una posición antigua: ¿se quita
  el aviso de distancia y queda solo el de señal antigua?; (2) distinguir «ha dejado de compartir» de «no recibimos
  datos», para que parar a propósito no parezca una incidencia.
- **Ya lo hace la app (`lib/rezagados.ts`):** (1) sí: con más de 5 min sin posición solo sale «sin señal desde hace X
  min» y no se calcula la distancia con una posición vieja; la distancia («a X km de quien abre») solo se mira con
  posiciones frescas. (2) sí: «Dejar de compartir» borra la posición en el acto, así que esa persona sale del mapa y no
  provoca aviso; «sin señal» solo es para quien sigue compartiendo y deja de llegar.
- **Contestado:** que las dos pruebas son las buenas y que la app ya se porta así; que lo probamos con móviles quietos.
- **Idea para pulir:** quien cierra no se entera de que alguien paró a propósito (simplemente desaparece). Una línea
  discreta «X ha dejado de compartir» en la lista, sin alarma ni vibración, lo dejaría claro. Pendiente de ver si
  alguien más lo pide.
- **Hecho (v0.89.22):** debajo de la lista del directo, «X ha dejado de compartir (hace N min)», sin alarma ni vibración;
  se queda una hora. Solo lo ve quien tenía la pantalla abierta cuando paró (no se guarda nada nuevo).

### 10/12/2026 · foro · «En ruta» y el GPS del móvil

- **Dice:** que lo de «En ruta» va a costar mucho y que no ve forma buena de afinarlo con el GPS del móvil; que quita
  magia al control humano de la ruta; que no hay que «informatizar» todo porque acabas más pendiente de la app que de la
  carretera. En tono constructivo.
- **Contestado:** la ruta la llevan quien abre y quien cierra, como siempre; la app ayuda antes (quién viene, punto,
  track) y después (fotos); ver dónde va cada uno es voluntario y para el que cierra.
- **Idea para pulir:** en ruta, pantallas con lo mínimo y nada que obligue a mirar el móvil; no meter más avisos en
  marcha.

### 10/12/2026 · foro · gente sin grupo

- **Pide:** que alguien que no tiene con quien salir pueda instalarse la app, buscar salidas y hablar con el organizador
  para apuntarse. Sugiere preguntar también en el subforo de motos.
- **Ya lo hace la app:** `/rutas` (Rutas abiertas, públicas, por provincia), `/concentraciones`, la página pública de
  cada salida abierta con «Quiero ir» (mensaje al organizador) e inscripción sin cuenta si la salida la tiene.
- **Idea para pulir:** hay pocas salidas abiertas todavía; animar a los clubes a marcar salidas como abiertas. La
  portada ya enlaza «Rutas abiertas» arriba y enseña las próximas.
- **Hecho (v0.89.9):** quien lleva una salida la abre de un toque desde «Compartir la salida» («Abrirla a todo el
  mundo»), sin tener que acordarse de la casilla al crearla.
- **Hecho (v0.89.40):** y también como paso de «Prepara la salida», justo después de crearla.
- **Hecho (v0.89.50):** quien no tiene grupo se suscribe desde su calendario a las rutas abiertas de su provincia
  (abajo en «Rutas abiertas» y en `/clubes/<provincia>`): las nuevas le salen solas sin entrar en la app.
