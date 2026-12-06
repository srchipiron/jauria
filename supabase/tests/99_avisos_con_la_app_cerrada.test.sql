-- Pruebas de la migración 115: avisos con la app cerrada. Quién guarda su móvil, a quién se apunta en la cola según lo
-- que pasa (y sus preferencias), y que la cola y las claves solo las toca la app (clave de servicio).
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.en_cola() returns setof uuid language sql security definer as $$
  select usuario_id from private.empujes order by usuario_id
$$;
grant execute on function tests.en_cola() to authenticated;

-- Ramón (…01, presidente), Lucía (…02, junta), Elena (…06) y Pepe (…12, simpatizante) con su móvil y el aviso en pantalla.
-- Nuria (…08), con móvil pero sin el aviso en pantalla.
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok($$select public.guardar_suscripcion_avisos('https://fcm.googleapis.com/fcm/send/elena', 'p256-elena', 'auth-elena')$$,
  'una persona guarda la suscripción de su móvil');
select throws_ok($$select public.guardar_suscripcion_avisos('http://inseguro.test/x', 'p', 'a')$$, 'P0001',
  'Ese móvil no ha dado bien sus datos para los avisos.', 'solo direcciones https');
select is((select count(*)::int from public.suscripciones_avisos), 1, 'cada uno ve solo las suyas');
reset role;

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.suscripciones_avisos), 0, 'las de otro no se ven');
-- Si en el móvil de Elena entra Javi, la suscripción pasa a él (y luego vuelve a ella).
select public.guardar_suscripcion_avisos('https://fcm.googleapis.com/fcm/send/elena', 'p256-elena', 'auth-elena');
select is((select usuario_id from public.suscripciones_avisos), '10000000-0000-4000-8000-000000000007'::uuid,
  'el móvil pasa a quien entra en él');
reset role;

select tests.como('10000000-0000-4000-8000-000000000006');
select public.guardar_suscripcion_avisos('https://fcm.googleapis.com/fcm/send/elena', 'p256-elena', 'auth-elena');
reset role;
insert into public.suscripciones_avisos (usuario_id, endpoint, p256dh, auth)
select u, 'https://fcm.googleapis.com/fcm/send/' || u, 'p', 'a'
from unnest(array['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002',
                  '10000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000012']::uuid[]) u;
insert into public.preferencias_avisos (usuario_id, en_pantalla)
select u, true
from unnest(array['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002',
                  '10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000012']::uuid[]) u
on conflict (usuario_id) do update set en_pantalla = true;
update public.preferencias_avisos set en_pantalla = false where usuario_id = '10000000-0000-4000-8000-000000000008';
delete from private.empujes;

-- Un mensaje de Ramón en el chat del club: a Lucía y a Elena (y a Pepe si ve lo privado); a Ramón no, a Nuria no.
select tests.como('10000000-0000-4000-8000-000000000001');
insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'general', 'Hola a todos');
select ok(not ('10000000-0000-4000-8000-000000000001' = any (array(select tests.en_cola()))), 'a quien escribe no se le avisa');
select ok('10000000-0000-4000-8000-000000000006' = any (array(select tests.en_cola())), 'a quien tiene el aviso en pantalla, sí');
select ok(not ('10000000-0000-4000-8000-000000000008' = any (array(select tests.en_cola()))), 'sin el aviso en pantalla, no');
reset role;

-- Diez mensajes seguidos: una fila por persona y club.
select tests.como('10000000-0000-4000-8000-000000000001');
insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'general', 'Otro más');
select is((select count(*)::int from tests.en_cola() u where u = '10000000-0000-4000-8000-000000000006'), 1, 'varios mensajes, un aviso');
reset role;

-- Chat de la junta: solo a quien lleva la gente.
delete from private.empujes;
select tests.como('10000000-0000-4000-8000-000000000001');
insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'junta', 'Solo para la junta');
select ok('10000000-0000-4000-8000-000000000002' = any (array(select tests.en_cola())), 'el chat de la junta avisa a la junta');
select ok(not ('10000000-0000-4000-8000-000000000006' = any (array(select tests.en_cola()))), 'y no a los socios');
reset role;

-- Quien apaga el chat del club no recibe avisos de él.
delete from private.empujes;
update public.preferencias_avisos set chat_general = false where usuario_id = '10000000-0000-4000-8000-000000000006';
select tests.como('10000000-0000-4000-8000-000000000001');
insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'general', 'Otro');
select ok(not ('10000000-0000-4000-8000-000000000006' = any (array(select tests.en_cola()))), 'con el chat apagado no se avisa');
reset role;

-- Solo la app (clave de servicio) saca la cola y lee las claves.
select tests.como('10000000-0000-4000-8000-000000000006');
select throws_ok($$select * from public.sacar_empujes()$$, '42501', null, 'un socio no saca la cola');
select throws_ok($$select public.claves_de_avisos()$$, '42501', null, 'un socio no lee las claves');
reset role;

set local role service_role;
select ok((select count(*) from public.sacar_empujes()) > 0, 'la app saca la cola con las suscripciones');
reset role;
select is((select count(*)::int from private.empujes), 0, 'y la cola queda vacía');

select * from finish();
rollback;
