-- Pruebas del punto de encuentro y la ruta de una salida. Uso: npm run test:db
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

-- Salida 3000…03: «Vuelta al cabo con paella», abierta y sin ruta en los datos de ejemplo.
-- Usuarios del Motoclub Viento Sur: 04 jefe de ruta · 06 socio.

-- ---------------------------------------------------------------------------------------------
-- El jefe de ruta pone el punto de encuentro y la ruta
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000004');

select is(tests.filas($$update public.salidas
                        set encuentro_lat = 36.0, encuentro_lon = -2.0, ruta_nombre = 'vuelta.gpx', ruta_km = 999,
                            ruta = '[[36.0, -2.0], [36.0, -2.1], [36.1, -2.1]]'
                        where id = '30000000-0000-4000-8000-000000000003'$$),
          1, 'el jefe de ruta guarda punto de encuentro y ruta');
-- 0,1° de longitud a 36° de latitud son unos 9,0 km; 0,1° de latitud, unos 11,1 km.
select ok((select ruta_km between 19.9 and 20.3 from public.salidas where id = '30000000-0000-4000-8000-000000000003'),
          'los kilómetros los calcula la base de datos, no quien guarda');

select is(tests.error_de($$update public.salidas set encuentro_lat = 95 where id = '30000000-0000-4000-8000-000000000003'$$),
          '23514', 'una latitud imposible no entra');
select is(tests.error_de($$update public.salidas set encuentro_lon = null where id = '30000000-0000-4000-8000-000000000003'$$),
          '23514', 'el punto de encuentro va completo o no va');
select is(tests.error_de($$update public.salidas set ruta = '[[36.0, -2.0]]' where id = '30000000-0000-4000-8000-000000000003'$$),
          '23514', 'una ruta de un solo punto no es una ruta');
select is(tests.error_de($$update public.salidas set ruta = '[[36.0, -2.0], ["a", 3]]' where id = '30000000-0000-4000-8000-000000000003'$$),
          'JAU024', 'una ruta con puntos mal formados no entra');
select is(tests.error_de($$update public.salidas set ruta = '[[36.0, -2.0], [136.0, -2.0]]' where id = '30000000-0000-4000-8000-000000000003'$$),
          'JAU024', 'ni con puntos fuera del mapa');
select is(tests.error_de($$update public.salidas set ruta_enlace = 'http://sin-candado.test/ruta' where id = '30000000-0000-4000-8000-000000000003'$$),
          '23514', 'el enlace a otra app tiene que ser https');
select is(tests.error_de($$update public.salidas set ruta_enlace = 'https://rutas.test/mi-ruta' where id = '30000000-0000-4000-8000-000000000003'$$),
          null, 'un enlace https sí entra');

-- ---------------------------------------------------------------------------------------------
-- Quién la ve y quién la toca
-- ---------------------------------------------------------------------------------------------
select tests.sin_sesion();
select is((select jsonb_array_length(ruta) from public.salidas where id = '30000000-0000-4000-8000-000000000003'), 3,
          'la ruta de una salida abierta se ve sin sesión');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.filas($$update public.salidas set ruta = null where id = '30000000-0000-4000-8000-000000000003'$$), 0,
          'un socio no toca la ruta');

-- ---------------------------------------------------------------------------------------------
-- Cambiar otra cosa no recalcula; quitar la ruta limpia lo que cuelga de ella
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000004');
select tests.filas($$update public.salidas set titulo = 'Vuelta al cabo', ruta_km = 5 where id = '30000000-0000-4000-8000-000000000003'$$);
select ok((select ruta_km between 19.9 and 20.3 from public.salidas where id = '30000000-0000-4000-8000-000000000003'),
          'al cambiar otra cosa, los kilómetros siguen siendo los calculados');
select tests.filas($$update public.salidas set ruta = null where id = '30000000-0000-4000-8000-000000000003'$$);
select is((select ruta_km::text || '/' || ruta_nombre from public.salidas where id = '30000000-0000-4000-8000-000000000003'), null,
          'al quitar la ruta se van sus kilómetros y su nombre');
select is((select encuentro_lat from public.salidas where id = '30000000-0000-4000-8000-000000000003'), 36.0::double precision,
          'y el punto de encuentro se queda');

select * from finish();
rollback;
