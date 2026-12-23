---
name: cerrar-tanda
description: Úsala al terminar un cambio de Jauría que vaya a pruebas, antes de hacer commit y abrir la petición. Lista lo que hay que poner al día (novedad, versión, ayuda, guía, portada, privacidad, memoria, pendientes) y cómo pasárselo a Puri.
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
3. **Versión**: corre `node scripts/numeros-libres.mjs` (versión, migración, prueba y JAU libres, contando las
   peticiones abiertas) y pon la misma versión en `package.json` y en las dos primeras apariciones de
   `package-lock.json`.
4. **Contarlo en toda la app** (ver `docs/auditoria/GUIA.md` → «Lo nuevo, en toda la app»): pregunta en
   `lib/ayuda.ts`, y su texto también en su tema de `TEMAS_DE_AYUDA` (mismo fichero); guía en `lib/guias.ts` si hay algo que aprender; portada `components/portada.tsx` (`FUNCIONES`, `TABLA`,
   `RUTA`, preguntas) solo con lo que la app hace de verdad; `/privacidad` si se guardan datos de personas. **El dueño
   (5/12/2026): cada cambio que se note mejora también la portada, para que llame más a clubes nuevos** (mirarla a
   375 y 1366, en claro y oscuro).
5. **Memoria**: entrada al final de «Estado» en `docs/memoria/historia.md` (versión, migración, fecha, quién lo
   pidió, qué se decidió y por qué, y los «ojo»). Si es una regla que vale siempre, una línea en `CLAUDE.md` o en
   `.claude/rules/` (CLAUDE.md por debajo de ~200 líneas). Migración nueva: a la lista de `docs/memoria/estructura.md`;
   error JAU nuevo: al catálogo de `docs/memoria/base-de-datos.md`. Tachar en `docs/auditoria/PENDIENTES.md`.
6. **Petición**: `git fetch origin desarrollo && git merge origin/desarrollo`, commit sin identificadores de modelo,
   push a la rama de la sesión, petición a `desarrollo` con `gh api repos/srchipiron/jauria/pulls` (qué cambia y qué
   se comprobó) y mensaje a Puri Publica para que la junte. No juntarla uno mismo salvo urgencia del dueño.
7. **Al dueño**: qué se hizo y por qué, en español llano, sin jerga.
