-- Pruebas de la migración 166: «tengo_contrasena» dice si la cuenta propia tiene contraseña, y nada de las demás.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Javi (…07) tiene contraseña en el seed.
select tests.como('10000000-0000-4000-8000-000000000007');
select ok(public.tengo_contrasena(), 'quien tiene contraseña: sí');
reset role;

-- Javi como si se hubiera dado de alta solo con Google: sin contraseña.
update auth.users set encrypted_password = '' where id = '10000000-0000-4000-8000-000000000007';
select tests.como('10000000-0000-4000-8000-000000000007');
select ok(not public.tengo_contrasena(), 'quien entró solo con Google: no');
reset role;
update auth.users set encrypted_password = null where id = '10000000-0000-4000-8000-000000000007';
select tests.como('10000000-0000-4000-8000-000000000007');
select ok(not public.tengo_contrasena(), 'contraseña vacía (null): no');
reset role;

-- Sin sesión no se puede llamar.
set local role anon;
select throws_ok('select public.tengo_contrasena()', '42501', null, 'sin sesión no se puede preguntar');
reset role;

-- Elena (…06) sigue con la suya: solo mira la propia cuenta.
select tests.como('10000000-0000-4000-8000-000000000006');
select ok(public.tengo_contrasena(), 'mira solo la cuenta propia');
reset role;

select * from finish();
rollback;
