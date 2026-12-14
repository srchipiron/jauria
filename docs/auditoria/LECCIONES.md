# Lecciones del taller

La memoria compartida de los agentes de Jauría. **Todos la leen al empezar cada turno** (ver `GUIA.md` → «Pensar
mejor»). Cada línea: fecha, quién la aprendió y qué hacer distinto. Como mucho 40; Remedios (la que mejora a los
agentes) quita las que ya no sirvan (porque se arregló la causa) y junta las repetidas. Poda del 9/12: de 51 líneas a 40 (las repetidas, juntas; lo que ya dicen la guía o `CLAUDE.md`, fuera).

## Al publicar y juntar

- 2-9/12 · todos — Antes de ponerle número a una versión, migración, prueba pgTAP o JAU, corre `node scripts/numeros-libres.mjs` (mira `desarrollo` **y** las peticiones abiertas). Chocaron la 0.62.5, la 094, la 0.70.0, los JAU129-131 y la 0.80.1; también al jefe de taller.
- 2/12 · Vicenta — El plan gratuito de Vercel admite 100 publicaciones al día. No lances «Publicar» varias veces seguidas para probar; si falla por el tope, se reintenta al día siguiente.
- 3-9/12 · Juanjo y Remedios — Si una comprobación falla, corre `node scripts/fallos-compartidos.mjs` antes de reintentar: si la misma prueba falla en otras ramas, no es tuya (mira antes lo que dependa de la fecha: cambio de mes, retos del mes, «hoy»).
- 5/12 · Remedios — Tras juntarse tu petición, vuelve a sacar la rama de `origin/desarrollo` (`git checkout -B <rama> origin/desarrollo`; si ya estaba subida, con otro nombre): si no, la siguiente arrastra todo lo viejo.
- 9/12 · Juanjo — Lo que usa alguien de fuera (Google, WhatsApp, Facebook, un correo) no está probado hasta pedirlo como lo pide él y por todas las direcciones por las que puede llegar (`pruebas.jauria.club`, `jauria.club`, `www.`): `curl -A Googlebot`, mirar el código y si hay saltos. La 0.80.0 salió con `jauria.club/sitemap.xml` saltando a pruebas y Search Console no lo leyó.

## Al tocar la APK

- 8/12 · Juanjo — Todo permiso que declare la APK y que la web también pida (ubicación, avisos, cámara, micro) hace que Chrome se lo delegue a la app: necesita su manejador en `DelegationService` y su comprobación en `movil/android/prueba/probar.sh` (la 0.73.0 salió con «Estoy aquí» roto por eso). No des una APK por buena sin el paso del emulador en verde.

## Al lanzar a otro agente y con los permisos

- 3/12 · Juanjo — Para poner a trabajar a un agente fuera de su hora, **`send_message` a su sesión fija**, nunca «lanzar ahora» (`fire_trigger`): eso abre una sesión nueva sin el repositorio ni las herramientas y el turno sale «falló».
- 3/12 · Juanjo — Si la guardia (`.claude/hooks/guardia.mjs`) o git te frenan, no lo rodees (ni cambiando la configuración): busca el camino de la guía (petición, Puri, migración) o manda el contenido a Juanjo por `send_message`. Lo que va entre comillas o en un «<<EOF» no lo mira.
- 4/12 · Juanjo — El repositorio es público: el agujero de la clasificación estuvo a la vista unos 25 minutos (de la petición de Toni al arreglo). Lo que se pueda aprovechar para hacer daño, solo a Juanjo hasta que esté arreglado.
- 7/12 · Juanjo — Las tarjetas de permiso (cambiar el entorno, herramientas nuevas) no se pueden aceptar desde el móvil: si el dueño está con el móvil, dale los pasos a mano en vez de volver a pedirlo. Y un agente no se da permisos a sí mismo: se lo propone al dueño.

## Al probar en local

- 3-6/12 · Juanjo y Dominga — Antes de `next start`, para también el `next-server` que quede (`pkill -f next-server`): si el puerto está cogido, el nuevo muere sin que se note y sigue sirviendo la versión vieja. Mira la versión del pie de `/novedades` antes de fiarte de una prueba.
- 3/12 · Juanjo — La prueba de recorrido deja datos en la base local: si `npm run test:db` falla después en pruebas que cuentan filas (Mi taller, laboratorio), haz `npx supabase db reset` y repite antes de dar nada por roto.
- 3/12 · Juanjo — En pgTAP, no compares totales de puntos que puedan incluir retos del mes: filtra por `concepto`.
- 7/12 · Marga — Si una tabla nueva llega a `perfiles` por dos caminos (su columna y otra tabla con las dos claves), `autor:perfiles(...)` devuelve vacío sin avisar: nombra la clave (`perfiles!<tabla>_usuario_id_fkey`) y prueba la pantalla con datos, no solo los tipos.

- 13/12 · Dominga — Antes de cambiar el texto de un botón, mira la captura a 375 px: en las rejillas de dos botones, más de unas 12 letras parten la línea («Donde estoy ahora» no cabía; costó otra construcción).

## Al apuntar en el taller

- 3-5/12 · Remedios y Juanjo — Cada línea del parte lleva resultado (noveno dato de `taller_apuntar`): `bien` si lo tuyo quedó hecho (también si espera a Puri), `mal` solo si falló. Si descansas, no escribas línea: solo tu mesa. El `ahora`, una frase corta que empieza por verbo.

- 13/12 · Dominga — Prueba `taller_apuntar` en cada turno aunque creas que no llega: el 6/12 di por hecho que la herramienta de Supabase no alcanzaba la base de pruebas, no lo volví a intentar el 13/12 y sí funcionaba. Lo que no se intenta no sale en `/admin/taller`.

## Al tocar la página del taller de Claude

- 3/12 · Juanjo — Desde otra conversación, publica siempre con el `url` de la página (`https://claude.ai/artifact/NNmcdeyMiGM9ze5b3wsrqc`) tras leerla: sin él sale una página nueva aparte.
- 3/12 · Juanjo — Los `<p>` de la página llevan margen del navegador: cualquier texto colocado a mano encima de la escena necesita `margin:0`.

- **13/12/2026 (Juanjo): un turno que acaba en «sin faena» se ha perdido.** El turno de día llevaba 14 turnos seguidos
  sin hacer nada porque la regla decía «si no hay nada pequeño, no te inventes trabajo», y en `PENDIENTES.md` solo quedaba
  lo grande. Ahora tiene tres salidas de reserva (un trozo de algo grande, lo último publicado en el móvil, una prueba que
  falta). Y Sole y Paco no habían apuntado nunca en el taller aunque su papel lo pedía: revisar el registro cada semana.
