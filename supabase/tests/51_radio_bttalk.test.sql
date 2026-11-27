-- Pruebas de la migración 61: la radio del grupo con BT Talk (nombre del grupo en vez de enlace). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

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

-- Viento Sur (c…01): la secretaria 02 lleva a la gente; el socio 06 no.
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into public.radio_del_club (club_id, app) values ('c0000000-0000-4000-8000-000000000001', 'bttalk')$$),
  '23514', 'con BT Talk hace falta el nombre del grupo');
select is(tests.error_de($$insert into public.radio_del_club (club_id, app, grupo, enlace) values ('c0000000-0000-4000-8000-000000000001', 'bttalk', 'Viento Sur', 'https://call.whatsapp.com/voice/abc')$$),
  '23514', 'con BT Talk no se guarda enlace');
select is(tests.error_de($$insert into public.radio_del_club (club_id) values ('c0000000-0000-4000-8000-000000000001')$$),
  '23514', 'con enlace hace falta el enlace');
select is(tests.error_de($$insert into public.radio_del_club (club_id, app, grupo) values ('c0000000-0000-4000-8000-000000000001', 'walkie', 'X')$$),
  '23514', 'solo enlace o BT Talk');
select lives_ok($$insert into public.radio_del_club (club_id, app, grupo, nota) values ('c0000000-0000-4000-8000-000000000001', 'bttalk', 'Viento Sur', 'Pide a Lucía que te añada')$$,
  'la junta pone el grupo de BT Talk');
select lives_ok($$update public.radio_del_club set app = 'enlace', grupo = null, nota = null, enlace = 'https://call.whatsapp.com/voice/abc123' where club_id = 'c0000000-0000-4000-8000-000000000001'$$,
  'y puede volver a la llamada de WhatsApp');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$update public.radio_del_club set app = 'bttalk', enlace = null, grupo = 'Mío' where club_id = 'c0000000-0000-4000-8000-000000000001'$$) is null
  and (select app from public.radio_del_club where club_id = 'c0000000-0000-4000-8000-000000000001') = 'enlace',
  true, 'un socio no la cambia');

select * from finish();
rollback;
