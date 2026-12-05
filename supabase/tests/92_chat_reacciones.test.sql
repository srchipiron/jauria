-- Pruebas de la migración 108: reacciones del chat, la cita al borrar el citado y quién entra en el canal de «está escribiendo».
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
create function tests.error_de(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlstate;
end
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Un mensaje del general y otro de la junta de Viento Sur.
select tests.como('10000000-0000-4000-8000-000000000002');
insert into public.chat_mensajes (id, club_id, canal, texto) values
  ('42000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'general', '¿Quién viene el domingo?'),
  ('42000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'junta', 'Cosas de la junta');
reset role;

-- Un socio reacciona (el club lo pone la base de datos) y no repite el mismo emoji.
select tests.como('10000000-0000-4000-8000-000000000007');
insert into public.chat_reacciones (mensaje_id, emoji) values ('42000000-0000-4000-8000-000000000001', '🔥');
select is((select club_id from public.chat_reacciones where mensaje_id = '42000000-0000-4000-8000-000000000001'),
  'c0000000-0000-4000-8000-000000000001'::uuid, 'la reacción se guarda con el club del mensaje');
select is(tests.error_de($$insert into public.chat_reacciones (mensaje_id, emoji) values ('42000000-0000-4000-8000-000000000001', '🔥')$$),
  '23505', 'el mismo emoji dos veces, no');
select is(tests.error_de($$insert into public.chat_reacciones (mensaje_id, emoji) values ('42000000-0000-4000-8000-000000000001', '💩')$$),
  '23514', 'solo los emojis de la lista');
select is(tests.error_de($$insert into public.chat_reacciones (mensaje_id, emoji) values ('42000000-0000-4000-8000-000000000001', '🏍️')$$),
  null, 'otro emoji de la lista, sí');
select is(tests.error_de($$insert into public.chat_reacciones (mensaje_id, usuario_id, emoji) values ('42000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', '👍')$$),
  '42501', 'no se reacciona en nombre de otro');
select is(tests.error_de($$insert into public.chat_reacciones (mensaje_id, emoji) values ('42000000-0000-4000-8000-000000000002', '👍')$$),
  '42501', 'un socio no reacciona a la junta (no ve el mensaje)');
reset role;

-- Otro socio las ve, pero no puede quitar las de otro; las suyas, sí.
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.chat_reacciones where mensaje_id = '42000000-0000-4000-8000-000000000001'), 2, 'quien ve el mensaje ve sus reacciones');
delete from public.chat_reacciones where mensaje_id = '42000000-0000-4000-8000-000000000001';
reset role;
select is((select count(*)::int from public.chat_reacciones where mensaje_id = '42000000-0000-4000-8000-000000000001'), 2, 'no se quitan las de otro');
select tests.como('10000000-0000-4000-8000-000000000007');
delete from public.chat_reacciones where mensaje_id = '42000000-0000-4000-8000-000000000001' and emoji = '🏍️';
reset role;
select is((select count(*)::int from public.chat_reacciones where mensaje_id = '42000000-0000-4000-8000-000000000001'), 1, 'cada uno quita las suyas');

-- El simpatizante y otro club no las ven ni ponen.
select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*)::int from public.chat_reacciones), 0, 'el simpatizante no ve reacciones del chat');
select is(tests.error_de($$insert into public.chat_reacciones (mensaje_id, emoji) values ('42000000-0000-4000-8000-000000000001', '👍')$$),
  '42501', 'el simpatizante no reacciona');
reset role;
select tests.como('10000000-0000-4000-8000-000000000021');
select is((select count(*)::int from public.chat_reacciones where mensaje_id = '42000000-0000-4000-8000-000000000001'), 0, 'otro club no las ve');
reset role;

-- Al borrar el mensaje se van sus reacciones.
delete from public.chat_mensajes where id = '42000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.chat_reacciones where mensaje_id = '42000000-0000-4000-8000-000000000001'), 0, 'las reacciones se van con el mensaje');

-- La cita sigue igual: al borrar el mensaje citado, la respuesta se queda sin cita.
insert into public.chat_mensajes (id, club_id, canal, autor_id, texto) values
  ('42000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'junta', '10000000-0000-4000-8000-000000000002', 'Respuesta');
update public.chat_mensajes set responde_a = '42000000-0000-4000-8000-000000000002' where id = '42000000-0000-4000-8000-000000000003';
delete from public.chat_mensajes where id = '42000000-0000-4000-8000-000000000002';
select is((select responde_a from public.chat_mensajes where id = '42000000-0000-4000-8000-000000000003'), null, 'al borrar el citado, la respuesta se queda sin cita');

-- Canal de «está escribiendo»: lo mismo que leer ese chat.
select tests.como('10000000-0000-4000-8000-000000000006');
select ok(private.puede_en_tema_de_chat('chat:c0000000-0000-4000-8000-000000000001:general')
  and not private.puede_en_tema_de_chat('chat:c0000000-0000-4000-8000-000000000001:junta')
  and not private.puede_en_tema_de_chat('chat:c0000000-0000-4000-8000-000000000002:general')
  and not private.puede_en_tema_de_chat('chat:no-es-un-club:general')
  and not private.puede_en_tema_de_chat('otra-cosa'), 'el socio entra en el general de su club y en nada más');
reset role;
select tests.como('10000000-0000-4000-8000-000000000002');
select ok(private.puede_en_tema_de_chat('chat:c0000000-0000-4000-8000-000000000001:junta')
  and private.puede_en_tema_de_chat('chat:c0000000-0000-4000-8000-000000000001:salida:42000000-0000-4000-8000-000000000009'),
  'la junta entra en su canal y en las dudas de una salida');
reset role;

select * from finish();
rollback;
