-- Pruebas de la migración 177: el aviso «Así ha quedado <año>», del 1 de enero a las 11 al 14 de enero.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.salen(p_ahora text) returns int language sql as $$
  select count(*)::int from private.aviso_del_anio('c0000000-0000-4000-8000-000000000001', p_ahora::timestamptz)
$$;
grant execute on all functions in schema tests to authenticated;

-- Una salida hecha en 2025, a la que fue Miguel (…06), y él y Pepe (…12, simpatizante) dentro desde antes.
set local session_replication_role = replica;
delete from public.salidas where club_id = 'c0000000-0000-4000-8000-000000000001' and fecha < '2026-01-01';
update public.miembros set alta_en = '2025-01-01' where club_id = 'c0000000-0000-4000-8000-000000000001'
  and usuario_id in ('10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000012');
delete from public.chat_vistos where canal = 'anio';
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.salen('2026-01-01 12:00+01'), 0, 'sin ninguna salida en el año, no hay nada que contar');
reset role;

set local session_replication_role = replica;
insert into public.salidas (id, club_id, creado_por, titulo, fecha, punto_encuentro, estado, fecha_puesta_en, con_organizador)
values ('30000000-0000-4000-8000-0000000159a1', 'c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'La de 2025', '2025-12-31 22:30+01', 'Local', 'programada', '2025-12-01', true);
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.salen('2026-01-01 12:00+01'), 0, 'con una salida a la que no fue nadie, tampoco');
reset role;
set local session_replication_role = replica;
insert into public.asistencias (salida_id, club_id, usuario_id) values ('30000000-0000-4000-8000-0000000159a1', 'c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006');
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.salen('2025-12-31 23:59+01'), 0, 'en Nochevieja aún no');
select is(tests.salen('2026-01-01 10:59+01'), 0, 'ni el día 1 antes de las 11');
select is(tests.salen('2026-01-01 11:00+01'), 1, 'el día 1 a las 11, sí');
select is((select titulo from private.aviso_del_anio('c0000000-0000-4000-8000-000000000001', '2026-01-01 11:00+01')), 'Así ha quedado 2025', 'con el año que acaba de terminar');
select is(tests.salen('2026-01-14 23:59+01'), 1, 'y hasta el 14 incluido');
select is(tests.salen('2026-01-15 00:00+01'), 0, 'el 15 se va');
reset role;

select tests.como('10000000-0000-4000-8000-000000000012');
select is(tests.salen('2026-01-02 12:00+01'), 0, 'al simpatizante, que no ve el resumen, no le sale');
reset role;

set local session_replication_role = replica;
update public.miembros set alta_en = '2026-01-01 15:00+01' where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000003';
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000003');
select is(tests.salen('2026-01-02 12:00+01'), 0, 'ni a quien ha entrado después');
reset role;

-- El toque al móvil: a quien tiene móvil y lo ha encendido; ni al simpatizante ni a quien ya lo ha abierto.
insert into public.suscripciones_avisos (usuario_id, endpoint, p256dh, auth)
select u::uuid, 'https://fcm.googleapis.com/fcm/send/prueba-159-' || right(u, 2), repeat('a', 87), repeat('b', 22)
from unnest(array['10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000001']) u;
insert into public.preferencias_avisos (usuario_id, en_pantalla)
select u::uuid, true from unnest(array['10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000001']) u
on conflict (usuario_id) do update set en_pantalla = true;
insert into public.chat_vistos (usuario_id, canal, ref, visto_en)
values ('10000000-0000-4000-8000-000000000001', 'anio', 'c0000000-0000-4000-8000-000000000001', '2026-01-01 09:00+01');
delete from private.empujes;
select ok(private.empujar_resumen_del_anio('2026-01-01 11:05+01') >= 1, 'el 1 de enero hay algún club al que avisar');
select results_eq($$select usuario_id from private.empujes where club_id = 'c0000000-0000-4000-8000-000000000001'$$,
  $$values ('10000000-0000-4000-8000-000000000006'::uuid)$$, 'solo a quien lo tiene encendido, ve el resumen y no lo ha abierto');

select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok($$select public.marcar_visto('anio', 'c0000000-0000-4000-8000-000000000001')$$, 'abrir el resumen lo marca');
select is(tests.salen('2026-01-02 12:00+01'), 0, 'y el aviso se va');
reset role;

-- Con el plan cortado, el club no tiene resumen que enseñar; un grupo, siempre.
select ok(private.hay_resumen('c0000000-0000-4000-8000-000000000001', 2025), 'con plan, el club tiene resumen');
create or replace function private.club_de_pago(p_club uuid) returns boolean language sql stable security definer set search_path = '' as 'select false';
select ok(not private.hay_resumen('c0000000-0000-4000-8000-000000000001', 2025), 'sin plan, no');
select matches(pg_get_functiondef('public.mis_avisos(uuid)'::regprocedure), 'private\.aviso_del_anio\(p_club\)', 'la campana lo pregunta');

select is((select count(*)::int from cron.job where jobname = 'jauria-resumen-del-anio' and schedule = '5 10 1 1 *'), 1, 'el toque al móvil sale el 1 de enero');

select * from finish();
rollback;
