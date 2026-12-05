---
paths:
  - "supabase/**"
  - "lib/acciones*.ts"
---

# Al tocar la base de datos

Detalle completo: `docs/memoria/base-de-datos.md` (tablas, permisos, catálogo JAU) y `docs/memoria/historia.md`
(buscar con grep por tabla o función antes de cambiarla: casi todo tiene historia).

- Migración nueva con el siguiente número libre (`ls supabase/migrations | tail -3`) y prueba pgTAP con el siguiente
  número de `supabase/tests`. Aplicar en local con `npx supabase migration up --local` y probar con
  `npx supabase test db supabase/tests/NN_….test.sql`; al final, `npm run test:db` entero.
- Pruebas: usuario con `tests.como(uuid)` (crear el esquema `tests` en la prueba, como en la 83); `begin … rollback`.
- Insertar saltando disparadores: `set local session_replication_role = replica`. En salidas, poner a mano
  `fecha_puesta_en` y `con_organizador`. Una salida creada como usuario tiene `abrir_obligatorio`.
- Cambiar el tipo de lo que devuelve una función: `drop function` y crearla otra vez, y repetir el `grant execute`.
- `security definer` siempre con `set search_path = ''` y nombres con esquema. Sin sesión (`anon`) no se usa `private`.
- `private.exigir_admin()` vacía la sesión el resto de la transacción: en pruebas, llamarla una vez y guardar el
  resultado.
- Lo que entra sin cuenta (solicitudes, peticiones de alta, inscripciones de fuera) va solo por el servidor con la clave
  de servicio y el control antirrobots.
- Club privado (`clubes.privado`): la regla de lectura de `clubes` lo esconde a quien no es de él, y con ella todo lo
  que mira esa fila. Funciones `security definer` públicas nuevas: filtrar `not c.privado`.
- Mensajes de error que ve un grupo: neutros (o añadirlos a `NEUTROS` en `lib/errores.ts`).
- Ojo: la prueba de recorrido deja usuarios de laboratorio y entonces fallan la 01 y la 26: `npm run db:reset`.
- Topes que cuentan filas de una persona (como mucho N motos, avisos…): disparador `a0_candado` con
  `private.candado_por_persona(columna)` antes de contar, o peticiones a la vez se los saltan (migración 107).
