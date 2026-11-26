-- Pruebas de la migración 53: métricas de uso propias. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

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

-- Viento Sur (c…01, dirección `demo`): socio 06. Administración: 99.

-- Nadie toca la tabla directamente.
set local role anon;
select is(tests.error_de($$select count(*) from public.metricas$$), '42501', 'sin sesión no se lee la tabla');
select is(tests.error_de($$insert into public.metricas (tipo, nombre) values ('vista', '/')$$), '42501', 'sin sesión no se escribe en la tabla');
reset role;

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select count(*) from public.metricas$$), '42501', 'un socio no lee la tabla');
select is(tests.error_de($$insert into public.metricas (tipo, nombre) values ('vista', '/')$$), '42501', 'un socio no escribe en la tabla');

-- Por la puerta: los válidos entran, los que no valen se descartan sin error.
select is(public.registrar_metricas(jsonb_build_array(
  jsonb_build_object('tipo', 'vista', 'nombre', '/c/:club/inicio', 'club', 'demo', 'duracion_ms', 812.4, 'version', '0.36.2', 'dispositivo', 'movil-android'),
  jsonb_build_object('tipo', 'accion', 'nombre', repeat('x', 200), 'detalle', repeat('y', 900), 'club', 'c0000000-0000-4000-8000-000000000001'),
  jsonb_build_object('tipo', 'inventado', 'nombre', '/'),
  jsonb_build_object('tipo', 'vista'),
  jsonb_build_object('tipo', 'vista', 'nombre', '   '),
  '"no soy un objeto"'::jsonb,
  jsonb_build_object('tipo', 'error', 'nombre', 'js', 'duracion_ms', -5, 'club', 'no-existe', 'version', repeat('9', 40))
)), 3, 'entran los tres válidos y se descartan los demás');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(public.registrar_metricas('{"no": "es una lista"}'::jsonb), 0, 'si no es una lista, no hace nada y no falla');

reset role;
select set_config('request.jwt.claims', '', true);
select results_eq(
  $$ select usuario_id, club_id, duracion_ms, char_length(nombre), char_length(detalle) from public.metricas
     where usuario_id = '10000000-0000-4000-8000-000000000006' and tipo in ('vista', 'accion') order by tipo desc $$,
  $$ values ('10000000-0000-4000-8000-000000000006'::uuid, 'c0000000-0000-4000-8000-000000000001'::uuid, 812, 15, null::int),
            ('10000000-0000-4000-8000-000000000006'::uuid, 'c0000000-0000-4000-8000-000000000001'::uuid, null::int, 120, 500) $$,
  'guarda quién, el club (por dirección o por id), redondea el tiempo y recorta los textos'
);
select is((select row(club_id, duracion_ms, char_length(version))::text from public.metricas where tipo = 'error' and usuario_id = '10000000-0000-4000-8000-000000000006'),
  row(null::uuid, null::int, 20)::text, 'club que no existe, tiempo negativo y versión larga se quedan en nada o recortados');

-- Como mucho 20 por llamada.
select tests.como('10000000-0000-4000-8000-000000000007');
select is(public.registrar_metricas((select jsonb_agg(jsonb_build_object('tipo', 'vista', 'nombre', '/c/:club/salidas')) from generate_series(1, 25))),
  20, 'de 25 eventos entran 20');

-- Sin sesión también se apunta, sin persona.
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select is(public.registrar_metricas('[{"tipo": "vista", "nombre": "/c/:club"}]'::jsonb), 1, 'sin sesión se registra');
reset role;
select is((select count(*)::int from public.metricas where usuario_id is null and nombre = '/c/:club'), 1, 'y queda sin persona');

-- Freno: con 300 en los últimos 10 minutos, lo siguiente se descarta sin error.
insert into public.metricas (usuario_id, tipo, nombre)
  select '10000000-0000-4000-8000-000000000008', 'vista', '/' from generate_series(1, 300);
select tests.como('10000000-0000-4000-8000-000000000008');
select is(public.registrar_metricas('[{"tipo": "vista", "nombre": "/otra"}]'::jsonb), 0, 'pasado el freno no entra nada y no falla');

-- El resumen, solo para la administración.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.admin_metricas(7)$$), 'JAU090', 'un socio no ve el resumen');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is((select (r -> 'vistas' -> 0 ->> 'nombre') || ' ' || (r -> 'vistas' -> 0 ->> 'veces') from public.admin_metricas(7) as r),
  '/ 300', 'la administración ve las pantallas más vistas');

select * from finish();
rollback;
