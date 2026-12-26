---
paths:
  - "supabase/**"
  - "lib/acciones*.ts"
---

# Al tocar la base de datos

Detalle completo: `docs/memoria/base-de-datos.md` (tablas, permisos, catálogo JAU) y `docs/memoria/historia.md`
(buscar con grep por tabla o función antes de cambiarla: casi todo tiene historia).

- Migración nueva con el número libre y prueba pgTAP con el suyo: los dice `node scripts/numeros-libres.mjs`, que cuenta también las
  peticiones abiertas. Aplicar en local con `npx supabase migration up --local` y probar con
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
- Reglas de negocio en Postgres (disparadores y funciones); la interfaz solo avisa antes. Errores con
  `raise exception '<español>' using hint = 'JAUxxx'` y su línea en el catálogo.
- Cada tabla lleva `club_id` y la RLS separa clubes: `club_id = any ((select private.clubes_con('permiso'))::uuid[])`.
- Desde la migración 20 las tablas nuevas nacen cerradas: cada migración hace sus `grant`. Columnas nuevas de `clubes`,
  `noticias` o `salidas` no las ve `anon` sin `grant select (columna) … to anon`.
- Datos sensibles aparte y solo por funciones: `perfiles_reservados` (teléfono, emergencia), `motos_reservado` (matrícula),
  Mi taller (solo su dueño). No añadirlos a listados.
- **Puntos:** todo lo de una salida mira `fue is not false` y `private.salida_cuenta`; al tocar puntos, cambiar a la vez
  `manada`, `private.puntos_de` y `resumen_de_salida` (el tope diario está en los tres).
- Tablas nuevas de un club que lleva la junta: su disparador `zz_registro_admin`. Claves ajenas siempre con índice.
- En pgTAP, no comparar totales de puntos que puedan incluir retos del mes: filtrar por `concepto`.
- Si una tabla llega a `perfiles` por dos caminos, `autor:perfiles(...)` devuelve vacío sin avisar: nombrar la clave
  (`perfiles!<tabla>_usuario_id_fkey`) y probar la pantalla con datos.
