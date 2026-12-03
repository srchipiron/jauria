-- Pruebas de la migración 93: tope diario de puntos en las salidas que se confirman solas. Uso: npm run test:db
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

select is((select (puntos->>'tope_dia_libre')::int from public.ajustes_manada where id = 1), 200, 'el tope de partida es 200');

-- Cabo Mayor (c…02) como grupo: 21 lo lleva, 22 y 23 son miembros.
update public.clubes set tipo = 'grupo' where id = 'c0000000-0000-4000-8000-000000000002';
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, oficial, creado_en, fecha_puesta_en, con_organizador, ruta_km) values
  -- La propone el miembro 22 con dos días de aviso y la confirman tres «Estoy aquí»: sin quien organiza.
  ('3e000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', 'Desde el sofá', now() - interval '3 hours', 'Bar',
   '10000000-0000-4000-8000-000000000022', true, now() - interval '3 days', now() - interval '3 days', false, 150),
  -- Otro día, una de quien lo lleva: esa no tiene tope.
  ('3e000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'La de verdad', now() - interval '2 days', 'Bar',
   '10000000-0000-4000-8000-000000000021', true, now() - interval '5 days', now() - interval '5 days', true, 150);
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('3e000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000002'),
  ('3e000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000022', 'c0000000-0000-4000-8000-000000000002'),
  ('3e000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000023', 'c0000000-0000-4000-8000-000000000002'),
  ('3e000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000002'),
  ('3e000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000022', 'c0000000-0000-4000-8000-000000000002');
insert into public.llegadas (salida_id, usuario_id, club_id, llegado_en)
  select '3e000000-0000-4000-8000-000000000001', u, 'c0000000-0000-4000-8000-000000000002', now() - interval '4 hours'
  from unnest(array['10000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000022', '10000000-0000-4000-8000-000000000023']::uuid[]) u;
set local session_replication_role = origin;

select is(private.salida_cuenta('3e000000-0000-4000-8000-000000000001'), true, 'la salida sin quien organiza cuenta (tres «Estoy aquí»)');

-- 22 en «Desde el sofá»: 100 por ir + 150 km + 150 organizar + 20 por los otros dos + 25 puntual = 445 → 200.
select tests.como('10000000-0000-4000-8000-000000000022');
select is((select puntos from public.mis_puntos('c0000000-0000-4000-8000-000000000002', 1000) where concepto = 'tope'), -245,
  'el historial enseña lo que pasa del tope como una línea en negativo');
select is((select sum(puntos)::int from public.mis_puntos('c0000000-0000-4000-8000-000000000002', 1000)),
          (select m.puntos from public.manada('c0000000-0000-4000-8000-000000000002') m where m.usuario_id = '10000000-0000-4000-8000-000000000022'),
  'y sigue sumando lo mismo que La Manada');
select is((select r.puntos from public.resumen_de_salida('3e000000-0000-4000-8000-000000000001') r where r.usuario_id = '10000000-0000-4000-8000-000000000022'), 200,
  'el resumen de la ruta da como mucho el tope');
select is((select r.puntos from public.resumen_de_salida('3e000000-0000-4000-8000-000000000002') r where r.usuario_id = '10000000-0000-4000-8000-000000000022'), 250,
  'en la salida de quien organiza no hay tope (100 + 150 km)');

-- 23 solo fue a la del sofá: 100 + 150 + 25 = 275 → 200. Los retos del mes no cuentan aquí
-- (no tienen tope y, según el mes, esta salida completa alguno).
select tests.como('10000000-0000-4000-8000-000000000023');
-- Sin los retos del mes, que no entran en el tope: de madrugada la salida «de hace 3 horas» empieza antes de las 9 y
-- cumple el reto del madrugón (+75), y la prueba fallaba según la hora a la que se pasara.
select is((select sum(puntos)::int from public.mis_puntos('c0000000-0000-4000-8000-000000000002', 1000)
           where fecha > now() - interval '1 day' and concepto <> 'reto'), 200, 'a quien solo fue, también 200 ese día');

-- Si la administración sube el tope, cuenta al momento.
reset role;
update public.ajustes_manada set puntos = puntos || '{"tope_dia_libre": 300}' where id = 1;
select tests.como('10000000-0000-4000-8000-000000000022');
select is((select r.puntos from public.resumen_de_salida('3e000000-0000-4000-8000-000000000001') r where r.usuario_id = '10000000-0000-4000-8000-000000000022'), 300,
  'con el tope a 300, la del sofá da 300');

select * from finish();
rollback;
