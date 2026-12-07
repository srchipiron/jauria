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

## 4. Accesibilidad de junta, chat, Ranking y administración (v0.69.4)

- La comprobación de contraste y nombres (la de la v0.62.10) pasa ahora también por el panel de la junta, el chat, las
  tres pestañas del Ranking, los logros y la administración, en claro y oscuro.
- Lo que salió, todo en claro: los colores de rangos y logros (plata, bronce, «Exclusiva» en rosa…) se leían a 1,5:1
  o 3:1 sobre el papel. Ahora se oscurecen de verdad (antes era un filtro, que engañaba a la comprobación) y llegan a
  4,5:1. Las etiquetas rojas y verdes de estado de la administración, igual.
