-- Pruebas de salidas oficiales y libres. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

create schema tests;
grant usage on schema tests to anon, authenticated;
create table tests.antes (n int);
grant all on tests.antes to authenticated;

create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.rutas(p_usuario uuid) returns int language sql as $$
  select rutas from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = p_usuario
$$;

-- Viento Sur: 04 jefa de ruta · 05 jefe de ruta · 07 y 08 socios.
select tests.como('10000000-0000-4000-8000-000000000007');
insert into tests.antes select tests.rutas('10000000-0000-4000-8000-000000000007');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro)
values ('3c000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Ruta libre de Javi', now() + interval '2 days', 'Aquí');
select is((select oficial from public.salidas where id = '3c000000-0000-4000-8000-000000000001'), false, 'la salida que propone un socio es libre');
select throws_ok($$ update public.salidas set oficial = true where id = '3c000000-0000-4000-8000-000000000001' $$, 'P0001', null,
                 'nadie la hace oficial a mano (JAU028)');

select tests.como('10000000-0000-4000-8000-000000000004');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro)
values ('3c000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Ruta oficial', now() + interval '2 days', 'Aquí');
select is((select oficial from public.salidas where id = '3c000000-0000-4000-8000-000000000002'), true, 'la que crea una jefa de ruta es oficial');

-- La libre pasa a ayer con 100 km, y van 04, 07 y 08 (como sistema, saltando las reglas para dejarlo exacto).
reset role;
select set_config('request.jwt.claims', '', true);
set local session_replication_role = replica;
-- (Una salida de antes de la migración 81: sin la obligación de abrirla, la lista se pasa a mano.)
update public.salidas set fecha = now() - interval '1 day', ruta_km = 100, abrir_obligatorio = false where id = '3c000000-0000-4000-8000-000000000001';
insert into public.asistencias (salida_id, usuario_id, club_id)
select '3c000000-0000-4000-8000-000000000001', u, 'c0000000-0000-4000-8000-000000000001'
from unnest(array['10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000008']::uuid[]) u on conflict do nothing;
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.rutas('10000000-0000-4000-8000-000000000007'), (select n from tests.antes), 'una salida libre no da puntos');

-- Un jefe de ruta que no fue no la hace oficial; la que fue, sin pasar lista, tampoco.
select tests.como('10000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.oficializar_salida('3c000000-0000-4000-8000-000000000001') $$, 'P0001', null,
                 'un jefe de ruta que no fue no la hace oficial (JAU076)');
select tests.como('10000000-0000-4000-8000-000000000004');
select throws_ok($$ select public.oficializar_salida('3c000000-0000-4000-8000-000000000001') $$, 'P0001', null,
                 'sin pasar lista no se hace oficial (JAU077)');
select tests.como('10000000-0000-4000-8000-000000000007');
select throws_ok($$ select public.oficializar_salida('3c000000-0000-4000-8000-000000000001') $$, 'P0001', null,
                 'un socio no la hace oficial');

-- La jefa de ruta que fue pasa lista (fueron ella y 07) y la hace oficial: ahora da puntos.
select tests.como('10000000-0000-4000-8000-000000000004');
select lives_ok($$ select public.pasar_lista('3c000000-0000-4000-8000-000000000001',
                   array['10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000007']::uuid[]) $$, 'pasa lista');
select lives_ok($$ select public.oficializar_salida('3c000000-0000-4000-8000-000000000001') $$, 'y la hace oficial');
select is(tests.rutas('10000000-0000-4000-8000-000000000007'), (select n from tests.antes) + 1, 'ya oficial, la salida cuenta');

-- Otra libre, sin jefe de ruta, pero con 3 «Estoy aquí»: cuenta sola.
reset role;
select set_config('request.jwt.claims', '', true);
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, oficial, creado_en, fecha_puesta_en)
values ('3c000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'Libre con llegadas', now() - interval '3 days', 'Aquí',
        '10000000-0000-4000-8000-000000000008', false, now() - interval '5 days', now() - interval '5 days');
insert into public.asistencias (salida_id, usuario_id, club_id)
select '3c000000-0000-4000-8000-000000000003', u, 'c0000000-0000-4000-8000-000000000001'
from unnest(array['10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000008']::uuid[]) u on conflict do nothing;
insert into public.llegadas (salida_id, usuario_id, club_id, llegado_en)
select '3c000000-0000-4000-8000-000000000003', u, 'c0000000-0000-4000-8000-000000000001', now() - interval '3 days'
from unnest(array['10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000008']::uuid[]) u;
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.rutas('10000000-0000-4000-8000-000000000007'), (select n from tests.antes) + 2, 'una libre con 3 «Estoy aquí» cuenta sola');

select * from finish();
rollback;
