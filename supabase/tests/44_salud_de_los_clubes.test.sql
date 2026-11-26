-- Pruebas de la migración 54: salud de los clubes para la administración. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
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
grant execute on function tests.error_de(text) to anon, authenticated;

-- Lo esperado, antes de entrar como nadie (la base local puede tener gente que dejó la prueba de recorrido).
create temporary table esperado as
  select (select count(*)::int from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000001' and activo) as socios,
         (select count(*)::int from public.clubes) as clubes;
grant select on esperado to authenticated, anon;

-- El presidente de un club no ve la salud de todos.
select tests.como('10000000-0000-4000-8000-000000000001', 'aal2');
select is(tests.error_de('select * from public.admin_salud_clubes()'), 'JAU090', 'un presidente no ve la salud de los clubes');

-- La administración (con el segundo paso) ve una fila por club.
-- (La administración actúa como sistema el resto de la transacción: se llama una vez y se guarda lo que da.)
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
create temporary table salud as select * from public.admin_salud_clubes();
select is((select count(*)::int from salud), (select clubes from esperado), 'una fila por club');
select is((select miembros from salud where slug = 'demo'), (select socios from esperado), 'cuenta los socios activos de Viento Sur');
-- Viento Sur tiene salidas celebradas hace pocos días en los datos de ejemplo: está activo.
select is((select estado from salud where slug = 'demo'), 'activo', 'Viento Sur está activo');

reset role;
set local role anon;
select is(tests.error_de('select * from public.admin_salud_clubes()'), '42501', 'sin sesión no se puede');

select * from finish();
rollback;
