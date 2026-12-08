-- Pruebas de la migración 127: el estado de la inscripción de una salida abierta no se ve desde fuera si el club es
-- privado; desde dentro, sí.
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

-- Una salida abierta con inscripción de Viento Sur (c…01).
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, oficial, abierta, inscripcion, plazas)
values ('5a000000-0000-4000-8000-0000000000dd', 'c0000000-0000-4000-8000-000000000001', 'Ruta abierta',
        now() + interval '10 days', 'Gasolinera del puerto', true, true, true, 20);

set local role anon;
select is((select count(*)::int from public.inscripcion_estado('5a000000-0000-4000-8000-0000000000dd')), 1,
  'sin sesión se ve el estado de una salida abierta de un club público');
reset role;

update public.clubes set privado = true where id = 'c0000000-0000-4000-8000-000000000001';

set local role anon;
select is((select count(*)::int from public.inscripcion_estado('5a000000-0000-4000-8000-0000000000dd')), 0,
  'sin sesión no se ve si el club es privado');
reset role;

-- Iván, del otro club (Cabo Mayor).
select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*)::int from public.inscripcion_estado('5a000000-0000-4000-8000-0000000000dd')), 0,
  'desde otro club tampoco');
reset role;

-- Elena, socia de Viento Sur.
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.inscripcion_estado('5a000000-0000-4000-8000-0000000000dd')), 1,
  'desde dentro del club, sí');
reset role;

select * from finish();
rollback;
