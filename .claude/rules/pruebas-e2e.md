---
paths:
  - "e2e/**"
  - "playwright.config.ts"
---

# Al tocar las pruebas de recorrido

- Un solo trabajador (comparten la base de ejemplo). Lanzar una con `npx playwright test -g "nombre" --trace off`.
- Tras pulsar un enlace del menú, esperar a la pantalla nueva (`waitForURL` y algo suyo) antes de seguir.
- El tutorial se apaga con `sinTutorial` (`jauria:sin-tutorial`); los diálogos de confirmar se aceptan en el `beforeEach`.
- Si una prueba cambia datos de un club (tipo, privado…), dejarlo como estaba en un `finally` con la clave de servicio.
- La clasificación del ranking está en la pestaña «Clasificación»; el día en `ElegirFecha` con `[data-dia="AAAA-MM-DD"]`.
- Tras ~40 minutos seguidos el servidor de desarrollo se pone lento: reiniciar `npm run dev` antes de una tanda entera.
- En el 3002 puede quedar una versión vieja construida: mirar la versión del pie antes.
- En la nube, si Playwright pide `chromium_headless_shell-1248` y no está, enlazarlo a la `-1243` (`ln -sfn`).
- `socio4@demo.test` es de la prueba de recorrido: no apuntarlo a nada en el seed. Las pruebas cuentan filas del seed: si
  cambia, revisarlas.
- Todo de una vez, como en GitHub: `bash scripts/comprobar-todo.sh`.
