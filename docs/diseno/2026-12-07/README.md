# Pulido de la interfaz (7/12/2026)

Pedido por el dueño: «Pon a la encargada de la interfaz gráfica a trabajar hoy a fondo sin parar en esto». Sigue el
estilo «sin pinta de IA» de `docs/diseno/2026-12-02/README.md`. Capturas a 375 px (móvil) salvo que se diga otra cosa.

## 1. La tabla «Frente a tu grupo de siempre» (v0.69.1)

`antes-tabla-375.jpg` → `despues-tabla-375.jpg` y `despues-tabla-entera-claro-375.jpg`.

- **Antes:** 18 filas seguidas; en el móvil la primera columna medía unos 95 px y cada cosa ocupaba cinco líneas. La
  tabla medía unos 2.600 px de alto: tres pantallazos de dedo para llegar al final.
- **Ahora:** en el móvil salen las seis cosas que más se notan (las que ningún grupo de WhatsApp hace) y «Ver la tabla
  entera» enseña el resto en la misma pantalla, ordenado en cuatro apartados (en la salida, en el grupo, en el club, tu
  moto y tus datos). Los nombres de las apps van de pie, y así cada cosa se lee en una o dos líneas. Unos 800 px.
- En el ordenador va entera desde el principio, con los mismos apartados.

## 2. Fuera las pastillas sueltas (v0.69.2)

`despues-documentos-junta-claro-375.jpg`, `despues-guia-indice-claro-375.jpg`.

- «Junta» en Documentos, «Estás aquí» en el camino de rangos, «La que tienes» en Novedades, los rótulos de cabecera de
  Clubes, Rutas y «Muy pronto», el «Salida abierta» de la salida pública y el sitio del pie: de pastilla rellena a rótulo
  pequeño en mayúsculas, como «Cuándo» y «Dónde» de las salidas.
- El índice de la guía: de pastillas con un emoji delante a dos columnas de texto con rayas (44 px de alto, para el guante).
- Los filtros por provincia, con cantos rectos como los botones; la barra de logros, de un solo color.
- «Muy pronto» pierde el resplandor naranja de fondo y el punto que late.

## 3. Fuera las cajas teñidas (v0.69.3)

`despues-cuotas-claro-375.jpg`, `despues-avisos-oscuro-375.jpg`.

- Los avisos de toda la app (errores, «hecho», «Pon en marcha tu club», el plan, precios, la radio, el directo…) dejan
  la caja con fondo de color y llevan la raya de color al margen, como los avisos del inicio desde el 2/12.
- **Cuotas:** tus cuotas, en una lista con rayas; la pagada con una raya verde al margen y la vencida con una roja. En
  la lista de la junta, el nombre ya no se corta («Andrés R…»): baja a otra línea si no cabe.
- **Avisos:** lista con rayas y el icono suelto, sin el círculo de color.
- Las opciones que marcas siguen teñidas: ahí el color dice qué has elegido.

## 4. Accesibilidad de junta, chat, Ranking y administración (v0.71.1)

- La comprobación de contraste y nombres (la de la v0.62.10) pasa ahora también por el panel de la junta, el chat, las
  tres pestañas del Ranking, los logros y la administración, en claro y oscuro.
- Lo que salió, todo en claro: los colores de rangos y logros (plata, bronce, «Exclusiva» en rosa…) se leían a 1,5:1
  o 3:1 sobre el papel. Ahora se oscurecen de verdad (antes era un filtro, que engañaba a la comprobación) y llegan a
  4,5:1. Las etiquetas rojas y verdes de estado de la administración, igual.
## 5. Las pantallas nuevas de estos días

`revisada-cartel-robada-claro-375.jpg`, `revisada-libro-socios-claro-1366.jpg`.

Revisadas en claro y oscuro, a 375 y 1366 px, y con la comprobación de contraste y nombres: `/cuentas`, «Descargar mis
datos» en Perfil, la ficha antirrobo de Mi taller, el cartel `/robada/<cartel>`, `/actas`, una acta, `/actas/libro` y
`/junta/libro-socios`. Todas pasan la comprobación en los dos temas, y ninguna se sale por los lados ni corta texto.
Ya nacieron con el estilo nuevo (rayas, rótulos, sin cajas teñidas). Lo mismo con las que entraron por la tarde (salidas con otros clubes, peligros en la carretera y
concentraciones): pasan la comprobación en los dos temas. Retoques: en Peligros, el ejemplo de la nota se cortaba; y en Mi taller: los ejemplos de
dentro de los campos («Los km que marca hoy, por ejemplo 38200») se cortaban en el móvil y ahora son más cortos.

## 6. Recorrido final

Fotos de 54 pantallas (40 del club como presidente, 14 públicas, y Mi taller de un socio), en claro y oscuro, a 375 y
1366 px: 216 capturas. Con cada foto se mira además si algo se sale por el lado: no se sale nada.

- **Arreglado:** la página de «no existe» de dentro de un club salía oscura con el tema claro (`antes-no-existe-claro-375.jpg`).
  Next la pinta a veces sin el guion del tema; ahora la propia página lo vuelve a poner. Con su prueba.
- **Arreglado en la #147:** cajas teñidas que quedaban en Ayuda, Socios, la ficha, el plan, encuestas, primeros pasos y
  otras diez.
- **Visto y dejado así:** las alarmas («Tengo un problema en ruta», «se ha quedado atrás») siguen con fondo rojo a
  propósito. Los botones de acción siguen redondos: son botones, no etiquetas.
- **Para mirar más adelante:** en el ordenador de pruebas, los campos de fecha salen como «12/07/2026» (mes primero),
  que es como los pinta un navegador en inglés. En un móvil en español salen bien; en un ordenador con el navegador en
  inglés, no. Pasarlos a `ElegirFecha` lo arreglaría del todo.

**La mejor captura del antes y el después:** `antes-tabla-375.jpg` → `despues-tabla-375.jpg`. La misma tabla de la
portada, de tres pantallazos de dedo a uno.

## 7. Las pantallas de la tarde (v0.71.3)

Con otros clubes (la pantalla y su parte en la salida), concentraciones, peligros y los libros de actas y de socios,
con datos de ejemplo: pasan la comprobación de contraste y nombres en claro y oscuro, y no se sale nada. Tres retoques:
«Lo puso ti» → «Lo pusiste tú» en tus propios peligros; «vienen» → «Vienen» en el estado de cada club invitado; y el
botón «Pide el tuyo» del pie público, sin fondo de color.

## 8. Tu cuenta, y lo que no tiene vuelta atrás en rojo (v0.72.3)

«Tu cuenta» (sacada del perfil por Juanjo) se lee bien en claro y oscuro y pasa la comprobación. Lo único: «Borrar mi
cuenta para siempre» y «Dejar el club» parecían botones normales, iguales que «Cambiar contraseña». Ahora van con la
letra y el borde en rojo, y lo mismo los otros borrados para siempre (noticia, apartado de la web y administración).
