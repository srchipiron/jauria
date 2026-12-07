-- Pruebas de la migración 120: la ruta del justificante solo con la forma que pone la app.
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

select tests.como('10000000-0000-4000-8000-000000000001');
select lives_ok($$insert into public.movimientos (club_id, tipo, concepto, importe, justificante_ruta, justificante_tipo)
                  values ('c0000000-0000-4000-8000-000000000001', 'gasto', 'Ticket bueno', 10,
                          'c0000000-0000-4000-8000-000000000001/j.0b0e5c4e-2f7a-4d1e-9c3a-1a2b3c4d5e6f.jpg', 'image/jpeg')$$,
  'la ruta que pone la app vale');
select throws_ok($$insert into public.movimientos (club_id, tipo, concepto, importe, justificante_ruta, justificante_tipo)
                   values ('c0000000-0000-4000-8000-000000000001', 'gasto', 'Ticket raro', 10,
                           'c0000000-0000-4000-8000-000000000001/j.x/../../c0000000-0000-4000-8000-000000000002/d.x.pdf', 'application/pdf')$$,
  'P0001', 'El justificante tiene que estar en la carpeta de este club.', 'una ruta con «..» no vale');
select throws_ok($$update public.movimientos set justificante_ruta = 'c0000000-0000-4000-8000-000000000001/j.otra.cosa'
                   where concepto = 'Ticket bueno'$$,
  'P0001', 'El justificante tiene que estar en la carpeta de este club.', 'ni cambiarla después');
reset role;

select * from finish();
rollback;
