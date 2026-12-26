---
name: cerrar-tanda
description: Úsala al terminar un cambio de Jauría que vaya a pruebas, antes de hacer commit y abrir la petición. Lista lo que hay que poner al día (novedad, versión, ayuda, guía, portada, privacidad, memoria, pendientes) y cómo dejar la petición. Para juntarla y publicarla después, la habilidad publicar.
---

# Cerrar una tanda de cambios

1. **Comprobar**: `npm run typecheck`; si tocó la base, `npm run test:db`; si tocó pantallas, las pruebas de recorrido
   que pasen por ahí (`npx playwright test -g "…" --trace off`). No decir «hecho» sin haberlo visto funcionar.
   **Y desde fuera:** si lo usa alguien de fuera (buscadores, vistas previas de WhatsApp o Facebook, correos, enlaces que se
   comparten), pedirlo como lo pide él y por todas las direcciones (`pruebas.jauria.club`, `jauria.club`, `www.`) una
   vez publicado, y contarle al dueño solo lo comprobado así.
2. **Novedad** en `lib/novedades.ts`: primera persona, voz de Javi (cercano, sin jerga ni frases de anuncio), `nota`
   a mano si hay algo que contar. Como mucho 3 entradas: la que sale por abajo, si se nota, pasa a `RESUMEN`.
   Nada de seguridad, administración ni detalles internos (es pública).
3. **Versión**: `node scripts/numeros-libres.mjs` dice los números libres contando las peticiones abiertas, y
   `node scripts/subir-version.mjs <versión>` la pone en `package.json` y `package-lock.json` y avisa si las novedades no
   cuadran. Cambios sin nada que se note (pruebas, apuntes, herramientas) no suben versión.
4. **Contarlo en toda la app**, en la misma petición (dueño, 3/12/2026: «que toda la app se adapte a esas novedades»):
   - Pregunta en `lib/ayuda.ts`, y su texto también en su tema de `TEMAS_DE_AYUDA`; guía en `lib/guias.ts` si hay algo que
     aprender.
   - Portada `components/portada.tsx` (`FUNCIONES`, `TABLA`, `RUTA`, «Para los dos», preguntas). El dueño (5/12/2026): cada
     cambio que se note mejora también la portada, para que llame más a clubes nuevos. Si algo se quita, se quita también ahí.
     Mirarla a 375 y 1366, en claro y oscuro. Si no hace falta tocarla, decir por qué en la petición.
   - `/privacidad` si se guardan datos de personas; la vista previa (`app/opengraph-image.tsx`) y «Muy pronto» si cambia lo
     principal.
   - **Sin frases de anuncio:** cada una dice lo que la app hace de verdad. Nada de «brilla», «que nadie se quede atrás» ni
     plazos que no dependen de la app.
5. **Memoria**: entrada al final de «Estado» en `docs/memoria/historia.md` (versión, migración, fecha, quién lo
   pidió, qué se decidió y por qué, y los «ojo»). Si es una regla que vale siempre, una línea en `CLAUDE.md` o en
   `.claude/rules/` (CLAUDE.md, menos de 100 líneas). Migración nueva: a la lista de `docs/memoria/estructura.md`;
   error JAU nuevo: al catálogo de `docs/memoria/base-de-datos.md`. Tachar en `docs/auditoria/PENDIENTES.md`.
6. **Petición**: `git fetch origin desarrollo && git merge origin/desarrollo`, commit sin identificadores de modelo, subir a
   una rama propia y petición a `desarrollo` con `gh api repos/srchipiron/jauria/pulls` (qué cambia, por qué y qué se
   comprobó). Luego, habilidad `publicar`; en una tarea programada que diga «sin juntar», se deja abierta y lista.
7. **Al dueño**: qué se hizo y por qué, en español llano, sin jerga.
