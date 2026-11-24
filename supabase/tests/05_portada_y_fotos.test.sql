-- Pruebas de la portada del club, las fotos de las noticias y el almacén de imágenes. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

create function tests.sin_sesion() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'anon', true);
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

create function tests.filas(p_sql text) returns int language plpgsql as $$
declare
  v_filas int;
begin
  execute p_sql;
  get diagnostics v_filas = row_count;
  return v_filas;
end
$$;

-- Clubes:   demo = c0000000-0000-4000-8000-000000000001     norte = c0000000-0000-4000-8000-000000000002
-- Usuarios del Motoclub Viento Sur: 01 presidente · 02 junta · 06 socio.

-- ---------------------------------------------------------------------------------------------
-- La portada la personaliza quien administra el club
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000001');

select is(tests.filas($$update public.clubes
                        set lema = 'Lema nuevo', color = '#22c55e', enlace_instagram = 'https://instagram.test/motoclubdemo',
                            logo_ruta = 'c0000000-0000-4000-8000-000000000001/logo-prueba.jpg'
                        where slug = 'demo'$$),
          1, 'el presidente cambia la portada de su club');
select is(tests.filas($$update public.clubes set lema = 'Colado' where slug = 'ejemplo-norte'$$), 0,
          'pero no la de otro club');
select is(tests.error_de($$update public.clubes set color = 'naranja' where slug = 'demo'$$), '23514',
          'el color tiene que ser un color');
select is(tests.error_de($$update public.clubes set enlace_web = 'http://sin-candado.test' where slug = 'demo'$$), '23514',
          'los enlaces tienen que ser https');
select is(tests.error_de($$update public.clubes set slug = 'otro-nombre' where slug = 'demo'$$), 'JAU051',
          'la dirección del club no se cambia desde el club');
select is(tests.error_de($$update public.clubes set activo = false where slug = 'demo'$$), 'JAU051',
          'ni se desactiva el club desde dentro');
select is(tests.error_de($$update public.clubes set portada_ruta = 'c0000000-0000-4000-8000-000000000002/ajena.jpg' where slug = 'demo'$$),
          'JAU050', 'la foto de portada tiene que ser del propio club');

select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.filas($$update public.clubes set lema = 'Lo cambia la junta' where slug = 'demo'$$), 0,
          'la junta no cambia la portada (solo quien administra el club)');

select tests.sin_sesion();
select is((select lema from public.clubes where slug = 'demo'), 'Lema nuevo', 'la portada nueva se ve sin sesión');

-- ---------------------------------------------------------------------------------------------
-- Noticias con fotos
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000002');

select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo, visibilidad, fijada, fotos)
                           values ('c0000000-0000-4000-8000-000000000001', 'Con fotos', 'Texto', 'publica', true,
                                   array['c0000000-0000-4000-8000-000000000001/uno.jpg', 'c0000000-0000-4000-8000-000000000001/dos.jpg'])$$),
          null, 'la junta publica una noticia con fotos y la fija arriba');
select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo, fotos)
                           values ('c0000000-0000-4000-8000-000000000001', 'Foto ajena', 'Texto',
                                   array['c0000000-0000-4000-8000-000000000002/ajena.jpg'])$$),
          'JAU050', 'una noticia no lleva fotos de otro club');
select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo, fotos)
                           values ('c0000000-0000-4000-8000-000000000001', 'Ruta rara', 'Texto',
                                   array['c0000000-0000-4000-8000-000000000001/../otra/foto.jpg'])$$),
          'JAU050', 'ni rutas con trampa');
select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo, fotos)
                           select 'c0000000-0000-4000-8000-000000000001', 'Demasiadas', 'Texto',
                                  array_agg('c0000000-0000-4000-8000-000000000001/f' || n || '.jpg') from generate_series(1, 7) n$$),
          '23514', 'como mucho, 6 fotos por noticia');
select is((select titulo from public.noticias where club_id = 'c0000000-0000-4000-8000-000000000001'
           order by fijada desc, publicada_en desc limit 1),
          'Con fotos', 'la noticia fijada sale la primera');

-- ---------------------------------------------------------------------------------------------
-- Almacén: quién sube y borra imágenes
-- ---------------------------------------------------------------------------------------------
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'c0000000-0000-4000-8000-000000000001/prueba-junta.jpg')$$),
          null, 'la junta sube una imagen a la carpeta de su club');
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'c0000000-0000-4000-8000-000000000002/prueba-junta.jpg')$$),
          '42501', 'pero no a la de otro club');
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'suelto.jpg')$$),
          '42501', 'ni fuera de la carpeta de un club');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'c0000000-0000-4000-8000-000000000001/prueba-socio.jpg')$$),
          '42501', 'un socio no sube imágenes');
-- El borrado no se prueba aquí: el almacén no deja borrar por SQL, solo por su API (lo cubre la prueba de recorrido).

-- ---------------------------------------------------------------------------------------------
-- Tope de imágenes por club
-- ---------------------------------------------------------------------------------------------
-- Jauría (fuera de la app, sin sesión de usuario) deja el tope justo en lo que el club ya tiene guardado.
reset role;
select set_config('request.jwt.claims', '', true);
update public.clubes set limite_imagenes = private.imagenes_de_club(id) where slug = 'demo';

select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'c0000000-0000-4000-8000-000000000001/una-de-mas.webp')$$),
          '42501', 'con el tope alcanzado no entra ni una imagen más');
select ok((select usadas = limite and usadas >= 1 from public.uso_de_imagenes('c0000000-0000-4000-8000-000000000001')),
          'quien publica ve cuántas imágenes lleva el club y su tope');

select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$update public.clubes set limite_imagenes = 5000 where slug = 'demo'$$), 'JAU051',
          'el club no se sube su propio tope');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*) from public.uso_de_imagenes('c0000000-0000-4000-8000-000000000001')), 0::bigint,
          'un simpatizante no ve el uso del almacén');

-- ---------------------------------------------------------------------------------------------
-- Cartel de la salida (04: jefe de ruta del Motoclub Viento Sur)
-- ---------------------------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
update public.clubes set limite_imagenes = 300 where slug = 'demo';

select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'c0000000-0000-4000-8000-000000000001/cartel.prueba.webp')$$),
          null, 'quien organiza salidas sube el cartel a la carpeta del club');
select is(tests.error_de($$update public.salidas set cartel_ruta = 'c0000000-0000-4000-8000-000000000001/cartel.prueba.webp'
                           where id = '30000000-0000-4000-8000-000000000003'$$),
          null, 'y se lo pone a la salida');
select is(tests.error_de($$update public.salidas set cartel_ruta = 'c0000000-0000-4000-8000-000000000002/ajeno.webp'
                           where id = '30000000-0000-4000-8000-000000000003'$$),
          'JAU050', 'el cartel tiene que ser una imagen del propio club');

select * from finish();
rollback;
