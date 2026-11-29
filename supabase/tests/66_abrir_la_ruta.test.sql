-- Pruebas de la migración 81: abrir la ruta en el punto de encuentro. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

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
grant execute on all functions in schema tests to anon, authenticated;

-- 04: Marta, jefa de ruta de Viento Sur. 07 y 08: socios.
select tests.como('10000000-0000-4000-8000-000000000004');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, encuentro_lat, encuentro_lon) values
  ('3f000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Abierta y con gente', now() + interval '2 days', 'Aquí', 36.8, -2.4),
  ('3f000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Nadie la abrió', now() + interval '2 days', 'Aquí', 36.8, -2.4),
  ('3f000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'Solo fue ella', now() + interval '2 days', 'Aquí', 36.8, -2.4);
select is((select abrir_obligatorio from public.salidas where id = '3f000000-0000-4000-8000-000000000001'), true, 'una salida nueva hay que abrirla');
select is((select count(*)::int from public.asistencias where salida_id = '3f000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000004'), 1,
  'quien la crea queda apuntado');
update public.salidas set abrir_obligatorio = false where id = '3f000000-0000-4000-8000-000000000001';
select is((select abrir_obligatorio from public.salidas where id = '3f000000-0000-4000-8000-000000000001'), true, 'y nadie le quita la obligación desde la app');
reset role;
select set_config('request.jwt.claims', '', true);

-- Pasan 2 horas desde la hora de salida. Van 04, 07 y 08 a las tres.
set local session_replication_role = replica;
update public.salidas set fecha = now() - interval '2 hours' where id::text like '3f000000-%';
insert into public.asistencias (salida_id, usuario_id, club_id)
select s, u, 'c0000000-0000-4000-8000-000000000001'
from unnest(array['3f000000-0000-4000-8000-000000000001', '3f000000-0000-4000-8000-000000000002', '3f000000-0000-4000-8000-000000000003']::uuid[]) s,
     unnest(array['10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000008']::uuid[]) u
on conflict do nothing;
update public.salidas s set apuntados = (select count(*) from public.asistencias a where a.salida_id = s.id) where id::text like '3f000000-%';
-- Llegadas: en la 1, ella y 07; en la 2, solo 07 (ella no); en la 3, solo ella.
insert into public.llegadas (salida_id, usuario_id, club_id) values
  ('3f000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001'),
  ('3f000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001'),
  ('3f000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001'),
  ('3f000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001');
set local session_replication_role = origin;

select is(private.cancelar_salidas_sin_abrir(), 2, 'se cancelan solas dos');
select is((select estado from public.salidas where id = '3f000000-0000-4000-8000-000000000001'), 'programada', 'la que abrió y a la que llegaron dos sigue en pie');
select is((select estado from public.salidas where id = '3f000000-0000-4000-8000-000000000002'), 'cancelada', 'la que no abrió quien la creó, cancelada');
select is((select estado from public.salidas where id = '3f000000-0000-4000-8000-000000000003'), 'cancelada', 'la que solo hizo ella, cancelada');
select is((select fue from public.asistencias where salida_id = '3f000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000007'), true,
  'quien llegó, fue');
select is((select fue from public.asistencias where salida_id = '3f000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000008'), false,
  'quien se apuntó y no llegó, no fue');

-- Pasar lista a mano no cuela a quien no llegó.
select tests.como('10000000-0000-4000-8000-000000000004');
select is(public.pasar_lista('3f000000-0000-4000-8000-000000000001',
  array['10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000008']::uuid[]), 2,
  'pasar lista solo confirma a quien llegó');
select is(tests.error_de($$update public.salidas set estado = 'programada' where id = '3f000000-0000-4000-8000-000000000002'$$), 'JAU027',
  'una cancelada sola no se vuelve a poner en pie');
reset role;
select is((select count(*)::int from public.salidas where abrir_obligatorio and fecha < now() - interval '1 day'), 0,
  'las salidas de antes no tienen la obligación');

-- Unirse por el camino: la ruta pasa por (36.9, -2.2); la salida empezó hace media hora y Nuria (08) va.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, encuentro_lat, encuentro_lon, ruta, creado_por, abrir_obligatorio, fecha_puesta_en, con_organizador)
values ('3f000000-0000-4000-8000-000000000009', 'c0000000-0000-4000-8000-000000000001', 'Almería - Níjar', now() - interval '30 minutes', 'Almería',
        36.84, -2.46, '[[36.84, -2.46], [36.9, -2.2], [36.96, -2.2]]'::jsonb, '10000000-0000-4000-8000-000000000004', true, now() - interval '3 days', true);
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('3f000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000001');
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$select public.estoy_aqui('3f000000-0000-4000-8000-000000000009', 37.5, -1.5)$$), 'JAU082', 'lejos de la ruta, no');
select is(tests.error_de($$select public.estoy_aqui('3f000000-0000-4000-8000-000000000009', 36.901, -2.201)$$), null, 'en Níjar, junto a la ruta, sí');
reset role;
select is((select donde from public.llegadas where salida_id = '3f000000-0000-4000-8000-000000000009' and usuario_id = '10000000-0000-4000-8000-000000000008'), 'ruta',
  'y queda como que se unió por el camino');

select * from finish();
rollback;
