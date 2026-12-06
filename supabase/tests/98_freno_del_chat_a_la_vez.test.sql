-- Pruebas de la migración 114: el freno del chat coge el candado por persona antes de contar (como los topes de la
-- 107). Aquí se mira que el candado está puesto, va antes del freno y el freno salta igual; la prueba de verdad a la vez
-- (30 mensajes de golpe) es la de Toni, en e2e/topes.spec.ts.
-- Uso: npm run test:db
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

select has_trigger('public', 'chat_mensajes', 'a0_candado', 'chat: candado por persona');
-- Los disparadores BEFORE van por orden alfabético: el candado, antes del freno que cuenta.
select ok('a0_candado' < 'a1_freno' collate "C" and 'a0_candado' < 'a0_reglas' collate "C", 'el candado va antes que el freno');

-- Elena (…06) con 10 mensajes en los últimos segundos: el undécimo no entra; nueve, sí.
set local session_replication_role = replica;
delete from public.chat_mensajes where autor_id = '10000000-0000-4000-8000-000000000006';
insert into public.chat_mensajes (club_id, canal, autor_id, texto)
  select 'c0000000-0000-4000-8000-000000000001', 'general', '10000000-0000-4000-8000-000000000006', 'Mensaje ' || n from generate_series(1, 9) n;
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok($$insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'general', 'El décimo')$$,
  'el décimo mensaje entra');
select throws_ok($$insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'general', 'El undécimo')$$,
  'P0001', 'Vas muy rápido: espera unos segundos antes de seguir escribiendo.', 'el undécimo no entra');
reset role;

select * from finish();
rollback;
