-- Pruebas de la migración 112: los papeles de una salida (quién abre, quién cierra, botiquín y mecánica).
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.pista_de(p_sql text) returns text language plpgsql as $$
declare v_pista text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_pista = pg_exception_hint;
  return v_pista;
end
$$;
grant execute on all functions in schema tests to anon, authenticated;

select ok(not has_table_privilege('anon', 'public.salida_papeles', 'select'), 'sin sesión no se ven');

-- Elena (socia, no lleva la salida) no reparte.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.pista_de($$select public.repartir_papeles('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', null, null, null)$$),
  'JAU118', 'quien no lleva la salida no reparte papeles');

-- El jefe de ruta los reparte entre los que van.
select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.pista_de($$select public.repartir_papeles('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', null, null, null)$$),
  'JAU119', 'no a quien no va');
select public.repartir_papeles('30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000007', null);
select is((select count(*)::int from public.salida_papeles where salida_id = '30000000-0000-4000-8000-000000000001'), 3, 'abre, cierra y botiquín repartidos');

-- Un socio que va los ve.
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select usuario_id from public.salida_papeles where salida_id = '30000000-0000-4000-8000-000000000001' and papel = 'escoba'),
  '10000000-0000-4000-8000-000000000005'::uuid, 'quien va ve quién cierra');

-- Cambiar uno deja los demás.
select tests.como('10000000-0000-4000-8000-000000000004');
select public.repartir_papeles('30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000007', null);
select is((select usuario_id from public.salida_papeles where salida_id = '30000000-0000-4000-8000-000000000001' and papel = 'escoba'),
  '10000000-0000-4000-8000-000000000008'::uuid, 'se cambia quién cierra');

-- Quien lleva el botiquín se borra: el papel queda libre.
select tests.como('10000000-0000-4000-8000-000000000007');
delete from public.asistencias where salida_id = '30000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000007';
reset role;
select ok(not exists (select 1 from public.salida_papeles where salida_id = '30000000-0000-4000-8000-000000000001' and papel = 'botiquin'),
  'quien deja de ir deja su papel libre');
select is((select count(*)::int from public.salida_papeles where salida_id = '30000000-0000-4000-8000-000000000001'), 2, 'los demás siguen');

select * from finish();
rollback;
