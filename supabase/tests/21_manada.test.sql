-- Pruebas de «La Manada» (puntos por salir a rodar). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Viento Sur (c000…01): 04 jefa de ruta · 07 socio · 12 simpatizante. 22: otro club.
-- Una salida ya celebrada, nueva, de 120 km, organizada por 04, a la que fueron 04 y 07, con 7 fotos de 07.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por)
values ('3a000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Prueba de la manada', now() + interval '1 day', 'Aquí',
        '10000000-0000-4000-8000-000000000004');
insert into public.asistencias (salida_id, usuario_id) values
  ('3a000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004'),
  ('3a000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007');
-- La salida pasa a ser de ayer y con 120 km justos (los disparadores se saltan para dejarlo exacto).
set local session_replication_role = replica;
update public.salidas set fecha = now() - interval '1 day', ruta_km = 120 where id = '3a000000-0000-4000-8000-000000000001';
insert into public.salida_fotos (club_id, salida_id, autor_id, ruta)
select 'c0000000-0000-4000-8000-000000000001', '3a000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007',
       'c0000000-0000-4000-8000-000000000001/g.10000000-0000-4000-8000-000000000007.prueba' || n || '.webp'
from generate_series(1, 7) n;
-- Otra, de 300 km, para ver el tope de 200 puntos por km.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, ruta_km)
values ('3a000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Ruta larga', now() - interval '2 days', 'Aquí',
        '10000000-0000-4000-8000-000000000004', 300);
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('3a000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001');
set local session_replication_role = origin;

-- El catálogo de retos (como sistema, antes de entrar como nadie).
select ok((select count(*) = 3 and count(distinct codigo) = 3 from private.retos_del_mes('2026-11')), 'los 3 retos del mes son distintos');
select ok((select array_agg(codigo order by codigo) from private.retos_del_mes('2026-11'))
          <> (select array_agg(codigo order by codigo) from private.retos_del_mes('2026-12')), 'los retos cambian de un mes a otro');

select tests.como('10000000-0000-4000-8000-000000000007');
select ok((select fotos >= 5 from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000007'),
          'las fotos cuentan (5 por salida como mucho)');
select ok((select (puntos - (rutas * 100 + km_puntos + organizar_puntos + fotos * 10 + motos_del_dia * 50 + retos * 75)) = 0
           from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000007'),
          'los puntos salen de la cuenta: 100 por salida, km con tope, organizar, 10 por foto, 50 por moto del día y 75 por reto');
select ok((select km_puntos <= km and km - km_puntos >= 100
           from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000007'),
          'los km dan como mucho 200 puntos por salida (la de 300 km da 200)');
select ok((select organizar_puntos >= organizadas * 150 + 10
           from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000004'),
          'organizar da 10 más por cada uno que va');
select is((select count(*) from public.mis_retos('c0000000-0000-4000-8000-000000000001')), 3::bigint, 'cada mes hay 3 retos');
select ok(exists (select 1 from public.mis_puntos('c0000000-0000-4000-8000-000000000001', 50) where detalle = 'Prueba de la manada' and concepto = 'salida' and puntos = 220),
          'tus últimos puntos cuentan la salida con su porqué (100 + 120 km)');
select ok((select organizadas >= 1 from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000004'),
          'quien organiza una salida que se celebra con gente suma la organización');
select ok((select km >= 120 from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000007'),
          'los kilómetros de la ruta suman');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*) from public.manada('c0000000-0000-4000-8000-000000000001')), 0::bigint, 'el simpatizante no ve la manada');
select is((select count(*) from public.mis_puntos('c0000000-0000-4000-8000-000000000001')), 0::bigint, 'ni sus puntos ni sus retos');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.manada('c0000000-0000-4000-8000-000000000001')), 0::bigint, 'desde otro club no se ve');

select * from finish();
rollback;
