-- Pruebas de la migración 59: historial de puntos completo, el tuyo y (para la administración) el de cualquiera.
-- Uso: npm run test:db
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
  return coalesce(nullif(v_pista, ''), sqlstate);
end
$$;

-- 09 es socio de Viento Sur (c…01) y fue a salidas del seed · 07 es otro socio · 99 administra Jauría.
select tests.como('10000000-0000-4000-8000-000000000009');
select set_config('tests.mio', (select coalesce(sum(puntos), 0) from public.mis_puntos('c0000000-0000-4000-8000-000000000001', 1000))::text, true);
select set_config('tests.lineas', (select count(*) from public.mis_puntos('c0000000-0000-4000-8000-000000000001', 1000))::text, true);
select ok(current_setting('tests.lineas')::int > 0, 'su historial tiene líneas');
select is(current_setting('tests.mio')::int,
          (select m.puntos from public.manada('c0000000-0000-4000-8000-000000000001') m where m.usuario_id = '10000000-0000-4000-8000-000000000009'),
          'el historial entero suma lo mismo que La Manada de siempre');

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$select * from public.admin_puntos_de('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009')$$),
          'JAU090', 'un socio no ve el historial de otro');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
create temp table admin_ve as
  select * from public.admin_puntos_de('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009');
select is((select count(*)::int from admin_ve), current_setting('tests.lineas')::int, 'la administración ve las mismas líneas');
select is((select coalesce(sum(puntos), 0)::int from admin_ve), current_setting('tests.mio')::int, 'y suman lo mismo');

select * from finish();
rollback;
