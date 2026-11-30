-- Pruebas de la migración 85: quien crea una salida queda apuntado aunque sea solo para otros tipos de moto. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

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

-- Marta (jefa de ruta de Viento Sur, moto trail) crea una salida solo para motos custom.
select tests.como('10000000-0000-4000-8000-000000000004');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, tipos_moto, creado_por) values
  ('40000000-0000-4000-8000-000000000085', 'c0000000-0000-4000-8000-000000000001', 'Solo custom', now() + interval '5 days', 'Aquí', '{custom}', '10000000-0000-4000-8000-000000000004');

select ok(exists (select 1 from public.asistencias where salida_id = '40000000-0000-4000-8000-000000000085' and usuario_id = '10000000-0000-4000-8000-000000000004'),
  'quien crea la salida queda apuntado aunque su moto no sea del tipo');
select is((select apuntados from public.salidas where id = '40000000-0000-4000-8000-000000000085'), 1, 'cuenta como apuntado');

-- Para los demás, la regla de tipos sigue: Elena (naked) no se apunta; Toni (custom), sí.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.asistencias (salida_id, usuario_id) values ('40000000-0000-4000-8000-000000000085', '10000000-0000-4000-8000-000000000006')$$),
  'JAU025', 'a los demás les sigue valiendo la regla de tipos');
select tests.como('10000000-0000-4000-8000-000000000009');
select is(tests.error_de($$insert into public.asistencias (salida_id, usuario_id) values ('40000000-0000-4000-8000-000000000085', '10000000-0000-4000-8000-000000000009')$$),
  null, 'quien tiene la moto del tipo se apunta');

select * from finish();
rollback;
