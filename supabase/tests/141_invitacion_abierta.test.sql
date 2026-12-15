-- Pruebas de la migración 159: la invitación guarda solo si se ha abierto, la marca la función del enlace (también sin
-- sesión) y nadie más la cambia.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

select has_column('public', 'invitaciones', 'abierta', 'la invitación dice si se ha abierto');
select hasnt_column('public', 'invitaciones', 'abierta_en', 'y no guarda cuándo');

-- Lucía (…02, junta de Viento Sur) invita a alguien: nace sin abrir aunque diga lo contrario.
select tests.como('10000000-0000-4000-8000-000000000002');
insert into public.invitaciones (club_id, nombre, abierta) values ('c0000000-0000-4000-8000-000000000001', 'Prueba abierta', true);
reset role;
select is((select abierta from public.invitaciones where nombre = 'Prueba abierta'), false, 'nace sin abrir');

-- La junta no la marca a mano.
select tests.como('10000000-0000-4000-8000-000000000002');
update public.invitaciones set abierta = true where nombre = 'Prueba abierta';
reset role;
select is((select abierta from public.invitaciones where nombre = 'Prueba abierta'), false, 'la junta no la marca a mano');

-- El enlace, antes de quitar la sesión (sin ella no se lee la tabla).
select set_config('tests.token', (select token from public.invitaciones where nombre = 'Prueba abierta'), true);
-- Con un enlace que no existe no pasa nada.
set local role anon;
select lives_ok($$select public.invitacion_abierta('no-existe')$$, 'un enlace malo no da error');
-- Quien la abre, sin sesión, la marca.
select lives_ok(format('select public.invitacion_abierta(%L)', current_setting('tests.token')),
  'quien abre el enlace la marca');
reset role;
select is((select abierta from public.invitaciones where nombre = 'Prueba abierta'), true, 'ya sale como abierta');

-- Sin sesión no se lee la tabla.
set local role anon;
select throws_ok($$select abierta from public.invitaciones$$, '42501', null, 'sin sesión no se leen las invitaciones');
reset role;

select * from finish();
rollback;
