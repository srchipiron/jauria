-- Pruebas de la migración 128: en el chat se sabe quién es del equipo de Jauría.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Elena (…06) es de Viento Sur (c…01); la administración es …99; Ramón (…01) preside Viento Sur.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(public.de_jauria('c0000000-0000-4000-8000-000000000001',
            array['10000000-0000-4000-8000-000000000099', '10000000-0000-4000-8000-000000000001']::uuid[]),
          array['10000000-0000-4000-8000-000000000099']::uuid[], 'en mi club se sabe quién es del equipo de Jauría');
select is(public.de_jauria('c0000000-0000-4000-8000-000000000001', array['10000000-0000-4000-8000-000000000001']::uuid[]),
          '{}'::uuid[], 'los demás, no');
select is(public.de_jauria('c0000000-0000-4000-8000-000000000002', array['10000000-0000-4000-8000-000000000099']::uuid[]),
          '{}'::uuid[], 'en un club que no es el mío no contesta');
reset role;
set local role anon;
select throws_ok($$select public.de_jauria('c0000000-0000-4000-8000-000000000001', '{}')$$, '42501', null, 'sin cuenta, nada');
reset role;

select * from finish();
rollback;
