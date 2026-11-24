-- Pruebas de «La Manada» (puntos por salir a rodar). Uso: npm run test:db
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
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000007');
select ok((select fotos >= 5 from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000007'),
          'las fotos cuentan (5 por salida como mucho)');
select ok((select (puntos - (rutas * 100 + km + organizadas * 150 + fotos * 10 + motos_del_dia * 50)) = 0
           from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000007'),
          'los puntos salen de la cuenta: 100 por salida, 1 por km, 150 por organizar, 10 por foto y 50 por moto del día');
select ok((select organizadas >= 1 from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000004'),
          'quien organiza una salida que se celebra con gente suma la organización');
select ok((select km >= 120 from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000007'),
          'los kilómetros de la ruta suman');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*) from public.manada('c0000000-0000-4000-8000-000000000001')), 0::bigint, 'el simpatizante no ve la manada');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.manada('c0000000-0000-4000-8000-000000000001')), 0::bigint, 'desde otro club no se ve');

select * from finish();
rollback;
