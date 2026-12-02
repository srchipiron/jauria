-- Pruebas de la migración 97: cómo te nombramos (masculino o femenino). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

create schema tests;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Elena (socia) elige que la nombren en femenino.
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok($$update public.perfiles set genero = 'f' where id = '10000000-0000-4000-8000-000000000006'$$, 'cada uno elige cómo le nombran');
select throws_ok($$update public.perfiles set genero = 'x' where id = '10000000-0000-4000-8000-000000000006'$$, '23514', null, 'solo masculino o femenino');
reset role;
-- Un compañero lo ve, y no puede cambiar el de otro.
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select genero from public.perfiles where id = '10000000-0000-4000-8000-000000000006'), 'f', 'los compañeros lo ven');
update public.perfiles set genero = 'm' where id = '10000000-0000-4000-8000-000000000006';
reset role;
select is((select genero from public.perfiles where id = '10000000-0000-4000-8000-000000000006'), 'f', 'nadie cambia el de otro');

select * from finish();
rollback;
