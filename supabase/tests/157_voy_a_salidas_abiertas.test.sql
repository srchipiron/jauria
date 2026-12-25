-- Pruebas de la migración 175: «Voy» en una salida abierta desde otro club, sin que lo inviten.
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

-- Viento Sur (c…01) organiza; Ramón (…01) preside y Elena (…06) es socia. Cabo Mayor (c…02): Iván (…22) y otro socio (…23).
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, oficial, abierta, plazas) values
  ('5a000000-0000-4000-8000-0000000000c1', 'c0000000-0000-4000-8000-000000000001', 'Abierta', now() + interval '10 days', 'Puerto', true, true, 1),
  ('5a000000-0000-4000-8000-0000000000c2', 'c0000000-0000-4000-8000-000000000001', 'Cerrada', now() + interval '10 days', 'Puerto', true, false, null),
  ('5a000000-0000-4000-8000-0000000000c3', 'c0000000-0000-4000-8000-000000000001', 'Pasada', now() - interval '2 hours', 'Puerto', true, true, null),
  ('5a000000-0000-4000-8000-0000000000c4', 'c0000000-0000-4000-8000-000000000001', 'Abierta sin tope', now() + interval '11 days', 'Puerto', true, true, null);

select tests.como('10000000-0000-4000-8000-000000000022');
select throws_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000c2', true)$$,
  'P0001', 'Esa salida no está abierta a tu club.', 'a una que no es abierta no se apunta nadie de fuera');
select throws_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-0000000000c1', true)$$,
  'P0001', 'Esa salida no está abierta a tu club.', 'ni en nombre de un club que no es el suyo');
select throws_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000c3', true)$$,
  'P0001', 'La salida ya ha pasado.', 'ni a una pasada');
select lives_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000c1', true)$$,
  'a la abierta se apunta de un toque');
select lives_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000c1', true)$$,
  'y darle dos veces no hace nada');
select is((select count(*)::int from public.inscripciones where salida_id = '5a000000-0000-4000-8000-0000000000c1'), 1, 'va una sola vez');
select is(public.salidas_conjuntas('c0000000-0000-4000-8000-000000000002')->0->>'invitacion', 'abierta', 'le sale en su app como abierta');
reset role;

select tests.como('10000000-0000-4000-8000-000000000023');
select is(jsonb_array_length(public.salidas_conjuntas('c0000000-0000-4000-8000-000000000002')), 0, 'a los demás de su club, no');
select throws_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000c1', true)$$,
  'P0001', 'No quedan plazas en esta salida.', 'y cuenta en las plazas');
select is((select count(*)::int from public.invitados_de_salida('5a000000-0000-4000-8000-0000000000c1')), 0, 'quien no organiza no ve quién viene');
reset role;

select tests.como('10000000-0000-4000-8000-000000000001');
select results_eq($$select nombre, estado, vienen from public.invitados_de_salida('5a000000-0000-4000-8000-0000000000c1')$$,
  $$values ('Moto Club Cabo Mayor', 'abierta', array['Iván Cobo'])$$, 'quien organiza ve quién viene y de dónde');
reset role;

-- Quien ya es del club que organiza se apunta por dentro, no de visita.
set local session_replication_role = replica;
insert into public.miembros (club_id, usuario_id, rol) values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000023', 'socio');
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000023');
select throws_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000c4', true)$$,
  'P0001', 'Esa salida no está abierta a tu club.', 'quien es del club que organiza no va de visita');
reset role;

-- Un club privado no se descubre por ir a una salida.
update public.clubes set privado = true where id = 'c0000000-0000-4000-8000-000000000002';
select tests.como('10000000-0000-4000-8000-000000000022');
select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000c4', true);
reset role;
select is((select club_de_origen from public.inscripciones where salida_id = '5a000000-0000-4000-8000-0000000000c4'), null, 'si su club es privado, no se apunta cuál es');
select tests.como('10000000-0000-4000-8000-000000000001');
select results_eq($$select club_id, nombre, vienen from public.invitados_de_salida('5a000000-0000-4000-8000-0000000000c4')$$,
  $$values (null::uuid, null::text, array['Iván Cobo'])$$, 'y a quien organiza le sale la persona, sin su club');
reset role;
update public.clubes set privado = false where id = 'c0000000-0000-4000-8000-000000000002';

-- Dejar de ir, y que no se entre sin cuenta.
select tests.como('10000000-0000-4000-8000-000000000022');
select lives_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000c1', false)$$, 'se borra');
select is((select count(*)::int from public.inscripciones where salida_id = '5a000000-0000-4000-8000-0000000000c1'), 0, 'y deja el sitio libre');
reset role;
select ok(not has_function_privilege('anon', 'public.ir_de_visita(uuid, uuid, boolean)', 'execute')
  and not has_function_privilege('authenticated', 'private.salida_para_todos(uuid, uuid)', 'execute'), 'sin cuenta no se llama');

select * from finish();
rollback;
