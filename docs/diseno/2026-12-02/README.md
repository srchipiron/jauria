# Repaso visual: quitarle la pinta de «hecha con IA» (2/12/2026, v0.61.0)

Pedido por el dueño: «aplica lo de unslop al repaso visual de la app». La idea: que Jauría no parezca sacada de una
plantilla, sino hecha a mano por gente que rueda. La referencia de tono es `/novedades` (la carta en papel y la bitácora).

Capturas a 375 px (el ancho de un móvil normal): `antes-*.jpg` y `despues-*.jpg` de la portada, la web pública de un
club, el inicio del socio y una salida.

## Qué tenía pinta de IA

- **Brillos y resplandores sin motivo.** Un resplandor naranja fijo detrás de todas las pantallas, bordes de tarjeta que
  «se encendían» con un degradado, botones con halo de neón, una mancha difuminada detrás del móvil de muestra y otra en
  La Manada, y titulares con degradado.
- **Un icono delante de todo.** Doce cajas iguales con su icono en «Todo lo que trae», cuadrados de color con icono y
  halo en los pasos, en «Motoclubs / Grupos», en «Crea tu club» y en cada línea de las tarjetas de salida (reloj, chincheta,
  personas, ruta…).
- **Pastillas por todas partes.** «Para motoclubs…» en una pastilla con un punto que late; «Faltan 6 días» y «+190 puntos»
  en pastillas encima del cartel; insignias redondas con borde de color.
- **Todo en cajas iguales**, también las preguntas, los accesos del inicio (nueve baldosas con icono grande) y los
  enlaces a «Rutas abiertas» y «Mapa de clubes».
- **Estados vacíos de relleno**: el lobo en gris dentro de un recuadro de rayas.
- **Remates centrados** («¿Lo probáis en el club?») que se leen peor que alineados a la izquierda.

## Qué he cambiado y por qué

- **Fondo de asfalto, no de neón.** El resplandor se ha ido; queda un grano fino de asfalto. El color del club se guarda
  para lo que importa: el dorsal con el día, los botones y las franjas.
- **Tarjetas sencillas.** Un plano un poco más claro que el fondo, con un filo casi invisible. Sin sombras de colores.
  Los botones tienen una sombra seca debajo, como una pieza de verdad, en vez de un halo.
- **Títulos de apartado como en una hoja de ruta**: en mayúsculas estrechas y una raya fina que corre hasta el borde (antes,
  una barrita inclinada delante de cada uno).
- **Tarjeta de salida** sin iconos: «09:00 h · Gasolinera de la rotonda…», como se diría en voz alta, y debajo, en gris,
  cuántos vais y los kilómetros. El dorsal con la fecha sigue siendo lo que se ve primero.
- **La salida, como una hoja de ruta**: «Cuándo · Dónde · Plazas · Organiza» en pequeño a la izquierda y el dato a la derecha,
  separados por rayas finas. El título va en la letra de los titulares, grande.
- **Portada**: sin la pastilla que late; los pasos con su número grande (1, 2, 3) en vez de cajas con icono; «Lo que trae» y
  las preguntas como listas para leer; el remate alineado a la izquierda con una franja de color arriba.
- **Web del club**: la foto del club sigue de protagonista; el lugar y el año van como rótulo, el lema entre comillas (es
  una frase suya), y el contacto en botones rectos.
- **Inicio**: en el cartel de la próxima salida, «Faltan 6 días · +190 puntos» en una línea de rótulo en vez de pastillas;
  los avisos (fotos, Mi taller) con una raya de color al margen en vez de cajas teñidas; la tarjeta de rango sin degradado;
  y lo de abajo (encuestas, carné, taller…) como una lista corta en dos columnas.
- **Insignias** más pequeñas y rectas (como una etiqueta, no una pastilla). **Estados vacíos**: una línea tranquila al margen.

Lo que no se ha tocado: el tamaño de los botones (44 px o más), la letra de 16 px en los campos, el contraste, el menú de
abajo, los mapas, el carné holográfico y todo lo que hay por detrás (reglas, permisos, puntos y datos).

## Segunda tanda: el panel de la junta y La Manada (v0.61.5)

Capturas `antes-junta`, `antes-manada-tu`, `antes-manada-clasificacion` y sus `despues-*`.

- **Pestañas** («Tú · Clasificación · Reglas»): subrayadas con el color del club, en vez de una pastilla naranja rellena.
- **Tu rango**: sin el resplandor del color del rango; un plano con una raya de ese color arriba. La barra, de un solo
  color, y las cifras (salidas, km, retos) en fila con rayas finas en vez de tres cajitas.
- **Gana puntos ahora**: una lista con rayas; qué hacer a la izquierda y lo que da a la derecha, grande. Sin cajas teñidas,
  iconos en cuadrados ni pastillas.
- **Clasificación**: lista con rayas y el puesto en número gordo; tu fila con una raya de color al margen. El podio, como
  cajones con su raya arriba. «Temporada / Desde siempre» como interruptor recto. La Liga de clubes, igual.
- **Panel de la junta**: «Te espera» con una raya naranja al margen; «Web del club», «Plan» y «Hablar en ruta» como lista
  con rayas e icono pequeño; «Ir directo a» en dos columnas de texto (antes, once botones con caja); las listas de
  noticias, invitaciones y socios, con rayas y sin caja redonda.

## Para la próxima

Quedan algunas cajas teñidas en pantallas sueltas (cuotas, taller, avisos), y la tabla «Frente a tu grupo de siempre»
se hace muy larga en el móvil. Se pueden ir pasando a este mismo estilo poco a poco.

## Tema claro (v0.62.0) y elegirlo a mano (v0.62.2)

- La app tiene tema claro: fondo de papel (`#f4f0ea`), letra casi negra, tarjetas blancas y el color del club. De partida
  sigue lo que tenga el móvil; en Perfil → «Cómo se ve» se elige «Como el móvil», «Claro» u «Oscuro» y se queda así en
  ese móvil.
- Lo que va sobre una foto (cabecera del club, próxima salida del inicio, carné, «En boxes») se queda oscuro en los dos:
  el velo oscuro es lo que deja leer el nombre sobre la foto.
- En claro, el color del club como letra y los colores de rangos y logros se oscurecen un poco para que se lean sobre
  papel; como fondo de botones siguen igual.
- Las rayas finas de toda la app usan un «tono» que es blanco en oscuro y tinta en claro, así funcionan en los dos.
