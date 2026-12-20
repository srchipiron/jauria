-- Pruebas de la migración 167: el servidor deja sin contraseña la cuenta recién creada para el alta con Google, y nada más.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Javi (…07), como si el servidor le acabara de crear la cuenta (Supabase le pone una contraseña al azar).
update auth.users set created_at = now(), last_sign_in_at = null where id = '10000000-0000-4000-8000-000000000007';

-- Nadie más que el servidor la puede llamar.
select tests.como('10000000-0000-4000-8000-000000000007');
select throws_ok($$select public.quitar_contrasena_de_alta('10000000-0000-4000-8000-000000000007')$$, '42501', null, 'con sesión no se puede');
reset role;
set local role anon;
select throws_ok($$select public.quitar_contrasena_de_alta('10000000-0000-4000-8000-000000000007')$$, '42501', null, 'sin sesión no se puede');
reset role;

set local role service_role;
select ok(public.quitar_contrasena_de_alta('10000000-0000-4000-8000-000000000007'), 'el servidor la quita a la cuenta recién creada');
reset role;
select tests.como('10000000-0000-4000-8000-000000000007');
select ok(not public.tengo_contrasena(), 'y desde entonces la cuenta no tiene contraseña');
reset role;

-- Una cuenta que ya ha entrado alguna vez, o que no es nueva, no se toca.
update auth.users set created_at = now(), last_sign_in_at = now() where id = '10000000-0000-4000-8000-000000000006';
set local role service_role;
select ok(not public.quitar_contrasena_de_alta('10000000-0000-4000-8000-000000000006'), 'no a quien ya ha entrado');
reset role;
update auth.users set created_at = now() - interval '1 hour', last_sign_in_at = null where id = '10000000-0000-4000-8000-000000000006';
set local role service_role;
select ok(not public.quitar_contrasena_de_alta('10000000-0000-4000-8000-000000000006'), 'no a una cuenta de hace rato');
reset role;
select tests.como('10000000-0000-4000-8000-000000000006');
select ok(public.tengo_contrasena(), 'Elena sigue con la suya');
reset role;

select * from finish();
rollback;
