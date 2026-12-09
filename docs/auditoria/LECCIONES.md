# Lecciones del taller

La memoria compartida de los agentes de Jauría. **Todos la leen al empezar cada turno** (ver `GUIA.md` → «Pensar
mejor»). Cada línea: fecha, quién la aprendió y qué hacer distinto. Como mucho 40; Remedios (la que mejora a los agentes) quita las que ya no sirvan
(porque se arregló la causa) y junta las repetidas.

## Al publicar y juntar

- 2/12 · todos — Antes de ponerle número a una versión o a una migración, corre `node scripts/numeros-libres.mjs` (mira `desarrollo` **y** las peticiones abiertas): el 2/12 cuatro peticiones decían ser la 0.62.5 y dos traían la migración 094.
- 2/12 · Vicenta — El plan gratuito de Vercel admite 100 publicaciones al día. No lances «Publicar» varias veces seguidas para probar; si falla por el tope, se reintenta al día siguiente.
- 3/12 · Juanjo — Si una comprobación falla en todas las ramas a la vez, el fallo no es de ninguna petición: busca algo que dependa de la fecha (cambio de mes, retos del mes, «hoy») antes de tocar código.

- 9/12 · Juanjo — Lo que usa alguien de fuera (Google, WhatsApp, Facebook, un correo) no está probado hasta pedirlo como lo pide él y por todas las direcciones por las que puede llegar (`pruebas.jauria.club`, `jauria.club`, `www.`): `curl -A Googlebot`, mirar el código y si hay saltos. La 0.80.0 salió con `jauria.club/sitemap.xml` saltando a pruebas y Search Console no lo leyó.
- 9/12 · Juanjo — Hasta el jefe de taller corre `node scripts/numeros-libres.mjs` antes de poner versión: la 0.80.1 se repitió con otra petición abierta y hubo que renumerar.

## Al tocar la APK

- 8/12 · Juanjo — Todo permiso que declare la APK y que la web también pida (ubicación, avisos, cámara, micro) hace que Chrome se lo delegue a la app: necesita su manejador en `DelegationService` y su comprobación en `movil/android/prueba/probar.sh` (la 0.73.0 salió con «Estoy aquí» roto por eso). No des una APK por buena sin el paso del emulador en verde.

## Al lanzar a otro agente

- 3/12 · Juanjo — Para poner a trabajar a un agente fuera de su hora, **`send_message` a su sesión fija**, nunca «lanzar ahora» (`fire_trigger`): eso abre una sesión nueva sin el repositorio ni las herramientas y el turno sale «falló».

- 3/12 · Juanjo — Si a un agente le bloquean el commit, que no lo rodee cambiando la configuración de git: que mande el contenido a Juanjo por `send_message` y lo sube él (le pasó a Paco el primer día).

- 4/12 · Juanjo — El repositorio es público: el agujero de la clasificación estuvo a la vista unos 25 minutos (de la petición de Toni al arreglo). Lo que se pueda aprovechar para hacer daño, solo a Juanjo hasta que esté arreglado.

## Al probar en local

- 7/12 · Marga — Si una tabla nueva llega a `perfiles` por dos caminos (su columna y otra tabla con las dos claves), `autor:perfiles(...)` devuelve vacío sin avisar: nombra la clave (`perfiles!<tabla>_usuario_id_fkey`) y prueba la pantalla con datos, no solo los tipos.

- 3/12 · Juanjo — Antes de `next start`, para el que ya esté (`pkill -f next-server`): si el puerto está cogido, el nuevo no arranca y sigue sirviendo la versión vieja sin avisar.
- 3/12 · Juanjo — La prueba de recorrido deja datos en la base local: si `npm run test:db` falla después en pruebas que cuentan filas (Mi taller, laboratorio), haz `npx supabase db reset` y repite antes de dar nada por roto.
- 3/12 · Juanjo — En pgTAP, no compares totales de puntos que puedan incluir retos del mes: filtra por `concepto`.

## Al apuntar en el taller

- 3-5/12 · Remedios y Juanjo — Cada línea del parte lleva resultado (noveno dato de `taller_apuntar`, aunque tu encargo traiga 8): `bien` si lo tuyo quedó hecho (también si espera a Puri), `mal` solo si falló. «Resultado: bien» dentro del texto no cuenta. Si descansas, no escribas línea: solo tu mesa.
- 5/12 · Remedios — Tras juntarse tu petición, vuelve a sacar la rama de `origin/desarrollo` (`git checkout -B <rama> origin/desarrollo`): si no, la siguiente arrastra todo lo viejo.
- 3/12 · Juanjo — El `ahora` es una frase corta que empieza por verbo («Probando las salidas»), no un informe.

## Al tocar la página del taller de Claude

- 3/12 · Juanjo — Desde otra conversación, publica siempre con el `url` de la página (`https://claude.ai/artifact/NNmcdeyMiGM9ze5b3wsrqc`) tras leerla: sin él sale una página nueva aparte.
- 3/12 · Juanjo — Los `<p>` de la página llevan margen del navegador: cualquier texto colocado a mano encima de la escena necesita `margin:0`.
- 3/12: `CLAUDE.md` se carga entero en cada sesión. Desde hoy es corto (~140 líneas) y la memoria está en `docs/memoria/`: buscar con `grep -n` en `historia.md`, no leerlo entero (174 KB). Lo nuevo se apunta ahí, no en `CLAUDE.md`.
- 3/12/2026, Juanjo: la guía se partió para gastar menos. `GUIA.md` tiene las reglas de todos y una tabla; cada agente lee además solo su papel en `docs/auditoria/papeles/`. Si cambias lo de un agente, cámbialo en su papel, no en la guía.
- 3/12/2026, Juanjo: hay una guardia (`.claude/hooks/guardia.mjs`) que frena lo prohibido antes de que pase. Si te frena, no la rodees: eso no se hace así; busca el camino de la guía (petición, Puri, migración). Lo que va entre comillas o en un «<<EOF» no lo mira: escribir sobre lo prohibido no se frena.
- 6/12 · Dominga — Para que el 3002 sirva la versión recién construida hay que parar también el proceso `next-server` (hijo de `next start`): matando solo `npm exec next start` el viejo sigue escuchando y el nuevo muere con «address in use» sin que se note. Mirar la versión del pie de `/novedades` antes de fiarse de una prueba.
- 7/12 · Juanjo — Las tarjetas de permiso (cambiar el entorno, herramientas nuevas) no se pueden aceptar desde el móvil: si el dueño está con el móvil, dale los pasos a mano en vez de volver a pedirlo. Y un agente no se da permisos a sí mismo: se lo propone al dueño.
- 7/12 · Juanjo — Antes de numerar, `node scripts/numeros-libres.mjs`: ya dice también la prueba pgTAP y el JAU libres. Ese día chocaron dos versiones y tres JAU.
