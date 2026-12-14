-- Pruebas de la migración 131: la radio de la ruta con el móvil bloqueado (pase de radio, oír y hablar sin sesión).
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.como_servidor() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'service_role', true);
end
$$;
create table tests.pases (quien text primary key, pase text);
grant all on tests.pases to authenticated, service_role;

-- Salida de demo dentro de una hora: van Elena (…06) y Javi (…07); Nuria (…08) no va.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, apuntados, fecha_puesta_en, con_organizador) values
  ('40000000-0000-4000-8000-000000000131', 'c0000000-0000-4000-8000-000000000001', 'Radio en el bolsillo', now() + interval '1 hour', 'Aquí', 2, now() - interval '2 days', true);
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('40000000-0000-4000-8000-000000000131', '10000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000131', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001');

-- Elena pide el de la radio y el de la ubicación: los dos conviven.
select tests.como('10000000-0000-4000-8000-000000000006');
insert into tests.pases select 'radio', public.pase_de_radio('40000000-0000-4000-8000-000000000131');
insert into tests.pases select 'ubicacion', public.pase_de_ubicacion('40000000-0000-4000-8000-000000000131');
select ok(public.tengo_pase_de_radio('40000000-0000-4000-8000-000000000131'), 'tiene el pase de la radio…');
select ok(public.tengo_pase_de_ubicacion('40000000-0000-4000-8000-000000000131'), '…y el de la ubicación a la vez');
select throws_ok($$select public.radio_con_pase('00', now())$$, '42501', null, 'con sesión no se oye con pase: solo el servidor');
reset role;
select tests.como('10000000-0000-4000-8000-000000000008');
select throws_ok($$select public.pase_de_radio('40000000-0000-4000-8000-000000000131')$$,
  'P0001', 'La radio es para quien va a la salida.', 'quien no va, no tiene pase de radio');
reset role;

-- Javi habla desde la web; Elena lo oye con el pase.
select tests.como('10000000-0000-4000-8000-000000000007');
insert into public.chat_mensajes (club_id, canal, salida_id, texto, audio_ruta, audio_ms) values
  ('c0000000-0000-4000-8000-000000000001', 'salida', '40000000-0000-4000-8000-000000000131', '🎙️ Mensaje de voz',
   'c0000000-0000-4000-8000-000000000001/v.00000000-0000-4000-8000-000000000131.webm', 2000);
reset role;
select tests.como_servidor();
select is(jsonb_array_length(public.radio_con_pase((select pase from tests.pases where quien = 'radio'), now() - interval '5 minutes') -> 'voces'),
  1, 'con el pase se oye la voz de Javi');
select is(public.radio_con_pase((select pase from tests.pases where quien = 'radio'), now()) ->> 'sigue', 'true', 'y sigue');
select is(public.radio_con_pase((select pase from tests.pases where quien = 'ubicacion'), now()) ->> 'sigue', 'false',
  'el pase de la ubicación no vale para la radio');
select is(public.ubicacion_con_pase((select pase from tests.pases where quien = 'radio'), 36.9, -2.9), 'fin',
  'ni el de la radio para la ubicación');
select is(public.datos_de_pase((select pase from tests.pases where quien = 'radio')) ->> 'para', 'radio', 'la app sabe para qué es el pase');
select is(public.club_de_pase((select pase from tests.pases where quien = 'radio')), 'c0000000-0000-4000-8000-000000000001'::uuid, 'y de qué club');

-- Elena habla con el pase: queda a su nombre en el chat de la salida.
select isnt(public.voz_con_pase((select pase from tests.pases where quien = 'radio'),
  'c0000000-0000-4000-8000-000000000001/v.10000000-0000-4000-8000-000000000131.mp4', 3000), null, 'con el pase se habla');
select is((select autor_id from public.chat_mensajes where audio_ruta like '%/v.10000000-0000-4000-8000-000000000131.mp4'),
  '10000000-0000-4000-8000-000000000006'::uuid, 'el mensaje va a nombre de Elena');
select throws_ok($$select public.voz_con_pase((select pase from tests.pases where quien = 'radio'),
  'c0000000-0000-4000-8000-000000000002/v.20000000-0000-4000-8000-000000000131.mp4', 3000)$$,
  'P0001', null, 'el audio tiene que estar en la carpeta de su club');
reset role;

-- Si Elena bloquea a Javi, deja de oírlo.
insert into public.bloqueos (usuario_id, bloqueado_id) values ('10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000007');
select tests.como_servidor();
select is(jsonb_array_length(public.radio_con_pase((select pase from tests.pases where quien = 'radio'), now() - interval '5 minutes') -> 'voces'),
  0, 'a quien tienes bloqueado no lo oyes');
reset role;

-- «Ya estoy en casa»: la radio se apaga sola.
insert into public.vueltas (salida_id, usuario_id, club_id)
values ('40000000-0000-4000-8000-000000000131', '10000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001');
select tests.como_servidor();
select is(public.radio_con_pase((select pase from tests.pases where quien = 'radio'), now()) ->> 'sigue', 'false', 'ya en casa: se apaga');
select is(public.voz_con_pase((select pase from tests.pases where quien = 'radio'),
  'c0000000-0000-4000-8000-000000000001/v.30000000-0000-4000-8000-000000000131.mp4', 3000), null, 'y ya no se habla');
reset role;

select * from finish();
rollback;
