-- Pruebas de la migración 141: de dónde llega la gente (resumen para la administración). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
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

-- Quien llega sin cuenta lo apunta por la puerta de siempre.
set local role anon;
select is(public.registrar_metricas(jsonb_build_array(
  jsonb_build_object('tipo', 'accion', 'nombre', 'llegada', 'detalle', 'forocoches.com → /'),
  jsonb_build_object('tipo', 'vista', 'nombre', '/'),
  jsonb_build_object('tipo', 'accion', 'nombre', 'llegada', 'detalle', 'forocoches.com → /crear'),
  jsonb_build_object('tipo', 'vista', 'nombre', '/crear'),
  jsonb_build_object('tipo', 'accion', 'nombre', 'llegada', 'detalle', 'instagram.com → /')
)), 5, 'las llegadas sin cuenta se apuntan');
reset role;
select set_config('request.jwt.claims', '', true);

-- Solo la administración.
set local role anon;
select is(tests.error_de($$select public.admin_llegadas(7)$$), '42501', 'sin sesión no se puede');
reset role;
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.admin_llegadas(7)$$), 'JAU090', 'un socio no lo ve');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
create temp table r as select public.admin_llegadas(7) as j;
reset role;
select is((select (j -> 'por_origen' -> 0 ->> 'origen') || ' ' || (j -> 'por_origen' -> 0 ->> 'visitas') from r),
  'forocoches.com 2', 'cuenta las visitas por web, la que más primero');
select is((select jsonb_array_length(j -> 'por_pagina') from r), 3, 'y por web y pantalla');
select ok((select (e ->> 'llegadas')::int >= 3 and (e ->> 'portada')::int >= 1 and (e ->> 'crear')::int >= 1
           from r, jsonb_array_elements(r.j -> 'embudo') e
           where (e ->> 'dia')::date = (now() at time zone 'Europe/Madrid')::date),
  'el embudo de hoy junta llegadas, portada y «Crea tu club»');

select * from finish();
rollback;
