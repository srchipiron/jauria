-- Pruebas de la migración 55: correos de la app (registro, preferencias y baja). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.error_de(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlstate;
end
$$;
grant execute on function tests.error_de(text) to anon, authenticated;
create table tests.guardado (clave text primary key, valor text);
grant all on tests.guardado to anon, authenticated;

-- El servidor (postgres aquí) pide destinatarios: crea la fila de preferencias de Elena (06) con su token.
select is((select count(*)::int from public.correo_destinatarios(array['10000000-0000-4000-8000-000000000006'::uuid])), 1, 'el servidor saca el email de quien toca');
insert into tests.guardado select 'token', token from public.preferencias_correo where usuario_id = '10000000-0000-4000-8000-000000000006';

-- Nadie desde la app ve los emails ni el registro.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select * from public.correo_destinatarios(array['10000000-0000-4000-8000-000000000001'::uuid])$$), '42501', 'desde la app no se sacan emails de otros');
select is(tests.error_de($$select * from public.correos_enviados$$), '42501', 'el registro de correos no se lee desde la app');

-- Cada uno ve y cambia lo suyo, no lo de otros.
select is((select count(*)::int from public.preferencias_correo), 1, 'cada uno ve solo sus preferencias');
update public.preferencias_correo set recordatorios = false where usuario_id = '10000000-0000-4000-8000-000000000006';
select is((select recordatorios from public.preferencias_correo where usuario_id = '10000000-0000-4000-8000-000000000006'), false, 'apaga sus recordatorios');
select is(tests.error_de($$update public.preferencias_correo set token = 'x'$$), '42501', 'el token no se cambia');

-- Baja sin sesión, con el token del correo.
reset role;
set local role anon;
select is(public.correo_baja((select valor from tests.guardado where clave = 'token'), 'salidas'), true, 'con el token se da de baja sin entrar');
select is((select salidas from public.correo_baja_ver((select valor from tests.guardado where clave = 'token'))), false, 'y queda apagado');
select is(public.correo_baja(repeat('0', 48), 'todo'), false, 'un token que no existe no hace nada');
select is(public.correo_baja((select valor from tests.guardado where clave = 'token'), 'cualquiera'), false, 'un tipo raro no vale');

select * from finish();
rollback;
