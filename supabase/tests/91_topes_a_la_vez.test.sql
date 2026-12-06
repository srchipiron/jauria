-- Pruebas de la migración 107: los topes de motos, avisos y denuncias cogen un candado por persona antes de contar, para
-- que muchas peticiones a la vez no se los salten. Aquí se mira que el candado está puesto y va antes de las reglas, y que
-- los topes siguen saltando igual; la prueba de verdad a la vez (15 y 30 peticiones) se hizo a mano el 5/12/2026.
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

select has_trigger('public', 'motos', 'a0_candado', 'motos: candado por persona');
select has_trigger('public', 'incidencias', 'a0_candado', 'avisos: candado por persona');
select has_trigger('public', 'denuncias', 'a0_candado', 'denuncias: candado por persona');
-- Los disparadores BEFORE van por orden alfabético: el candado tiene que ir antes que las reglas que cuentan.
select ok('a0_candado' < 'a_reglas' collate "C", 'el candado va antes que las reglas');
select is((select count(*)::int from pg_trigger t join pg_proc p on p.oid = t.tgfoid
           where t.tgname = 'a0_candado' and p.proname = 'candado_por_persona'
             and t.tgrelid in ('public.motos'::regclass, 'public.incidencias'::regclass, 'public.denuncias'::regclass)), 3, 'los tres usan la misma función');

-- El tope de motos sigue igual: Elena (…06) con 6 motos no puede añadir la séptima.
set local session_replication_role = replica;
delete from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006';
insert into public.motos (usuario_id, nombre) select '10000000-0000-4000-8000-000000000006', 'Moto ' || n from generate_series(1, 6) n;
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000006');
select throws_ok($$insert into public.motos (usuario_id, nombre) values ('10000000-0000-4000-8000-000000000006', 'La séptima')$$,
  'P0001', 'Como mucho 6 motos por persona. Quita alguna para añadir otra.', 'la séptima moto no entra');
select lives_ok($$insert into public.incidencias (texto) values ('Un aviso de prueba')$$, 'un aviso normal entra');
reset role;

-- Con 10 avisos abiertos, el undécimo no entra.
set local session_replication_role = replica;
insert into public.incidencias (usuario_id, texto) select '10000000-0000-4000-8000-000000000006', 'Aviso ' || n from generate_series(1, 9) n;
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000006');
select throws_ok($$insert into public.incidencias (texto) values ('El undécimo')$$, 'P0001',
  'Tienes muchos avisos sin contestar. Espera a que respondamos los que ya mandaste.', 'el undécimo aviso no entra');

select * from finish();
rollback;
