-- Pruebas de la migración 91: «Estoy aquí» en una sola salida a la vez. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Dos salidas del club de ejemplo dentro de una hora, con su punto de encuentro a unos 10 km una de otra.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, encuentro_lat, encuentro_lon, creado_por)
values
  ('30000000-0000-4000-8000-000000000091', 'c0000000-0000-4000-8000-000000000001', 'Primera salida de la tarde',
   now() + interval '1 hour', 'La gasolinera', 36.8400, -2.4600, '10000000-0000-4000-8000-000000000004'),
  ('30000000-0000-4000-8000-000000000092', 'c0000000-0000-4000-8000-000000000001', 'Segunda salida de la tarde',
   now() + interval '1 hour', 'El puerto', 36.9300, -2.4600, '10000000-0000-4000-8000-000000000004');

-- Elena (socia) se apunta a las dos.
select tests.como('10000000-0000-4000-8000-000000000006');
insert into public.asistencias (salida_id, club_id, usuario_id) values
  ('30000000-0000-4000-8000-000000000091', 'c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006'),
  ('30000000-0000-4000-8000-000000000092', 'c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006');

-- Marca su llegada en la primera.
select lives_ok(
  $$select public.estoy_aqui('30000000-0000-4000-8000-000000000091', 36.8400, -2.4600)$$,
  'marca «Estoy aquí» en una salida');

-- Al rato, en el punto de la segunda: no vale.
select throws_ok(
  $$select public.estoy_aqui('30000000-0000-4000-8000-000000000092', 36.9300, -2.4600)$$,
  'P0001', 'Ya has marcado tu llegada en otra salida hace poco.', 'no marca su llegada en otra salida al rato');

-- En la misma salida, volver a pulsarlo no cambia nada.
select lives_ok(
  $$select public.estoy_aqui('30000000-0000-4000-8000-000000000091', 36.8400, -2.4600)$$,
  'en la misma salida se puede volver a pulsar');
reset role;

select is((select count(*)::int from public.llegadas where usuario_id = '10000000-0000-4000-8000-000000000006'
           and salida_id in ('30000000-0000-4000-8000-000000000091', '30000000-0000-4000-8000-000000000092')), 1,
  'solo queda su llegada en la primera');

-- Con la llegada de hace más de 3 horas, ya puede marcar en otra.
select set_config('request.jwt.claims', '', true);
update public.llegadas set llegado_en = now() - interval '4 hours'
 where usuario_id = '10000000-0000-4000-8000-000000000006' and salida_id = '30000000-0000-4000-8000-000000000091';
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok(
  $$select public.estoy_aqui('30000000-0000-4000-8000-000000000092', 36.9300, -2.4600)$$,
  'pasadas 3 horas, sí vale en otra salida');
reset role;

select * from finish();
rollback;
