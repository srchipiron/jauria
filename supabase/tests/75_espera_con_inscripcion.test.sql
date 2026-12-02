-- Pruebas de la migración 90: lista de espera también en las salidas con inscripción. Uso: npm run test:db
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
grant execute on all functions in schema tests to anon, authenticated;

-- Una comida de 3 plazas con inscripción: alguien de fuera con dos acompañantes la llena.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, plazas, abierta, creado_por, inscripcion, inscripcion_plazas)
values ('30000000-0000-4000-8000-000000000090', 'c0000000-0000-4000-8000-000000000001', 'Comida con lista de espera',
        now() + interval '5 days', 'El bar', 3, true, '10000000-0000-4000-8000-000000000004', true, 10);
select set_config('request.jwt.claims', '', true);
set local role service_role;
select public.inscribirse('30000000-0000-4000-8000-000000000090', 'Ana de fuera', '600111222', null, null, null, null, null, 2, null);
reset role;

-- Con la inscripción llena, la salida está completa aunque solo haya una persona apuntada.
select is(private.salida_completa('30000000-0000-4000-8000-000000000090'), true, 'con la inscripción llena, la salida está completa');

-- Elena (socia) se pone en la lista de espera (antes no podía: solo miraba los apuntados).
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok(
  $$insert into public.salida_espera (salida_id) values ('30000000-0000-4000-8000-000000000090')$$,
  'con la inscripción llena se puede esperar sitio');
reset role;

-- Ana quita su inscripción: hay hueco, se marca y a Elena le sale el aviso.
delete from public.inscripciones where salida_id = '30000000-0000-4000-8000-000000000090' and nombre = 'Ana de fuera';
select is(private.salida_completa('30000000-0000-4000-8000-000000000090'), false, 'al quitarse una inscripción queda sitio');
select isnt((select hueco_en from public.salida_espera where salida_id = '30000000-0000-4000-8000-000000000090'), null,
  'la lista de espera se entera del hueco');
select tests.como('10000000-0000-4000-8000-000000000006');
select ok(exists (select 1 from public.mis_avisos('c0000000-0000-4000-8000-000000000001') a
                  where a.tipo = 'hueco' and a.ref = '30000000-0000-4000-8000-000000000090'),
  'a quien espera le sale «ha quedado sitio»');

-- Elena se inscribe y sale de la lista de espera.
select lives_ok(
  $$select public.inscribirse('30000000-0000-4000-8000-000000000090', 'Elena Vargas', null, null, null, null, null, null, 0, null)$$,
  'quien esperaba se inscribe');
reset role;
select is((select count(*)::int from public.salida_espera where salida_id = '30000000-0000-4000-8000-000000000090'), 0,
  'al inscribirse sale de la lista de espera');

-- Sin inscripción, como siempre: con sitio no hay lista de espera.
select set_config('request.jwt.claims', '', true);
update public.salidas set inscripcion = false, inscripcion_plazas = null where id = '30000000-0000-4000-8000-000000000090';
select tests.como('10000000-0000-4000-8000-000000000007');
select throws_ok(
  $$insert into public.salida_espera (salida_id) values ('30000000-0000-4000-8000-000000000090')$$,
  'P0001', null, 'con sitio libre no hay lista de espera');
reset role;

select * from finish();
rollback;
