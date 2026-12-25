-- Pruebas de la migración 180: si una salida cambia o se cancela, a quien va inscrito (de visita desde otro club, o el
-- simpatizante del propio) le sale en la campana de su club y en el móvil; una sola vez, y se va al verla.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.avisos(p_usuario uuid, p_club uuid) returns text language plpgsql as $$
declare v text;
begin
  perform tests.como(p_usuario);
  select string_agg(tipo, ',' order by tipo) into v from public.mis_avisos(p_club) where ref = '3f180000-0000-4000-8000-000000000001';
  reset role;
  return v;
end
$$;

-- El club que organiza (…c1), el de la visita (…c2) y un tercero al que también pertenece quien va de visita (…c3).
set local session_replication_role = replica;
insert into auth.users (id, email) values
  ('3f180000-0000-4000-8000-0000000000a1', 'visita180@demo.test'), ('3f180000-0000-4000-8000-0000000000a2', 'simpa180@demo.test'),
  ('3f180000-0000-4000-8000-0000000000a3', 'apuntado180@demo.test'), ('3f180000-0000-4000-8000-0000000000a4', 'ajeno180@demo.test');
insert into public.perfiles (id, nombre) values
  ('3f180000-0000-4000-8000-0000000000a1', 'Vera Visita'), ('3f180000-0000-4000-8000-0000000000a2', 'Simón Simpatiza'),
  ('3f180000-0000-4000-8000-0000000000a3', 'Ana Apuntada'), ('3f180000-0000-4000-8000-0000000000a4', 'Alba Ajena');
insert into public.clubes (id, slug, nombre, tipo) select ('3f180000-0000-4000-8000-0000000000c' || n)::uuid, 'club-180-' || n, 'Club 180 ' || n, 'club' from generate_series(2, 3) n;
insert into public.miembros (club_id, usuario_id, rol, activo) values
  ('3f180000-0000-4000-8000-0000000000c2', '3f180000-0000-4000-8000-0000000000a1', 'socio', true),
  ('3f180000-0000-4000-8000-0000000000c3', '3f180000-0000-4000-8000-0000000000a1', 'socio', true),
  ('3f180000-0000-4000-8000-0000000000c2', '3f180000-0000-4000-8000-0000000000a4', 'socio', true),
  ('c0000000-0000-4000-8000-000000000001', '3f180000-0000-4000-8000-0000000000a2', 'simpatizante', true),
  ('c0000000-0000-4000-8000-000000000001', '3f180000-0000-4000-8000-0000000000a3', 'socio', true);
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, oficial, abierta, creado_en, fecha_puesta_en, estado)
values ('3f180000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Vuelta con visita', now() + interval '5 days',
        'Gasolinera', '10000000-0000-4000-8000-000000000006', true, true, now() - interval '2 days', now() - interval '2 days', 'programada');
insert into public.inscripciones (id, salida_id, club_id, usuario_id, nombre, creada_en)
select ('3f180000-0000-4000-8000-0000000000b' || n)::uuid, '3f180000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
       ('3f180000-0000-4000-8000-0000000000a' || n)::uuid, 'Persona ' || n, now() - interval '1 day' from generate_series(1, 3) n;
insert into private.visitas (inscripcion_id, salida_id, club_id)
values ('3f180000-0000-4000-8000-0000000000b1', '3f180000-0000-4000-8000-000000000001', '3f180000-0000-4000-8000-0000000000c2');
-- Ana va inscrita y apuntada.
insert into public.asistencias (salida_id, usuario_id, club_id)
values ('3f180000-0000-4000-8000-000000000001', '3f180000-0000-4000-8000-0000000000a3', 'c0000000-0000-4000-8000-000000000001');
-- Los tres con el móvil apuntado y el aviso en pantalla encendido.
insert into public.suscripciones_avisos (usuario_id, endpoint, p256dh, auth)
select ('3f180000-0000-4000-8000-0000000000a' || n)::uuid, 'https://avisos.example/180-' || n, 'k', 'a' from generate_series(1, 4) n;
insert into public.preferencias_avisos (usuario_id, en_pantalla)
select ('3f180000-0000-4000-8000-0000000000a' || n)::uuid, true from generate_series(1, 4) n;
delete from private.empujes;
set local session_replication_role = origin;

select is(tests.avisos('3f180000-0000-4000-8000-0000000000a1', '3f180000-0000-4000-8000-0000000000c2'), null, 'sin cambios, la visita no tiene aviso');

-- Quien organiza le cambia la hora.
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set fecha = fecha + interval '30 minutes' where id = '3f180000-0000-4000-8000-000000000001';
reset role;
select is(tests.avisos('3f180000-0000-4000-8000-0000000000a1', '3f180000-0000-4000-8000-0000000000c2'), 'visita_cambiada', 'a la visita le sale en su club');
select is(tests.avisos('3f180000-0000-4000-8000-0000000000a1', '3f180000-0000-4000-8000-0000000000c3'), null, 'y no en otro club suyo desde el que no va');
select is(tests.avisos('3f180000-0000-4000-8000-0000000000a4', '3f180000-0000-4000-8000-0000000000c2'), null, 'a quien es de ese club y no va, no');
select is(tests.avisos('3f180000-0000-4000-8000-0000000000a2', 'c0000000-0000-4000-8000-000000000001'), 'cambiada', 'al simpatizante inscrito le sale en el suyo');
select is(tests.avisos('3f180000-0000-4000-8000-0000000000a3', 'c0000000-0000-4000-8000-000000000001'), 'cambiada', 'a quien va inscrito y apuntado, una sola vez');
select results_eq($$select usuario_id, club_id from private.empujes where usuario_id::text like '3f180000%' order by 1$$,
  $$values ('3f180000-0000-4000-8000-0000000000a1'::uuid, '3f180000-0000-4000-8000-0000000000c2'::uuid),
           ('3f180000-0000-4000-8000-0000000000a2', 'c0000000-0000-4000-8000-000000000001'),
           ('3f180000-0000-4000-8000-0000000000a3', 'c0000000-0000-4000-8000-000000000001')$$, 'el móvil suena a los tres, a cada uno por su club');

-- Verla la da por vista; quien no va no puede marcarla.
select tests.como('3f180000-0000-4000-8000-0000000000a1');
select public.marcar_visto('salida', '3f180000-0000-4000-8000-000000000001');
select tests.como('3f180000-0000-4000-8000-0000000000a4');
select public.marcar_visto('salida', '3f180000-0000-4000-8000-000000000001');
reset role;
select is(tests.avisos('3f180000-0000-4000-8000-0000000000a1', '3f180000-0000-4000-8000-0000000000c2'), null, 'al verla se va');
select is((select count(*)::int from public.chat_vistos where usuario_id = '3f180000-0000-4000-8000-0000000000a4'), 0, 'quien no va no marca nada');

-- Se cancela. (`now()` es el mismo en toda la prueba: se adelanta lo visto para que cuente como nuevo.)
update public.chat_vistos set visto_en = now() - interval '1 minute' where ref = '3f180000-0000-4000-8000-000000000001';
delete from private.empujes;
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set titulo = 'Vuelta con visita (y café)' where id = '3f180000-0000-4000-8000-000000000001';
reset role;
select is((select count(*)::int from private.empujes), 0, 'cambiar el título no hace sonar el móvil');
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set estado = 'cancelada' where id = '3f180000-0000-4000-8000-000000000001';
reset role;
select is(tests.avisos('3f180000-0000-4000-8000-0000000000a1', '3f180000-0000-4000-8000-0000000000c2'), 'visita_cancelada', 'cancelada: a la visita le sale');
select is(tests.avisos('3f180000-0000-4000-8000-0000000000a2', 'c0000000-0000-4000-8000-000000000001'), 'cancelada', 'y al simpatizante');
select is((select count(*)::int from private.empujes where usuario_id = '3f180000-0000-4000-8000-0000000000a1'), 1, 'y suena');

-- Quien se apunta después del cambio no recibe un aviso de lo que ya vio.
update public.inscripciones set creada_en = now() + interval '1 second' where id = '3f180000-0000-4000-8000-0000000000b1';
select is(tests.avisos('3f180000-0000-4000-8000-0000000000a1', '3f180000-0000-4000-8000-0000000000c2'), null, 'si se apuntó después, no');
update public.inscripciones set creada_en = now() - interval '1 day' where id = '3f180000-0000-4000-8000-0000000000b1';

-- Si su club la aceptó y a la persona la pasan a simpatizante, la suya la sigue viendo donde lleva el aviso; las demás, no.
set local session_replication_role = replica;
insert into private.salida_clubes (salida_id, club_id, anfitrion_id, estado)
values ('3f180000-0000-4000-8000-000000000001', '3f180000-0000-4000-8000-0000000000c2', 'c0000000-0000-4000-8000-000000000001', 'acepta');
update public.miembros set rol = 'simpatizante' where club_id = '3f180000-0000-4000-8000-0000000000c2';
set local session_replication_role = origin;
select tests.como('3f180000-0000-4000-8000-0000000000a1');
select is(jsonb_array_length(public.salidas_conjuntas('3f180000-0000-4000-8000-0000000000c2')), 1, 'la suya la sigue viendo');
select tests.como('3f180000-0000-4000-8000-0000000000a4');
select is(jsonb_array_length(public.salidas_conjuntas('3f180000-0000-4000-8000-0000000000c2')), 0, 'quien no va, no');
reset role;

-- Si su club está desactivado, el móvil no suena (no habría nada que enseñar).
set local session_replication_role = replica;
update public.clubes set activo = false where id = '3f180000-0000-4000-8000-0000000000c2';
update public.salidas set estado = 'programada' where id = '3f180000-0000-4000-8000-000000000001';
set local session_replication_role = origin;
delete from private.empujes;
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set estado = 'cancelada' where id = '3f180000-0000-4000-8000-000000000001';
reset role;
select is((select count(*)::int from private.empujes where usuario_id = '3f180000-0000-4000-8000-0000000000a1'), 0, 'club desactivado: no suena');
set local session_replication_role = replica;
update public.clubes set activo = true where id = '3f180000-0000-4000-8000-0000000000c2';
set local session_replication_role = origin;

-- Quien ya no está en ese club no recibe nada por él.
set local session_replication_role = replica;
update public.miembros set activo = false where club_id = '3f180000-0000-4000-8000-0000000000c2' and usuario_id = '3f180000-0000-4000-8000-0000000000a1';
set local session_replication_role = origin;
delete from private.empujes;
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set estado = 'programada' where id = '3f180000-0000-4000-8000-000000000001';
reset role;
select is(tests.avisos('3f180000-0000-4000-8000-0000000000a1', '3f180000-0000-4000-8000-0000000000c2'), null, 'dado de baja: sin aviso');
select is((select count(*)::int from private.empujes where usuario_id = '3f180000-0000-4000-8000-0000000000a1'), 0, 'ni en el móvil');
select is(has_function_privilege('anon', 'private.avisos_de_inscrito(uuid)', 'execute'), false, 'sin sesión no se usa');

select * from finish();
rollback;
