-- Pruebas de la migración 102: club privado.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- De partida, el club de ejemplo se ve sin sesión, con sus noticias públicas y sus salidas abiertas.
set local role anon;
select is((select count(*)::int from public.clubes where slug = 'demo'), 1, 'un club público se ve sin sesión');
reset role;

update public.clubes set privado = true, en_liga = true where slug = 'demo';
select is((select en_liga from public.clubes where slug = 'demo'), false, 'un club privado sale de la Liga');

set local role anon;
select is((select count(*)::int from public.clubes where slug = 'demo'), 0, 'sin sesión no se ve el club privado');
select is((select count(*)::int from public.noticias n join public.clubes c on c.id = n.club_id where c.slug = 'demo'), 0, 'ni sus noticias públicas');
select is((select count(*)::int from public.salidas where club_id = 'c0000000-0000-4000-8000-000000000001'), 0, 'ni sus salidas abiertas');
select is((select nombre from public.club_privado('demo')), 'Motoclub Viento Sur', 'pero se puede decir que es privado');
select is_empty($$select * from public.cuando_salimos('demo')$$, '«cuándo salimos» no dice nada');
reset role;

-- Quien es del club lo ve todo como siempre.
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.clubes where slug = 'demo'), 1, 'un socio ve su club privado');
select ok((select count(*) from public.noticias n where n.club_id = (select id from public.clubes where slug = 'demo')) > 0, 'y sus noticias');
reset role;

-- Alguien de otro club, no.
select tests.como((select id from auth.users where email = 'presidente@norte.test'));
select is((select count(*)::int from public.clubes where slug = 'demo'), 0, 'alguien de otro club no lo ve');
select is((select count(*)::int from public.noticias where club_id = 'c0000000-0000-4000-8000-000000000001'), 0, 'ni sus noticias');
reset role;

-- Lo que entra sin cuenta por el servidor (solicitudes), no.
select throws_ok(
  $$insert into public.solicitudes (club_id, nombre, email) values ((select id from public.clubes where slug = 'demo'), 'Alguien', 'alguien@ejemplo.test')$$,
  'En este club solo se entra con una invitación.', 'ni «Quiero unirme» por detrás');

select * from finish();
rollback;
