-- Pruebas de la migración 92: el taller de Jauría. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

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

-- El sistema apunta: el auditor de noche trabaja, con una línea en el parte y la pizarra.
select lives_ok($$select public.taller_apuntar('nocturno', 'trabajando', 'Probando las salidas', null, null, 'Empieza la auditoría', '0.62.1', 'Todo en marcha')$$,
  'el sistema apunta en el taller');
select is(tests.error_de($$select public.taller_apuntar('nadie', 'trabajando')$$), 'JAU098', 'un agente que no está, no');

-- Un socio no apunta ni lee.
select tests.como('10000000-0000-4000-8000-000000000006', 'aal2');
select is(tests.error_de($$select public.taller_apuntar('jefe', 'trabajando')$$), '42501', 'un socio no apunta en el taller');
select is(tests.error_de($$select * from public.taller_agentes$$), '42501', 'ni lee sus tablas');
select is(tests.error_de($$select public.admin_taller()$$), 'JAU090', 'ni ve el taller');
reset role;

-- La administración, con el segundo paso, lo ve todo.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
create temporary table taller as select public.admin_taller() as t;
reset role;
select is((select t->'agentes'->0->>'id' from taller), 'jefe', 'salen los agentes, por orden de llegada');
select is((select t->'registro'->0->>'texto' from taller), 'Empieza la auditoría', 'y el parte del día');

select is((select resultado from public.taller_registro where texto = 'Empieza la auditoría'), null, 'sin resultado, no hay premio ni colleja');
select lives_ok($$select public.taller_apuntar('dia', null, null, null, null, 'Arreglado el mapa', null, null, 'bien')$$, 'un trabajo bien hecho se apunta con su resultado');
select throws_ok($$select public.taller_apuntar('dia', null, null, null, null, 'Algo', null, null, 'regular')$$, '23514', null, 'el resultado es bien o mal');

select * from finish();
rollback;
