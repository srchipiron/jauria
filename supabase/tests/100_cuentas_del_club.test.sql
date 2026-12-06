-- Pruebas de la migración 116: las cuentas del club. Quién las ve y las lleva, lo que entra solo (cuotas e
-- inscripciones) y que eso no se toca a mano.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Ramón (…01) preside Viento Sur; Elena (…06) es socia; el presidente del Norte (…20) no es de aquí.
select tests.como('10000000-0000-4000-8000-000000000001');
select lives_ok($$insert into public.movimientos (club_id, tipo, concepto, categoria, importe)
                  values ('c0000000-0000-4000-8000-000000000001', 'gasto', 'Comida de la prueba 100', 'comidas', 312.50)$$,
  'la junta apunta un gasto');
select lives_ok($$insert into public.movimientos (club_id, tipo, concepto, categoria, importe)
                  values ('c0000000-0000-4000-8000-000000000001', 'ingreso', 'Lo que había en la caja', 'caja', 500)$$,
  'y el dinero que ya había');
select is((select anotado_por from public.movimientos where concepto = 'Comida de la prueba 100'),
  '10000000-0000-4000-8000-000000000001'::uuid, 'queda quién lo apuntó');
select throws_ok($$insert into public.movimientos (club_id, tipo, concepto, categoria, importe)
                   values ('c0000000-0000-4000-8000-000000000001', 'gasto', 'Raro', 'cuotas', 10)$$,
  '23514', null, 'un gasto no puede ser de cuotas');
select throws_ok($$insert into public.movimientos (club_id, tipo, concepto, importe, justificante_ruta, justificante_tipo)
                   values ('c0000000-0000-4000-8000-000000000001', 'gasto', 'Ticket', 10, 'c0000000-0000-4000-8000-000000000002/j.x.jpg', 'image/jpeg')$$,
  'P0001', 'El justificante tiene que estar en la carpeta de este club.', 'el justificante, en la carpeta del club');
select throws_ok($$insert into public.movimientos (club_id, tipo, concepto, importe, origen, origen_id)
                   values ('c0000000-0000-4000-8000-000000000001', 'ingreso', 'Trampa', 10, 'cuota', gen_random_uuid())$$,
  'P0001', null, 'lo automático no se apunta a mano');
reset role;

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.movimientos), 0, 'una socia no ve las cuentas');
select throws_ok($$insert into public.movimientos (club_id, tipo, concepto, importe)
                   values ('c0000000-0000-4000-8000-000000000001', 'gasto', 'Yo también', 10)$$,
  '42501', null, 'ni las apunta');
select is((select public.quitar_movimiento(id) from public.movimientos limit 1), null, 'ni las quita');
reset role;

select tests.como('10000000-0000-4000-8000-000000000021');
select is((select count(*)::int from public.movimientos where club_id = 'c0000000-0000-4000-8000-000000000001'), 0,
  'otro club no las ve');
reset role;

-- Una cuota de 40 €: cada pago marcado suma; desmarcar resta.
select tests.como('10000000-0000-4000-8000-000000000001');
insert into public.cuotas (id, club_id, nombre, importe)
values ('cc000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Cuota 2027', 40);
insert into public.cuota_pagos (cuota_id, usuario_id) values
  ('cc000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006'),
  ('cc000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007'),
  ('cc000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008');
select is((select importe from public.movimientos where origen = 'cuota'), 120.00::numeric, 'tres pagos de 40 €, 120 € que entran solos');
delete from public.cuota_pagos where usuario_id = '10000000-0000-4000-8000-000000000008';
select is((select concepto from public.movimientos where origen = 'cuota'), 'Cuota 2027 · 2 pagos', 'desmarcar uno lo resta');
select throws_ok($$update public.movimientos set importe = 1 where origen = 'cuota'$$,
  'P0001', null, 'lo de las cuotas no se cambia a mano');
select throws_ok($$delete from public.movimientos where origen = 'cuota'$$,
  'P0001', null, 'ni se borra a mano');

reset role;
-- Una salida con inscripción de 25 €: dos personas pagadas (una con acompañante) son 75 €.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, oficial, inscripcion, inscripcion_precio)
values ('5a000000-0000-4000-8000-0000000000aa', 'c0000000-0000-4000-8000-000000000001', 'Concentración de primavera',
        now() + interval '20 days', 'Plaza Mayor', true, true, 25);
insert into public.inscripciones (salida_id, club_id, nombre, acompanantes, pagada, pagada_en) values
  ('5a000000-0000-4000-8000-0000000000aa', 'c0000000-0000-4000-8000-000000000001', 'Persona de fuera', 1, true, now()),
  ('5a000000-0000-4000-8000-0000000000aa', 'c0000000-0000-4000-8000-000000000001', 'Otra de fuera', 0, true, now()),
  ('5a000000-0000-4000-8000-0000000000aa', 'c0000000-0000-4000-8000-000000000001', 'Sin pagar', 0, false, null);
select is((select importe from public.movimientos where origen = 'inscripciones'), 75.00::numeric,
  'las inscripciones pagadas entran solas, con sus acompañantes');
select tests.como('10000000-0000-4000-8000-000000000001');

-- Borrar la cuota (fue un error) se la lleva de las cuentas.
delete from public.cuotas where id = 'cc000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.movimientos where origen = 'cuota'), 0, 'borrar la cuota la quita de las cuentas');

select is((select public.quitar_movimiento(id) from public.movimientos where concepto = 'Comida de la prueba 100'), '',
  'la junta quita un apunte');
reset role;

select * from finish();
rollback;
