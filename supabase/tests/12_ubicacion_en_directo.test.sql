-- Pruebas de la ubicación en directo durante una salida. Uso: npm run test:db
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

-- Motoclub Viento Sur (c000…01): 03 tesorero · 04 jefe de ruta · 06, 07 y 08 socios. 22: socio del otro club.
-- Una salida que empieza dentro de una hora, a la que van 06 y 07.
delete from public.ubicaciones;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro)
values ('30000000-0000-4000-8000-0000000000aa', 'c0000000-0000-4000-8000-000000000001', 'Prueba en directo', now() + interval '1 hour', 'Local del club');
insert into public.asistencias (salida_id, usuario_id) values
  ('30000000-0000-4000-8000-0000000000aa', '10000000-0000-4000-8000-000000000006'),
  ('30000000-0000-4000-8000-0000000000aa', '10000000-0000-4000-8000-000000000007');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.ubicaciones (salida_id, lat, lon) values ('30000000-0000-4000-8000-0000000000aa', 36.84, -2.46)$$),
          null, 'quien va a la salida comparte su ubicación');
select is(tests.error_de($$insert into public.ubicaciones (salida_id, lat, lon) values ('30000000-0000-4000-8000-000000000021', 36.84, -2.46)$$),
          'JAU080', 'no se comparte en una salida de otro día');

select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$insert into public.ubicaciones (salida_id, lat, lon) values ('30000000-0000-4000-8000-0000000000aa', 36.84, -2.46)$$),
          'JAU081', 'quien no está apuntado no comparte');
select is((select count(*) from public.ubicaciones), 0::bigint, 'ni ve por dónde van los demás');

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*) from public.ubicaciones), 1::bigint, 'otro asistente sí lo ve');
select is(tests.filas($$update public.ubicaciones set lat = 0$$), 0, 'pero no mueve la ubicación de otro');

select tests.como('10000000-0000-4000-8000-000000000004');
select is((select count(*) from public.ubicaciones), 1::bigint, 'quien organiza salidas lo ve aunque no vaya');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.ubicaciones), 0::bigint, 'desde otro club no se ve nada');

-- Una posición vieja deja de enseñarse a los demás.
reset role;
select set_config('request.jwt.claims', '', true);
alter table public.ubicaciones disable trigger a_reglas;
update public.ubicaciones set actualizada_en = now() - interval '4 hours';
alter table public.ubicaciones enable trigger a_reglas;

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*) from public.ubicaciones), 0::bigint, 'una posición de hace horas ya no se enseña');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.filas($$delete from public.ubicaciones$$), 1, 'y cada uno borra la suya al dejar de compartir');

select * from finish();
rollback;
