-- Pruebas de la migración 179: «Sí que la hicimos», recuperar una salida que se canceló sola. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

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
create function tests.puntos(p_usuario uuid) returns int language sql security definer as $$
  select coalesce(sum(puntos), 0)::int from private.puntos_de('c0000000-0000-4000-8000-000000000001', p_usuario, null) $$;

-- Marta (…04), jefa de ruta, crea cuatro. Van también 07 y 08.
select tests.como('10000000-0000-4000-8000-000000000004');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, encuentro_lat, encuentro_lon, ruta_km) values
  ('3f000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Se olvidó del botón', now() + interval '3 days', 'Aquí', 36.8, -2.4, 120),
  ('3f000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'La canceló ella', now() + interval '4 days', 'Aquí', 36.8, -2.4, 120),
  ('3f000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'De hace un mes', now() + interval '5 days', 'Aquí', 36.8, -2.4, 120),
  ('3f000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001', 'La del otro', now() + interval '6 days', 'Aquí', 36.8, -2.4, 120);
update public.salidas set estado = 'cancelada' where id = '3f000000-0000-4000-8000-000000000002';
reset role;
select set_config('request.jwt.claims', '', true);
set local session_replication_role = replica;
update public.salidas set fecha = now() - interval '2 hours', fecha_puesta_en = now() - interval '3 days' where id = '3f000000-0000-4000-8000-000000000001';
update public.salidas set fecha = now() - interval '1 day', cancelada_en = now() - interval '2 days' where id = '3f000000-0000-4000-8000-000000000002';
update public.salidas set fecha = now() - interval '20 days', cancelada_en = now() - interval '19 days', estado = 'cancelada' where id = '3f000000-0000-4000-8000-000000000003';
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('3f000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001'),
  ('3f000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000001');
insert into public.llegadas (salida_id, usuario_id, club_id) select '3f000000-0000-4000-8000-000000000001', u, 'c0000000-0000-4000-8000-000000000001'
from unnest(array['10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000004']::uuid[]) u;
update public.llegadas set donde = 'ruta' where salida_id = '3f000000-0000-4000-8000-000000000001';
set local session_replication_role = origin;
create temp table antes as select tests.puntos('10000000-0000-4000-8000-000000000007') as socio, tests.puntos('10000000-0000-4000-8000-000000000004') as jefa;
-- Los puntos de «antes» son sin esta salida: aún cuenta (nadie la ha cancelado), así que se miran tras cancelarla.
select ok(private.cancelar_salidas_sin_abrir() >= 1, 'como nadie la abrió en el punto, se cancela sola');
update antes set socio = tests.puntos('10000000-0000-4000-8000-000000000007'), jefa = tests.puntos('10000000-0000-4000-8000-000000000004');

select tests.como('10000000-0000-4000-8000-000000000004');
select is((select tipo from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where ref = '3f000000-0000-4000-8000-000000000001'), 'sin_abrir', 'a quien la creó, la campana le pregunta si la hicieron');
reset role;
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select tipo from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where ref = '3f000000-0000-4000-8000-000000000001'), 'cancelada', 'a los demás les dice que se canceló');
select is(tests.error_de($$select public.recuperar_salida('3f000000-0000-4000-8000-000000000001')$$), 'JAU160', 'un socio que solo iba no la recupera');
reset role;
select tests.como('10000000-0000-4000-8000-000000000012');
select is(tests.error_de($$select public.recuperar_salida('3f000000-0000-4000-8000-000000000001')$$), 'JAU160', 'ni un simpatizante');
reset role;
set local role anon;
select is(tests.error_de($$select public.recuperar_salida('3f000000-0000-4000-8000-000000000001')$$), '42501', 'ni quien no ha entrado');
reset role;

select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$select public.recuperar_salida('3f000000-0000-4000-8000-000000000002')$$), 'JAU160', 'la que canceló una persona no se recupera');
select is(tests.error_de($$select public.recuperar_salida('3f000000-0000-4000-8000-000000000003')$$), 'JAU160', 'ni una de hace más de dos semanas');
select is(tests.error_de($$select public.recuperar_salida('3f000000-0000-4000-8000-000000000004')$$), 'JAU160', 'ni una que no está cancelada');
select is(tests.error_de($$update public.salidas set estado = 'programada' where id = '3f000000-0000-4000-8000-000000000001'$$), 'JAU027', 'a mano, sin el botón, sigue sin poderse');
select lives_ok($$select public.recuperar_salida('3f000000-0000-4000-8000-000000000001')$$, 'quien la creó la recupera');
select is((select estado::text from public.salidas where id = '3f000000-0000-4000-8000-000000000001'), 'programada', 'vuelve a estar');
select is(tests.error_de($$select public.recuperar_salida('3f000000-0000-4000-8000-000000000001')$$), 'JAU160', 'dos veces, no');
select is(tests.error_de($$update public.salidas set titulo = 'Otra', recuperada_en = null where id = '3f000000-0000-4000-8000-000000000001'$$), null, 'el título se corrige');
select isnt((select recuperada_en from public.salidas where id = '3f000000-0000-4000-8000-000000000001'), null, 'pero la marca de recuperada no se quita');
select is(public.salida_terminada('3f000000-0000-4000-8000-000000000001'), true, 'y se da por terminada');
select is(tests.error_de($$select public.oficializar_salida('3f000000-0000-4000-8000-000000000001')$$), 'JAU160', 'no se hace oficial');
select is(public.pasar_lista('3f000000-0000-4000-8000-000000000001', array['10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000008']::uuid[]), 3, 'y se pasa lista a mano');
reset role;
select set_config('request.jwt.claims', '', true);

-- Con tres llegadas y puesta con tres días daría puntos: recuperada, no.
select is(private.salida_cuenta('3f000000-0000-4000-8000-000000000001'), false, 'no cuenta');
select is(tests.puntos('10000000-0000-4000-8000-000000000007'), (select socio from antes), 'ni da puntos a quien fue');
select is(tests.puntos('10000000-0000-4000-8000-000000000004'), (select jefa from antes), 'ni a quien la organizó');
select private.cancelar_salidas_sin_abrir();
select is((select estado::text from public.salidas where id = '3f000000-0000-4000-8000-000000000001'), 'programada', 'y la tarea no la vuelve a cancelar');

-- Una libre que propuso un socio (…07), con tres que llegaron: la recupera quien la propuso, y otra, quien organiza.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, fecha_puesta_en, punto_encuentro, creado_por, oficial, con_organizador, abrir_obligatorio, estado, cancelada_en, ruta_km)
select ('3f000000-0000-4000-8000-00000000000' || n)::uuid, 'c0000000-0000-4000-8000-000000000001', 'Libre', now() - interval '3 hours', now() - interval '3 days', 'Aquí',
       '10000000-0000-4000-8000-000000000007', false, false, true, 'cancelada', now() - interval '1 hour', 50 from generate_series(5, 6) n;
insert into public.asistencias (salida_id, usuario_id, club_id) select s::uuid, u::uuid, 'c0000000-0000-4000-8000-000000000001'
from unnest(array['3f000000-0000-4000-8000-000000000005', '3f000000-0000-4000-8000-000000000006']) s, unnest(array['10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000008']) u;
insert into public.llegadas (salida_id, usuario_id, club_id, donde) select salida_id, usuario_id, club_id, 'encuentro' from public.asistencias where salida_id = '3f000000-0000-4000-8000-000000000005';
set local session_replication_role = origin;
select is(private.salida_cuenta('3f000000-0000-4000-8000-000000000005'), true, 'con tres llegadas y un día de antelación, una libre contaría');
select tests.como('10000000-0000-4000-8000-000000000007');
select lives_ok($$select public.recuperar_salida('3f000000-0000-4000-8000-000000000005')$$, 'quien la propuso la recupera');
reset role;
select is(private.salida_cuenta('3f000000-0000-4000-8000-000000000005'), false, 'y tampoco cuenta');
select tests.como('10000000-0000-4000-8000-000000000004');
select lives_ok($$select public.recuperar_salida('3f000000-0000-4000-8000-000000000006')$$, 'quien organiza recupera la de otra persona');
reset role;
select set_config('request.jwt.claims', '', true);
-- En la web pública, solo cuando se ha pasado la lista.
update public.salidas set oficial = true where id = '3f000000-0000-4000-8000-000000000006';
select is((select count(*)::int from public.rutas_hechas('demo') where id = '3f000000-0000-4000-8000-000000000006'), 0, 'sin pasar la lista no sale en la web');

select * from finish();
rollback;
