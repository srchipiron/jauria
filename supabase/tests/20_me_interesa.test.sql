-- Pruebas de «Me interesa». Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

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

-- Viento Sur (c000…01): 09 socio sin apuntar a nada · 07 socio · 12 simpatizante. 22: otro club.
-- Salida …001 y noticia …004 (solo socios) del Motoclub Viento Sur.

-- Me interesa
select tests.como('10000000-0000-4000-8000-000000000009');
select is(tests.error_de($$insert into public.salida_interesados (salida_id) values ('30000000-0000-4000-8000-000000000001')$$),
          null, 'un socio marca «me interesa»');
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*) from public.salida_interesados where salida_id = '30000000-0000-4000-8000-000000000001'), 1::bigint,
          'los del club ven quién está interesado');
select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.salida_interesados), 0::bigint, 'desde otro club no se ve');
select is(tests.error_de($$insert into public.salida_interesados (salida_id) values ('30000000-0000-4000-8000-000000000001')$$),
          '42501', 'ni se marca en una salida de otro club');
select tests.como('10000000-0000-4000-8000-000000000009');
insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000001');
select is((select count(*) from public.salida_interesados where usuario_id = '10000000-0000-4000-8000-000000000009'), 0::bigint,
          'al apuntarse deja de estar solo interesado');
select is(tests.error_de($$insert into public.salida_interesados (salida_id) values ('30000000-0000-4000-8000-000000000001')$$),
          '42501', 'quien ya va no marca «me interesa»');

select * from finish();
rollback;
