-- Pruebas de la migración 77: el simpatizante se inscribe con su cuenta en las salidas abiertas. Uso: npm run test:db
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
create function tests.error_de(p_sql text) returns text language plpgsql as $$
declare
  v_pista text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_pista = pg_exception_hint;
  return case when v_pista like 'JAU%' then v_pista else sqlstate end;
end
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Dos salidas de Viento Sur con inscripción: una abierta y otra solo para socios.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, abierta, oficial, inscripcion, fecha_puesta_en, con_organizador, creado_por) values
  ('3a000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Concentración abierta', now() + interval '10 days', 'Aquí', true, true, true, now(), true, '10000000-0000-4000-8000-000000000004'),
  ('3a000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Cena de socios', now() + interval '10 days', 'Local', false, true, true, now(), true, '10000000-0000-4000-8000-000000000004');
set local session_replication_role = origin;

-- 12: simpatizante de Viento Sur.
select tests.como('10000000-0000-4000-8000-000000000012');
select is(tests.error_de($$select public.inscribirse('3a000000-0000-4000-8000-000000000001', 'Pepe Navarro', null, null, null, null, null, false, 0, null)$$),
  null, 'el simpatizante se inscribe en una salida abierta sin dejar teléfono ni email');
select is((select count(*)::int from public.inscripciones where salida_id = '3a000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000012'), 1,
  'y la inscripción queda a su nombre (la ve)');
select is(tests.error_de($$select public.inscribirse('3a000000-0000-4000-8000-000000000001', 'Pepe otra vez', null, null, null, null, null, false, 0, null)$$),
  'JAU112', 'no se inscribe dos veces');
select is(tests.error_de($$select public.inscribirse('3a000000-0000-4000-8000-000000000002', 'Pepe Navarro', null, null, null, null, null, false, 0, null)$$),
  'JAU110', 'en una salida solo para socios, no');
reset role;
select is((select count(*)::int from public.asistencias where salida_id = '3a000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000012'), 0,
  'no queda apuntado (el simpatizante no se apunta desde la app)');

select * from finish();
rollback;
