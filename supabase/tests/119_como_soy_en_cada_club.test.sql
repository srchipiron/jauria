-- Pruebas de la migración 135: la administración de Jauría ve cada club con los permisos de su papel, aunque la base
-- de datos le siga dejando arreglarlo todo. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Elena es socia de «demo»; aquí además administra Jauría.
insert into private.administradores (usuario_id) values ('10000000-0000-4000-8000-000000000006');
select tests.como('10000000-0000-4000-8000-000000000006');

select ok(private.puede('club.administrar', 'c0000000-0000-4000-8000-000000000001'),
  'la base de datos le sigue dejando arreglar el club');
select ok(not ('club.administrar' = any ((select permisos from public.mis_clubes() where slug = 'demo')::text[])),
  'pero en la app ve el club como socia, sin la junta');
select ok('salidas.apuntarse' = any ((select permisos from public.mis_clubes() where slug = 'demo')::text[]),
  'y con lo que tiene una socia');
reset role;
select tests.como('10000000-0000-4000-8000-000000000001');
select ok('club.administrar' = any ((select permisos from public.mis_clubes() where slug = 'demo')::text[]),
  'el presidente sigue viendo lo suyo');

select * from finish();
rollback;
