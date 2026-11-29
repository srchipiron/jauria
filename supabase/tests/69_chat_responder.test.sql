-- Pruebas de la migración 84: responder a un mensaje del chat. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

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

select tests.como('10000000-0000-4000-8000-000000000007');
insert into public.chat_mensajes (id, club_id, canal, texto) values
  ('41000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'general', '¿Quién viene el domingo?');
insert into public.chat_mensajes (club_id, canal, texto, responde_a) values
  ('c0000000-0000-4000-8000-000000000001', 'general', 'Yo', '41000000-0000-4000-8000-000000000001');
select is((select responde_a from public.chat_mensajes where texto = 'Yo'), '41000000-0000-4000-8000-000000000001'::uuid, 'responde a un mensaje del mismo chat');
-- Desde otro club (Cabo Mayor) no se cita un mensaje de Viento Sur.
reset role;
select tests.como('10000000-0000-4000-8000-000000000021');
insert into public.chat_mensajes (club_id, canal, texto, responde_a) values
  ('c0000000-0000-4000-8000-000000000002', 'general', 'Cotilla', '41000000-0000-4000-8000-000000000001');
reset role;
select is((select responde_a from public.chat_mensajes where texto = 'Cotilla'), null, 'no se cita un mensaje de otro club');
delete from public.chat_mensajes where id = '41000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.chat_mensajes where texto = 'Yo'), 1, 'si se borra el citado, la respuesta se queda');

select * from finish();
rollback;
