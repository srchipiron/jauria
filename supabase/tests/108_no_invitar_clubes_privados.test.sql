-- Pruebas de la migración 124: no se invita a un club privado a una salida, aunque se sepa su id.
-- Uso: npm run test:db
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

-- Viento Sur (c…01) organiza y Ramón (…01) preside. Cabo Mayor (c…02) se hace privado.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, oficial)
values ('5a000000-0000-4000-8000-0000000000cc', 'c0000000-0000-4000-8000-000000000001', 'Ruta de prueba',
        now() + interval '10 days', 'Gasolinera del puerto', true);
update public.clubes set privado = true where id = 'c0000000-0000-4000-8000-000000000002';

select tests.como('10000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.clubes_para_invitar('5a000000-0000-4000-8000-0000000000cc', 'Cabo')), 0,
  'un club privado no sale en la lista para invitar');
select throws_ok($$select public.invitar_club('5a000000-0000-4000-8000-0000000000cc', 'c0000000-0000-4000-8000-000000000002')$$,
  'P0001', 'Como mucho 10 clubes invitados por salida, y no el propio.', 'ni se le invita sabiendo su id');
reset role;

update public.clubes set privado = false where id = 'c0000000-0000-4000-8000-000000000002';
select tests.como('10000000-0000-4000-8000-000000000001');
select lives_ok($$select public.invitar_club('5a000000-0000-4000-8000-0000000000cc', 'c0000000-0000-4000-8000-000000000002')$$,
  'si deja de ser privado, sí');
reset role;

select * from finish();
rollback;
