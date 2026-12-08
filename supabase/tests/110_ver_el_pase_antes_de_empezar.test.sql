-- Pruebas de la migración 126: la app enseña de quién es el pase antes de empezar a compartir la ubicación.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create table tests.pases (quien text primary key, pase text);
grant all on tests.pases to authenticated, service_role;

-- Una salida de demo dentro de una hora a la que va Elena (…06).
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, apuntados, fecha_puesta_en, con_organizador) values
  ('40000000-0000-4000-8000-000000000126', 'c0000000-0000-4000-8000-000000000001', 'Ver antes de compartir', now() + interval '1 hour', 'Aquí', 1, now() - interval '2 days', true);
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('40000000-0000-4000-8000-000000000126', '10000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001');

select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-4000-8000-000000000006', 'role', 'authenticated')::text, true);
set local role authenticated;
insert into tests.pases select 'elena', public.pase_de_ubicacion('40000000-0000-4000-8000-000000000126');
select throws_ok($$select public.datos_de_pase('00')$$, '42501', null, 'con sesión no se puede preguntar: solo el servidor');
reset role;
set local role anon;
select throws_ok($$select public.datos_de_pase('00')$$, '42501', null, 'sin sesión tampoco');
reset role;

select set_config('request.jwt.claims', '', true);
set local role service_role;
select is(public.datos_de_pase((select pase from tests.pases where quien = 'elena'))->>'salida', 'Ver antes de compartir', 'dice la salida');
select is(public.datos_de_pase((select pase from tests.pases where quien = 'elena'))->>'club', 'Motoclub Viento Sur', 'y el club');
select ok(public.datos_de_pase((select pase from tests.pases where quien = 'elena'))->>'quien' is not null, 'y a nombre de quién');
select is(public.datos_de_pase(repeat('a', 64)), null, 'un pase que no existe no dice nada');
reset role;

select * from finish();
rollback;
