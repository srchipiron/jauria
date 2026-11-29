-- Pruebas de la migración 83: qué guías ha visto cada uno (solo suyo). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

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

select tests.como('10000000-0000-4000-8000-000000000007');
insert into public.guias_vistas (guia) values ('bienvenida'), ('crear-ruta');
select is((select count(*)::int from public.guias_vistas), 2, 'apunta las suyas');
select is(tests.error_de($$insert into public.guias_vistas (usuario_id, guia) values ('10000000-0000-4000-8000-000000000008', 'bienvenida')$$), '42501',
  'no apunta las de otro');
select tests.como('10000000-0000-4000-8000-000000000008');
select is((select count(*)::int from public.guias_vistas), 0, 'ni ve las de otro');
reset role;

select * from finish();
rollback;
