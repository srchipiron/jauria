-- Pruebas de la migración 48: un club que pasa a ser grupo convierte sus rutas libres en oficiales. Uso: npm run test:db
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

-- Iván (22), socio de Cabo Mayor (c…02, un club), propone una ruta libre: nace no oficial.
select tests.como('10000000-0000-4000-8000-000000000022');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro)
values ('50000000-0000-4000-8000-000000000048', 'c0000000-0000-4000-8000-000000000002', 'Ruta de Iván', now() + interval '4 days', 'Puerto');
select is((select oficial from public.salidas where id = '50000000-0000-4000-8000-000000000048'), false,
  'en un club, la ruta de un socio es libre');

-- La presidenta (21) pasa el club a grupo de amigos: la ruta pasa a oficial.
select tests.como('10000000-0000-4000-8000-000000000021');
update public.clubes set tipo = 'grupo' where id = 'c0000000-0000-4000-8000-000000000002';
select is((select tipo from public.clubes where id = 'c0000000-0000-4000-8000-000000000002'), 'grupo', 'quien administra lo pasa a grupo');
select is((select oficial from public.salidas where id = '50000000-0000-4000-8000-000000000048'), true,
  'al ser grupo, sus rutas libres pasan a oficiales');

select * from finish();
