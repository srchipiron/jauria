# Banco de ataques (Toni Trampas)

Pruebas que intentan romper Jauría haciéndose pasar por cada papel: ponerse puntos, ver lo que no toca, cambiar lo de
otro, saltarse topes y frenos, datos raros, dobles clics y carreras. Lo lanza cada noche a la 1:47 la sesión
«Jauría · trampas» (reglas en `docs/auditoria/GUIA.md` → «El que intenta romperlo todo»).

**Solo contra la copia local.** La configuración se niega a arrancar si `.env.local` no apunta a la base local.

```
bash scripts/auditoria-preparar.sh   # Docker, base local con el club y el grupo de prueba, app en :3002
npm run test:ataques                 # el banco entero
npm run test:ataques -- -g socio     # solo lo de un papel
```

- `personas.ts`: las cuentas de `scripts/auditoria.sql` y `como(papel)`, que da un cliente de Supabase con la sesión de
  esa persona (lo mismo que tendría en la consola de su navegador); `visitante()` sin sesión.
- `atacar.ts`: `aguanta(intento, respuesta, esperado)` (`rechazo` con o sin código JAU, `nada` = la RLS no devuelve
  filas, `bloqueado` = cualquiera de las dos) y listas de textos y números raros para los bucles.
- `papeles.spec.ts`: un ataque de ejemplo por papel. Lo nuevo va en ficheros por zona (`puntos.spec.ts`,
  `privacidad.spec.ts`, `topes.spec.ts`…).
- La mayoría de ataques van por la API (baratos: miles por noche sin abrir el navegador); los que dicen «pantalla» usan
  Playwright con la app en el 3002.
- Cada ataque deja la base como estaba (borra lo que crea), para poder repetir el banco sin volver a montar la copia.
- Un fallo sale con «ROTO: …» y quién intentó qué: se copia tal cual al informe de `docs/auditoria/ataques/`.
- Este banco no entra en `npm run test:e2e` ni en las comprobaciones de GitHub (necesita los datos de
  `scripts/auditoria.sql`).
