-- Pruebas de la migración 63: arreglos de la auditoría de seguridad. Uso: npm run test:db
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

-- Toni (09) se fue de Viento Sur (c…01).
update public.miembros set activo = false where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000009';

-- La secretaria (02) gestiona socios y documentos.
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into public.documentos (club_id, titulo, categoria, visibilidad, ruta, nombre_fichero, tipo, bytes)
  values ('c0000000-0000-4000-8000-000000000001', 'x', 'otro', 'socios', 'c0000000-0000-4000-8000-000000000001/d.x/../../c0000000-0000-4000-8000-000000000002/logo.webp', 'x.pdf', 'application/pdf', 1)$$),
  '23514', 'un documento no puede apuntar fuera de su carpeta');
select is(tests.error_de($$insert into public.documentos (club_id, titulo, categoria, visibilidad, ruta, nombre_fichero, tipo, bytes)
  values ('c0000000-0000-4000-8000-000000000001', 'x', 'otro', 'socios', 'c0000000-0000-4000-8000-000000000001/d.0f8fad5b-d9cb-469f-a165-70867728950e.pdf', 'x.pdf', 'application/pdf', 1)$$),
  null, 'un documento con su ruta de siempre vale');
select is(tests.error_de($$update public.miembros set activo = true where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000009'$$),
  'P0001', 'la junta no vuelve a meter a quien se fue');
select is(tests.error_de($$delete from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000008'$$),
  '42501', 'la junta no borra filas de miembros');
select is(tests.error_de($$update public.miembros set alta_en = now() where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000008'$$),
  '42501', 'ni cambia la fecha de alta');
select is(tests.error_de($$update public.miembros set cargo = 'Vocal' where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000008'$$),
  null, 'el cargo sí');

-- La jefa de ruta (04) no crea salidas en el pasado.
select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$insert into public.salidas (club_id, titulo, fecha, punto_encuentro) values ('c0000000-0000-4000-8000-000000000001', 'Pasada', now() - interval '2 days', 'Gasolinera')$$),
  'P0001', 'una salida nueva no nace en el pasado');

-- Un socio (06) no se apunta diciendo ya que fue.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.asistencias (salida_id, usuario_id, club_id, fue)
  select id, '10000000-0000-4000-8000-000000000006', club_id, true from public.salidas where club_id = 'c0000000-0000-4000-8000-000000000001' and fecha > now() limit 1$$),
  '42501', 'nadie se apunta con «fue» puesto');

reset role;
select is((select count(*)::int from private.laboratorio l join auth.users u on u.id = l.usuario_id where u.email not like '%@lab.jauria.test'),
  0, 'en el laboratorio solo hay cuentas de prueba');

-- La administración (con su segundo paso) sí vuelve a dar de alta a quien se fue (migración 64).
select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-4000-8000-000000000099', 'role', 'authenticated', 'aal', 'aal2')::text, true);
set local role authenticated;
select lives_ok($$select public.admin_cambiar_miembro('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009', 'socio', true)$$,
  'la administración reactiva a un miembro');

select * from finish();
rollback;
