-- Pruebas de la migración 52: la radio del grupo en otra app (enlace de llamada de WhatsApp, Zello…). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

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
grant execute on function tests.error_de(text) to anon, authenticated;

-- Viento Sur (c…01): la secretaria 02 lleva a la gente; el socio 06 no; el simpatizante 12 no ve lo privado.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.radio_del_club (club_id, enlace) values ('c0000000-0000-4000-8000-000000000001', 'https://call.whatsapp.com/voice/abc123')$$),
  '42501', 'un socio no pone la radio');

select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into public.radio_del_club (club_id, enlace) values ('c0000000-0000-4000-8000-000000000001', 'https://ejemplo.com/llamada')$$),
  '23514', 'solo valen enlaces de WhatsApp, Zello, Telegram, Discord o Meet');
select is(tests.error_de($$insert into public.radio_del_club (club_id, enlace) values ('c0000000-0000-4000-8000-000000000001', 'http://call.whatsapp.com/voice/abc123')$$),
  '23514', 'sin https no vale');
select lives_ok($$insert into public.radio_del_club (club_id, enlace) values ('c0000000-0000-4000-8000-000000000001', 'https://call.whatsapp.com/voice/abc123')$$,
  'la junta pone la llamada de WhatsApp');
select is((select cambiado_por from public.radio_del_club where club_id = 'c0000000-0000-4000-8000-000000000001'),
  '10000000-0000-4000-8000-000000000002'::uuid, 'queda quién la puso');

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select enlace from public.radio_del_club where club_id = 'c0000000-0000-4000-8000-000000000001'),
  'https://call.whatsapp.com/voice/abc123', 'un socio del club la ve');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*)::int from public.radio_del_club), 0, 'el simpatizante no la ve');

select tests.como('10000000-0000-4000-8000-000000000021');
select is((select count(*)::int from public.radio_del_club), 0, 'otro club no la ve');

reset role;
set local role anon;
select is(tests.error_de($$select enlace from public.radio_del_club$$), '42501', 'sin sesión no se lee');

select * from finish();
rollback;
