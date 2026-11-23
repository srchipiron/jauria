-- Pruebas del mote, las firmas de las noticias y el ranking de salidas. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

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

-- Usuarios del Motoclub Viento Sur: 01 presidente · 02 junta (autora de la noticia 2000…01) · 06 y 07 socios · 12 simpatizante. 22: otro club.

-- Una salida de prueba ya celebrada, con ruta, a la que fueron 06 y 07; y otra, cancelada, que no debe contar.
-- (Fuera de la app, sin sesión de usuario: primero con fecha futura para poder apuntar, y luego se pasa al pasado.)
-- Antes se quitan los motes y las salidas pasadas de los datos de ejemplo, para que las cuentas sean solo las de aquí.
update public.perfiles set mote = null;
delete from public.asistencias a using public.salidas s where s.id = a.salida_id and s.fecha < now();
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, ruta) values
  ('30000000-0000-4000-8000-0000000000a1', 'c0000000-0000-4000-8000-000000000001', 'Pasada de prueba', now() + interval '1 day', 'Plaza',
   '[[36.0, -2.0], [36.0, -2.1], [36.1, -2.1]]'),
  ('30000000-0000-4000-8000-0000000000a2', 'c0000000-0000-4000-8000-000000000001', 'Cancelada de prueba', now() + interval '1 day', 'Plaza', null);
insert into public.asistencias (salida_id, usuario_id) values
  ('30000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000006'),
  ('30000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000007'),
  ('30000000-0000-4000-8000-0000000000a2', '10000000-0000-4000-8000-000000000006');
update public.salidas set fecha = now() - interval '2 days' where id in ('30000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-0000000000a2');
update public.salidas set estado = 'cancelada' where id = '30000000-0000-4000-8000-0000000000a2';

-- ---------------------------------------------------------------------------------------------
-- Mote
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$update public.perfiles set mote = 'La Rubia' where id = '10000000-0000-4000-8000-000000000006'$$),
          null, 'el socio se pone su mote');
select is(tests.error_de($$update public.perfiles set mote = '   ' where id = '10000000-0000-4000-8000-000000000006'$$),
          '23514', 'un mote en blanco no vale (se deja vacío de verdad)');

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select mote from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          'La Rubia', 'el mote sale en la ficha de un compañero');

-- ---------------------------------------------------------------------------------------------
-- Firmas de las noticias
-- ---------------------------------------------------------------------------------------------
select is((select autor || ' / ' || coalesce(editor, 'nadie') from public.noticia_firmas('20000000-0000-4000-8000-000000000001')),
          'Lucía Martín / nadie', 'un socio ve quién publicó la noticia');

select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$update public.noticias set titulo = 'Título corregido', autor_id = '10000000-0000-4000-8000-000000000001',
                                  editada_por = '10000000-0000-4000-8000-000000000007'
                           where id = '20000000-0000-4000-8000-000000000001'$$),
          null, 'el presidente corrige una noticia que escribió otra persona');

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select autor || ' / ' || editor from public.noticia_firmas('20000000-0000-4000-8000-000000000001')),
          'Lucía Martín / Ramón Cortés', 'la firma de quien la modificó la pone la base de datos, y el autor no cambia');

select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$update public.noticias set fijada = true where id = '20000000-0000-4000-8000-000000000003'$$),
          null, 'fijar una noticia arriba…');
select is((select editada_por from public.noticias where id = '20000000-0000-4000-8000-000000000003'), null,
          '…no cuenta como modificarla');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select autor from public.noticia_firmas('20000000-0000-4000-8000-000000000001')), 'Lucía Martín',
          'el simpatizante también ve quién firma una noticia pública de su club');
select is((select count(*) from public.noticia_firmas('20000000-0000-4000-8000-000000000003')), 0::bigint,
          'pero no las de una noticia que no puede ver');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.noticia_firmas('20000000-0000-4000-8000-000000000001')), 0::bigint,
          'fuera del club no se dan nombres de socios');

-- ---------------------------------------------------------------------------------------------
-- Ranking
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000007');
-- La salida de prueba: 1 salida y unos 20,1 km de ruta → 10 + 2 = 12 puntos para cada uno de los dos que fueron.
select is((select string_agg(coalesce(mote, nombre) || ':' || salidas || ':' || puntos, ' · ' order by coalesce(mote, nombre))
           from public.ranking_de_salidas('c0000000-0000-4000-8000-000000000001')
           where usuario_id in ('10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000007')
             and salidas = 1),
          'Javi Molina:1:12 · La Rubia:1:12',
          'el ranking cuenta las salidas celebradas (no las canceladas) y suma puntos por salida y por kilómetros');
select is((select count(*) from public.ranking_de_salidas('c0000000-0000-4000-8000-000000000001', 1999)), 0::bigint,
          'por año: en un año sin salidas no hay nadie');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.ranking_de_salidas('c0000000-0000-4000-8000-000000000001')), 0::bigint,
          'el ranking de un club no se ve desde otro');

select * from finish();
rollback;
