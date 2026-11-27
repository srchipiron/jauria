-- Pruebas de la migración 44: documentos del club. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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
grant execute on function tests.error_de(text) to authenticated;

-- Viento Sur (c…01): la secretaria 02 gestiona socios; el socio 06 ve lo privado; la aspirante 10 también.
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into public.documentos (id, club_id, titulo, categoria, visibilidad, ruta, nombre_fichero, tipo, bytes) values
  ('f0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Estatutos', 'estatutos', 'socios',
   'c0000000-0000-4000-8000-000000000001/d.00000000-0000-4000-8000-000000000001.pdf', 'estatutos.pdf', 'application/pdf', 1000),
  ('f0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Cuentas 2026', 'cuentas', 'junta',
   'c0000000-0000-4000-8000-000000000001/d.00000000-0000-4000-8000-000000000002.pdf', 'cuentas.pdf', 'application/pdf', 1000)$$),
  null, 'la junta sube documentos');
select is(tests.error_de($$insert into public.documentos (club_id, titulo, ruta, nombre_fichero, tipo, bytes) values
  ('c0000000-0000-4000-8000-000000000001', 'Fuera', 'c0000000-0000-4000-8000-000000000002/d.00000000-0000-4000-8000-000000000003.pdf', 'x.pdf', 'application/pdf', 10)$$),
  'JAU056', 'el fichero tiene que estar en la carpeta del club');
select is((select ruta from public.documento_ruta('f0000000-0000-4000-8000-000000000002')),
  'c0000000-0000-4000-8000-000000000001/d.00000000-0000-4000-8000-000000000002.pdf', 'la junta saca la ruta de los de junta');

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.documentos), 1, 'un socio ve solo los de socios');
select is((select ruta from public.documento_ruta('f0000000-0000-4000-8000-000000000001')),
  'c0000000-0000-4000-8000-000000000001/d.00000000-0000-4000-8000-000000000001.pdf', 'y saca su ruta para descargarlo');
select is((select count(*)::int from public.documento_ruta('f0000000-0000-4000-8000-000000000002')), 0,
  'pero no la de uno de junta');
select is(tests.error_de($$select ruta from public.documentos$$), '42501', 'la ruta no se lee de la tabla');
select is(public.quitar_documento('f0000000-0000-4000-8000-000000000001'), null, 'un socio no quita documentos');
select is(tests.error_de($$insert into public.documentos (club_id, titulo, ruta, nombre_fichero, tipo, bytes, subido_por) values
  ('c0000000-0000-4000-8000-000000000001', 'Mío', 'c0000000-0000-4000-8000-000000000001/d.00000000-0000-4000-8000-000000000004.pdf', 'x.pdf', 'application/pdf', 10,
   '10000000-0000-4000-8000-000000000006')$$),
  '42501', 'un socio no sube documentos');

-- De otro club: nada.
select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*)::int from public.documento_ruta('f0000000-0000-4000-8000-000000000001')), 0, 'de otro club no se descarga');

select tests.como('10000000-0000-4000-8000-000000000002');
select is(public.quitar_documento('f0000000-0000-4000-8000-000000000001'),
  'c0000000-0000-4000-8000-000000000001/d.00000000-0000-4000-8000-000000000001.pdf', 'la junta lo quita y le llega la ruta para borrar el fichero');

select * from finish();
