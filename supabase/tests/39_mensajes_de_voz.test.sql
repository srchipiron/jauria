-- Pruebas de la migración 49: mensajes de voz en el chat de una salida. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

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
grant execute on function tests.error_de(text) to anon, authenticated;

-- Elena (06), socia de Viento Sur (c…01), en la salida 1 de su club.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, salida_id, texto, audio_ruta, audio_ms) values
  ('c0000000-0000-4000-8000-000000000001', 'salida', '30000000-0000-4000-8000-000000000001', '🎙️ Mensaje de voz',
   'c0000000-0000-4000-8000-000000000001/v.0a000000-0000-4000-8000-000000000001.webm', 2500)$$),
  null, 'manda un mensaje de voz en el chat de la salida');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, salida_id, texto, audio_ruta, audio_ms) values
  ('c0000000-0000-4000-8000-000000000001', 'salida', '30000000-0000-4000-8000-000000000001', '🎙️ Mensaje de voz',
   'c0000000-0000-4000-8000-000000000002/v.0a000000-0000-4000-8000-000000000002.webm', 2500)$$),
  'JAU057', 'el audio tiene que estar en la carpeta de su club');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, texto, audio_ruta, audio_ms) values
  ('c0000000-0000-4000-8000-000000000001', 'general', '🎙️ Mensaje de voz',
   'c0000000-0000-4000-8000-000000000001/v.0a000000-0000-4000-8000-000000000003.webm', 2500)$$),
  '23514', 'los mensajes de voz solo van en el chat de una salida');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, salida_id, texto, audio_ruta) values
  ('c0000000-0000-4000-8000-000000000001', 'salida', '30000000-0000-4000-8000-000000000001', '🎙️ Mensaje de voz',
   'c0000000-0000-4000-8000-000000000001/v.0a000000-0000-4000-8000-000000000004.webm')$$),
  '23514', 'un audio sin duración no vale');

select * from finish();
