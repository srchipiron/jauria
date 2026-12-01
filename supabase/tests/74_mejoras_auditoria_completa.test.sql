-- Pruebas de la migración 89: la junta la nombra la presidencia, un solo cupo en las inscripciones y la Liga solo con
-- salidas de quien organiza. Uso: npm run test:db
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
grant execute on all functions in schema tests to anon, authenticated;

-- Lucía (junta) no sube a Elena (socia) a la junta, ni invita a nadie como junta.
select tests.como('10000000-0000-4000-8000-000000000002');
select throws_ok(
  $$update public.miembros set rol = 'junta' where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000006'$$,
  'P0001', 'A la junta solo la nombra quien administra el club.', 'la junta no nombra a otro de la junta');
select throws_ok(
  $$insert into public.invitaciones (club_id, nombre, rol) values ('c0000000-0000-4000-8000-000000000001', 'Nuevo', 'junta')$$,
  'P0001', 'A la junta solo la nombra quien administra el club.', 'ni invita como junta');
select lives_ok(
  $$insert into public.invitaciones (club_id, nombre, rol) values ('c0000000-0000-4000-8000-000000000001', 'Nueva socia', 'socio')$$,
  'pero sí invita como socio');
reset role;

-- Ramón (presidente) sí.
select tests.como('10000000-0000-4000-8000-000000000001');
select lives_ok(
  $$update public.miembros set rol = 'junta' where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000006'$$,
  'la presidencia nombra a alguien de la junta');
reset role;

-- Una salida de 3 plazas con inscripción de 10: el cupo es el menor.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, plazas, abierta, creado_por, inscripcion, inscripcion_plazas)
values ('30000000-0000-4000-8000-000000000089', 'c0000000-0000-4000-8000-000000000001', 'Comida con inscripción',
        now() + interval '5 days', 'El bar', 3, true, '10000000-0000-4000-8000-000000000004', true, 10);
-- Quien la crea (Marta) queda apuntada: ya ocupa una plaza.

select is((select plazas from public.inscripcion_estado('30000000-0000-4000-8000-000000000089')), 3, 'el cupo es el de la salida');
select set_config('request.jwt.claims', '', true);
set local role service_role;
select lives_ok(
  $$select public.inscribirse('30000000-0000-4000-8000-000000000089', 'Ana de fuera', '600111222', null, null, null, null, null, 1, null)$$,
  'alguien de fuera con un acompañante cabe (1 apuntada + 2)');
select throws_ok(
  $$select public.inscribirse('30000000-0000-4000-8000-000000000089', 'Otro de fuera', '600333444', null, null, null, null, null, 0, null)$$,
  'P0001', 'No quedan plazas en la inscripción.', 'con la salida llena no se inscribe nadie más');
reset role;
select is((select ocupadas from public.inscripcion_estado('30000000-0000-4000-8000-000000000089')), 3, 'cuenta apuntados, gente de fuera y acompañantes');

-- La Liga no cuenta una salida oficial que no creó quien organiza.
update public.salidas set con_organizador = false where club_id = 'c0000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.liga_clubes() where slug = 'demo'), 0, 'la Liga solo cuenta salidas de quien organiza');

select * from finish();
rollback;
