-- Pruebas de la migración 56: el plan sigue al tipo al pasar de club a grupo y al revés. Uso: npm run test:db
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

-- Cabo Mayor (c…02) es un club: plan Club. Su presidenta (21) lo pasa a grupo.
select is((select plan from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000002'), 'club', 'un club empieza en el plan Club');
select tests.como('10000000-0000-4000-8000-000000000021');
update public.clubes set tipo = 'grupo' where id = 'c0000000-0000-4000-8000-000000000002';
reset role;
select is((select plan from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000002'), 'gratis', 'al pasar a grupo, plan gratis');

-- Y de vuelta a club.
select tests.como('10000000-0000-4000-8000-000000000021');
update public.clubes set tipo = 'club' where id = 'c0000000-0000-4000-8000-000000000002';
reset role;
select is((select plan from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000002'), 'club', 'al volver a club, plan Club');

-- Con precio pactado por la administración, el plan no se toca.
update public.suscripciones set importe_anual = 120 where club_id = 'c0000000-0000-4000-8000-000000000002';
select tests.como('10000000-0000-4000-8000-000000000021');
update public.clubes set tipo = 'grupo' where id = 'c0000000-0000-4000-8000-000000000002';
reset role;
select is((select plan from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000002'), 'club', 'con precio pactado, el plan se respeta');

select * from finish();
rollback;
