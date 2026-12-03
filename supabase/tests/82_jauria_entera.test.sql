-- Pruebas de la migración 98: Liga de clubes y de grupos, rareza en toda Jauría y clasificación de toda Jauría.
-- Uso: npm run test:db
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

-- Una salida oficial del club de ejemplo, ya celebrada, con quien organiza y 4 «Estoy aquí» (de 6, 7, 8 y 9).
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, creado_en, ruta_km, estado)
values ('3f000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Ruta buena', now() - interval '2 hours', 'Bar',
        true, true, now() - interval '5 days', now() - interval '5 days', 120, 'programada'),
       ('3f000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Ruta con pocos', now() - interval '3 days', 'Bar',
        true, true, now() - interval '9 days', now() - interval '9 days', 300, 'programada');
insert into public.asistencias (salida_id, usuario_id, club_id)
select s, ('10000000-0000-4000-8000-00000000000' || n)::uuid, 'c0000000-0000-4000-8000-000000000001'
from unnest(array['3f000000-0000-4000-8000-000000000001', '3f000000-0000-4000-8000-000000000002']::uuid[]) s, generate_series(6, 9) n
on conflict do nothing;
insert into public.llegadas (salida_id, usuario_id, club_id)
select '3f000000-0000-4000-8000-000000000001', ('10000000-0000-4000-8000-00000000000' || n)::uuid, 'c0000000-0000-4000-8000-000000000001'
from generate_series(6, 9) n;
-- La segunda solo tiene 3 «Estoy aquí»: no cuenta en toda Jauría.
insert into public.llegadas (salida_id, usuario_id, club_id)
select '3f000000-0000-4000-8000-000000000002', ('10000000-0000-4000-8000-00000000000' || n)::uuid, 'c0000000-0000-4000-8000-000000000001'
from generate_series(6, 8) n;
set local session_replication_role = origin;
update public.clubes set en_liga = true where id = 'c0000000-0000-4000-8000-000000000001';

-- 1. Ligas por tipo.
select ok(exists (select 1 from public.liga_clubes(null, 'club') where slug = 'demo'), 'el club sale en la Liga de Clubes');
select is((select count(*)::int from public.liga_clubes(null, 'grupo') where slug = 'demo'), 0, 'y no en la Liga de Grupos');
select ok((select km_por_miembro from public.liga_clubes(null, 'club') where slug = 'demo')
          <= (select km from public.liga_clubes(null, 'club') where slug = 'demo') / 10.0, 'un club reparte sus km al menos entre 10');

-- 2. Clasificación de toda Jauría.
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.clasificacion_jauria() where soy_yo), 1, 'te ves a ti aunque no salgas');
select is((select visible from public.clasificacion_jauria() where soy_yo), false, 'y se te dice que no sales');
select is((select puntos from public.clasificacion_jauria() where soy_yo), 220, 'solo cuenta la salida con 4 «Estoy aquí»: 100 + 120 km');
select is((select count(*)::int from public.clasificacion_jauria() where not soy_yo), 0, 'a quien no lo ha activado no lo ve nadie');
reset role;

select tests.como('10000000-0000-4000-8000-000000000007');
update public.perfiles set en_jauria = true where id = '10000000-0000-4000-8000-000000000007';
reset role;
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.clasificacion_jauria() where not soy_yo), 1, 'quien lo activa sale para los demás');
select ok((select nombre not like '% % %' from public.clasificacion_jauria() where not soy_yo), 'sale con mote o nombre e inicial, no el nombre entero');
reset role;

set local role anon;
select throws_ok($$ select * from public.clasificacion_jauria() $$, '42501', null, 'sin entrar no se ve');
reset role;

-- 3. Rareza en toda Jauría: solo cifras, que escribe el servidor.
set local role service_role;
insert into public.logros_recuento (club_id, clave, tienen, de) values
  ('c0000000-0000-4000-8000-000000000001', 'primera-ruta', 3, 12),
  ('c0000000-0000-4000-8000-000000000002', 'primera-ruta', 1, 3);
reset role;
select tests.como('10000000-0000-4000-8000-000000000006');
select throws_ok($$ select * from public.logros_recuento $$, '42501', null, 'el recuento no se lee directamente');
select is((select tienen::int || '/' || de::int from public.rareza_jauria() where clave = 'primera-ruta'), '4/15', 'la rareza suma todos los clubes');
select throws_ok($$ insert into public.logros_recuento (club_id, clave, tienen, de) values ('c0000000-0000-4000-8000-000000000001', 'x', 1, 1) $$,
  '42501', null, 'y nadie escribe cifras desde la app');
reset role;

select * from finish();
rollback;
