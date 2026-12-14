-- Pruebas de la migración 154: «Quiero ser socio» coge un candado por persona antes de mirar si ya hay una pendiente
-- (la prueba a la vez de verdad está en e2e/ataques/solicitudes.spec.ts), y la solicitud lleva el email de la cuenta.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

select has_trigger('public', 'solicitudes', 'a00_candado', 'solicitudes: candado por persona');
-- Los disparadores BEFORE van por orden alfabético: el candado, antes que la regla de una sola pendiente.
select ok('a00_candado' < 'a0_usuario' collate "C", 'el candado va antes que la regla');
select is((select p.proname::text from pg_trigger t join pg_proc p on p.oid = t.tgfoid
           where t.tgname = 'a00_candado' and t.tgrelid = 'public.solicitudes'::regclass),
          'candado_por_persona', 'usa el mismo candado que motos, avisos y denuncias');

-- Pepe (…12) es simpatizante de Viento Sur: pide ser socio con un email que no es el suyo.
delete from public.solicitudes where usuario_id = '10000000-0000-4000-8000-000000000012';
select tests.como('10000000-0000-4000-8000-000000000012');
select lives_ok($$insert into public.solicitudes (club_id, usuario_id, nombre, email)
  values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000012', 'Pepe', 'otro@ejemplo.test')$$,
  'el simpatizante pide ser socio');
-- La segunda no da error, pero no se guarda.
select lives_ok($$insert into public.solicitudes (club_id, usuario_id, nombre, email)
  values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000012', 'Pepe', 'simpatizante@demo.test')$$,
  'la segunda vez no da error');
reset role;

select results_eq(
  $$select count(*)::int, min(email) from public.solicitudes
    where usuario_id = '10000000-0000-4000-8000-000000000012' and estado = 'pendiente'$$,
  $$values (1, (select email::text from auth.users where id = '10000000-0000-4000-8000-000000000012'))$$,
  'una sola pendiente, con el email de su cuenta');

select * from finish();
rollback;
