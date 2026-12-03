-- Pruebas de la migración 99: la clasificación de toda Jauría, más difícil de falsear.
-- Uso: npm run test:db
-- Las salidas van en junio y julio del año pasado, para que la prueba no dependa del día en que se pase.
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
create function tests.dia(p_mes int, p_dia int) returns timestamptz language sql as $$
  select make_timestamptz(extract(year from now())::int - 1, p_mes, p_dia, 10, 0, 0, 'Europe/Madrid')
$$;
create function tests.salida(p_id int, p_fecha timestamptz, p_antelacion interval) returns uuid language plpgsql as $$
declare v uuid := ('3e000000-0000-4000-8000-0000000000' || lpad(p_id::text, 2, '0'))::uuid;
begin
  insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, creado_en, ruta_km, estado)
  values (v, 'c0000000-0000-4000-8000-000000000001', 'Ruta ' || p_id, p_fecha, 'Bar', true, true,
          p_fecha - p_antelacion, p_fecha - p_antelacion, 50, 'programada');
  return v;
end
$$;
create function tests.van(p_salida uuid, p_llegan int[], p_sin_llegar int[] default '{}') returns void language plpgsql as $$
begin
  insert into public.asistencias (salida_id, usuario_id, club_id)
  select p_salida, ('10000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid, 'c0000000-0000-4000-8000-000000000001'
  from unnest(p_llegan || p_sin_llegar) n on conflict do nothing;
  insert into public.llegadas (salida_id, usuario_id, club_id, llegado_en)
  select p_salida, ('10000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid, 'c0000000-0000-4000-8000-000000000001',
         (select fecha from public.salidas where id = p_salida)
  from unnest(p_llegan) n;
end
$$;

set local session_replication_role = replica;
update public.miembros set alta_en = '2000-01-01' where club_id = 'c0000000-0000-4000-8000-000000000001';
-- La 11 entra en el club el 1 de junio: el 6 de junio aún no lleva 14 días.
update public.miembros set alta_en = tests.dia(6, 1) where usuario_id = '10000000-0000-4000-8000-000000000011'
  and club_id = 'c0000000-0000-4000-8000-000000000001';
select tests.van(tests.salida(1, tests.dia(6, 1), '5 days'), '{6,7,8,9}');           -- cuenta
select tests.van(tests.salida(2, tests.dia(6, 2), '1 day'), '{6,7,8,9}');            -- anunciada con un día: no
select tests.van(tests.salida(3, tests.dia(6, 3), '5 days'), '{7,8,9,10}', '{6}');   -- la 6 va sin «Estoy aquí»
select tests.van(tests.salida(4, tests.dia(6, 6), '5 days'), '{6,7,8,11}');          -- la 11 es nueva: solo 3 valen
select tests.van(tests.salida(10 + d, tests.dia(7, d), '5 days'), '{6,7,8,9}') from generate_series(1, 10) d;  -- 10 en julio
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000006');
create temp table yo6 as select * from public.clasificacion_jauria(extract(year from now())::int - 1) where soy_yo;
reset role;
select tests.como('10000000-0000-4000-8000-000000000007');
create temp table yo7 as select * from public.clasificacion_jauria(extract(year from now())::int - 1) where soy_yo;
reset role;

select is((select salidas from yo6), 9, 'la 6: la del 1 de junio y 8 de julio');
select is((select salidas from yo7), 10, 'la 7: además la del 3 de junio, donde marcó su «Estoy aquí»');
select ok((select salidas from yo6) < 11, 'una salida anunciada con un día de antelación no cuenta');
select ok((select salidas from yo7) < 12, 'ni una con una cuenta de menos de 14 días entre los 4 «Estoy aquí»');
select ok((select salidas from yo7) - 2 <= 8, 'como mucho 8 salidas al mes');
select is((select km from yo6), 9 * 50, 'los km van con las salidas que cuentan');

select * from finish();
rollback;
