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

## 5. Las pantallas nuevas de estos días

`revisada-cartel-robada-claro-375.jpg`, `revisada-libro-socios-claro-1366.jpg`.

Revisadas en claro y oscuro, a 375 y 1366 px, y con la comprobación de contraste y nombres: `/cuentas`, «Descargar mis
datos» en Perfil, la ficha antirrobo de Mi taller, el cartel `/robada/<cartel>`, `/actas`, una acta, `/actas/libro` y
`/junta/libro-socios`. Todas pasan la comprobación en los dos temas, y ninguna se sale por los lados ni corta texto.
Ya nacieron con el estilo nuevo (rayas, rótulos, sin cajas teñidas). Solo dos retoques en Mi taller: los ejemplos de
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
