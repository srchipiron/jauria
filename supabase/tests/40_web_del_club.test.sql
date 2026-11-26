-- Pruebas de la migración 50: la web del club a su gusto. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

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
grant execute on function tests.error_de(text) to anon, authenticated;

-- Viento Sur (c…01): el presidente 01 administra el club; la secretaria 02 y el socio 06, no. Cabo Mayor es c…02.
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$update public.clubes set
    web_secciones = array['quienes', 'salidas', 'unirme'],
    web_boton = 'Ven a rodar',
    web_galeria = array['c0000000-0000-4000-8000-000000000001/g1.webp', 'c0000000-0000-4000-8000-000000000001/g2.webp'],
    sede_nombre = 'Bar La Curva', sede_lat = 36.84, sede_lon = -2.46
  where id = 'c0000000-0000-4000-8000-000000000001'$$),
  null, 'quien administra el club cambia orden, botón, galería y sede');
select is((select web_boton from public.clubes where id = 'c0000000-0000-4000-8000-000000000001'), 'Ven a rodar',
  'el botón queda guardado');
select is(tests.error_de($$update public.clubes set web_secciones = array['salidas', 'tienda']
  where id = 'c0000000-0000-4000-8000-000000000001'$$), '23514', 'un apartado que no existe no vale');
select is(tests.error_de($$update public.clubes set web_secciones = array['salidas', 'salidas']
  where id = 'c0000000-0000-4000-8000-000000000001'$$), '23514', 'un apartado no se repite');
select is(tests.error_de($$update public.clubes set web_galeria = array['c0000000-0000-4000-8000-000000000002/ajena.webp']
  where id = 'c0000000-0000-4000-8000-000000000001'$$), 'JAU050', 'la galería solo lleva imágenes del club');
select is(tests.error_de($$update public.clubes set sede_lat = 36.8, sede_lon = null
  where id = 'c0000000-0000-4000-8000-000000000001'$$), '23514', 'latitud y longitud de la sede van juntas');
select is(tests.error_de($$update public.clubes set web_boton = repeat('x', 41)
  where id = 'c0000000-0000-4000-8000-000000000001'$$), '23514', 'el botón no pasa de 40 letras');

-- La junta y el socio no cambian la web (la regla de siempre: solo quien administra el club).
select tests.como('10000000-0000-4000-8000-000000000002');
update public.clubes set web_boton = 'De la junta', web_secciones = null, sede_lat = null, sede_lon = null, web_galeria = '{}'
  where id = 'c0000000-0000-4000-8000-000000000001';
select tests.como('10000000-0000-4000-8000-000000000006');
update public.clubes set web_boton = 'Del socio' where id = 'c0000000-0000-4000-8000-000000000001';
select is((select array[web_boton, web_secciones[1], sede_lat::text, cardinality(web_galeria)::text]
           from public.clubes where id = 'c0000000-0000-4000-8000-000000000001'),
  array['Ven a rodar', 'quienes', '36.84', '2'], 'ni la junta ni un socio cambian la web');

-- Apartados propios.
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$insert into public.web_bloques (id, club_id, titulo, texto, orden) values
  ('e5000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Nuestra historia', 'Empezamos en 2009.', 1)$$),
  null, 'quien administra añade un apartado');
update public.web_bloques set titulo = 'Nuestra historia, corregida' where id = 'e5000000-0000-4000-8000-000000000001';
select is((select titulo from public.web_bloques where id = 'e5000000-0000-4000-8000-000000000001'), 'Nuestra historia, corregida',
  'y lo corrige');
select is(tests.error_de($$insert into public.web_bloques (club_id, titulo, foto_ruta) values
  ('c0000000-0000-4000-8000-000000000001', 'Con foto ajena', 'c0000000-0000-4000-8000-000000000002/x.webp')$$),
  'JAU050', 'la foto de un apartado tiene que ser del club');
select is(tests.error_de($$insert into public.web_bloques (club_id, titulo) values ('c0000000-0000-4000-8000-000000000002', 'Ajeno')$$),
  '42501', 'no añade apartados en otro club');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.web_bloques (club_id, titulo) values ('c0000000-0000-4000-8000-000000000001', 'Mío')$$),
  '42501', 'un socio no añade apartados');
update public.web_bloques set titulo = 'Cambiado' where id = 'e5000000-0000-4000-8000-000000000001';
delete from public.web_bloques where id = 'e5000000-0000-4000-8000-000000000001';
select is((select titulo from public.web_bloques where id = 'e5000000-0000-4000-8000-000000000001'), 'Nuestra historia, corregida',
  'un socio no los cambia ni los borra');

select tests.como('10000000-0000-4000-8000-000000000001');
insert into public.web_bloques (club_id, titulo, orden)
  select 'c0000000-0000-4000-8000-000000000001', 'Apartado ' || n, n + 1 from generate_series(1, 9) n;
select is((select count(*)::int from public.web_bloques where club_id = 'c0000000-0000-4000-8000-000000000001'), 10,
  'caben 10 apartados');
select is(tests.error_de($$insert into public.web_bloques (club_id, titulo) values ('c0000000-0000-4000-8000-000000000001', 'El once')$$),
  'JAU058', 'el undécimo no cabe');
delete from public.web_bloques where club_id = 'c0000000-0000-4000-8000-000000000001' and titulo like 'Apartado %';
select is((select count(*)::int from public.web_bloques where club_id = 'c0000000-0000-4000-8000-000000000001'), 1,
  'quien administra los borra');

-- Un apartado de un club que está desactivado no sale.
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.web_bloques (club_id, titulo) values ('c0000000-0000-4000-8000-000000000002', 'De Cabo Mayor');
update public.clubes set activo = false where id = 'c0000000-0000-4000-8000-000000000002';

set local role anon;
select is((select count(*)::int from public.web_bloques where club_id = 'c0000000-0000-4000-8000-000000000001'), 1,
  'sin sesión se ven los apartados de un club activo');
select is((select count(*)::int from public.web_bloques where club_id = 'c0000000-0000-4000-8000-000000000002'), 0,
  'y no los de un club desactivado');
select is((select array[web_boton, web_secciones[1], sede_nombre, sede_lat::text, web_galeria[1]]
           from public.clubes where id = 'c0000000-0000-4000-8000-000000000001'),
  array['Ven a rodar', 'quienes', 'Bar La Curva', '36.84', 'c0000000-0000-4000-8000-000000000001/g1.webp'],
  'sin sesión se leen el orden, el botón, la sede y la galería');

select * from finish();
