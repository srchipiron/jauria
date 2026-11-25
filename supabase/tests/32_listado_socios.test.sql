-- Pruebas de la migración 42: listado de socios para la junta. Uso: npm run test:db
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

-- Viento Sur (c…01): junta 02 gestiona socios; el socio 06 no enseña su teléfono.
select tests.como('10000000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.listado_socios('c0000000-0000-4000-8000-000000000001')),
          (select count(*)::int from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000001' and activo),
          'la junta ve a todos los socios activos');
select is((select telefono from public.listado_socios('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000006'),
          '600 000 006', 'con el teléfono, aunque no lo enseñe a sus compañeros');
select is((select count(*)::int from public.listado_socios('c0000000-0000-4000-8000-000000000002')),
          0, 'de otro club no ve nada');

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.listado_socios('c0000000-0000-4000-8000-000000000001')),
          0, 'un socio no saca el listado');

select * from finish();
