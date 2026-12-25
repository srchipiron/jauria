-- Pruebas de la migración 178: a la hora de la salida se avisa a quien la lleva para que la abra y, al abrirla, a los demás.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
-- Los avisos de quien mira a tantos minutos de la hora de salida.
create function tests.salen(p_minutos int) returns text language sql as $$
  select string_agg(a.tipo, ',') from public.salidas s,
    private.avisos_de_la_hora(s.club_id, s.fecha + make_interval(mins => p_minutos)) a
  where s.id = '3f160000-0000-4000-8000-000000000001' and a.ref = s.id
$$;
grant execute on all functions in schema tests to authenticated;

-- La lleva Elena (…06) y va también Ramón (…01). …07 es del club y no va.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, encuentro_lat, encuentro_lon, creado_por, oficial, fecha_puesta_en, con_organizador, abrir_obligatorio, estado)
values ('3f160000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'La de hoy', date_trunc('minute', now()) + interval '12 minutes',
        'Gasolinera', 36.84, -2.46, '10000000-0000-4000-8000-000000000006', true, now() - interval '2 days', true, true, 'programada');
insert into public.asistencias (salida_id, club_id, usuario_id)
select '3f160000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', u::uuid
from unnest(array['10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001']) u;
insert into public.suscripciones_avisos (usuario_id, endpoint, p256dh, auth)
select u::uuid, 'https://fcm.googleapis.com/fcm/send/prueba-160-' || right(u, 2), repeat('a', 87), repeat('b', 22)
from unnest(array['10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001']) u;
insert into public.preferencias_avisos (usuario_id, en_pantalla)
select u::uuid, true from unnest(array['10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001']) u
on conflict (usuario_id) do update set en_pantalla = true;
delete from private.empujes;
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.salen(-16), null, 'a quien la lleva, 16 minutos antes aún no');
select is(tests.salen(-15), 'abrir', 'un cuarto de hora antes, sí');
select is(tests.salen(59), 'abrir', 'y mientras se pueda abrir');
select is(tests.salen(60), null, 'pasada la hora, ya no');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'abrir'), 1, 'sale en la campana');
reset role;
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.salen(0), null, 'a los demás, nada hasta que se abra');
reset role;

-- El toque al móvil: una sola vuelta de cada cinco minutos antes, y otra a la media hora.
select is((select sum(private.empujar_abrir_la_ruta(s.fecha + make_interval(mins => m)))::int from public.salidas s, generate_series(-60, 25, 5) m
           where s.id = '3f160000-0000-4000-8000-000000000001'), 1, 'antes de la hora, un solo toque');
select results_eq($$select usuario_id from private.empujes$$, $$values ('10000000-0000-4000-8000-000000000006'::uuid)$$, 'solo a quien la lleva');
select is((select sum(private.empujar_abrir_la_ruta(s.fecha + make_interval(mins => m) + interval '20 seconds'))::int from public.salidas s, generate_series(-58, 58, 5) m
           where s.id = '3f160000-0000-4000-8000-000000000001'), 2, 'y otro a la media hora si sigue sin abrir, aunque la tarea no caiga en punto');

-- La abre Elena.
delete from private.empujes;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
insert into public.llegadas (salida_id, club_id, usuario_id, donde)
values ('3f160000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', 'encuentro');
select results_eq($$select usuario_id from private.empujes$$, $$values ('10000000-0000-4000-8000-000000000001'::uuid)$$, 'al abrirla se avisa a quien va y no ha llegado');
select is((select private.empujar_abrir_la_ruta(s.fecha + interval '30 minutes') from public.salidas s where s.id = '3f160000-0000-4000-8000-000000000001'), 0, 'y a quien la lleva ya no se le insiste');
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.salen(0), null, 'su aviso se va');
reset role;
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.salen(0), 'llegar', 'a quien va le sale el de llegar');
reset role;
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.salen(0), null, 'a quien no va, nada');
reset role;

delete from private.empujes;
select set_config('request.jwt.claims', '', true);
insert into public.llegadas (salida_id, club_id, usuario_id, donde)
values ('3f160000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'encuentro');
select is((select count(*)::int from private.empujes), 0, 'cuando llega otro no se avisa a nadie');
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.salen(0), null, 'y al llegar se va el suyo');
reset role;

select is((select count(*)::int from cron.job where jobname = 'jauria-abrir-la-ruta' and active), 1, 'la tarea está puesta');

select * from finish();
rollback;
