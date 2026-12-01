-- Pruebas de la migración 87: un club sin cuotas. Uso: npm run test:db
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
grant execute on all functions in schema tests to anon, authenticated;

-- El presidente de Viento Sur las apaga.
select tests.como('10000000-0000-4000-8000-000000000001');
update public.clubes set sin_cuotas = true where id = 'c0000000-0000-4000-8000-000000000001';
select is((select sin_cuotas from public.clubes where id = 'c0000000-0000-4000-8000-000000000001'), true, 'quien administra el club apaga las cuotas');

-- Un socio no puede encenderlas (la regla de siempre: solo quien administra cambia el club).
select tests.como('10000000-0000-4000-8000-000000000006');
update public.clubes set sin_cuotas = false where id = 'c0000000-0000-4000-8000-000000000001';
reset role;
select is((select sin_cuotas from public.clubes where id = 'c0000000-0000-4000-8000-000000000001'), true, 'un socio no las cambia');

-- Quien no ha entrado lo puede leer (para pintar la web y el carné).
set local role anon;
select is((select sin_cuotas from public.clubes where id = 'c0000000-0000-4000-8000-000000000001'), true, 'se lee sin sesión');
reset role;

select * from finish();
rollback;
