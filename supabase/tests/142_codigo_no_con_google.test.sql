-- El código del móvil no se pide al entrar con Google (migración 160); con la contraseña sola, sí; la administración,
-- siempre.
begin;
select plan(5);

create schema if not exists tests;
create function tests.como(p_usuario uuid, p_aal text, p_metodo text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal,
    'amr', json_build_array(json_build_object('method', p_metodo, 'timestamp', 1)))::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Nuria (socio3) tiene el código del móvil activado.
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('14200000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008', 'prueba', 'totp', 'verified', now(), now(), 'X');

select tests.como('10000000-0000-4000-8000-000000000008', 'aal1', 'password');
select throws_ok($$ select public.antes_de_cada_peticion() $$, '42501', 'Falta el código del móvil: escríbelo para seguir.', 'con la contraseña sola, se frena');
reset role;

select tests.como('10000000-0000-4000-8000-000000000008', 'aal1', 'oauth');
select lives_ok($$ select public.antes_de_cada_peticion() $$, 'entrando con Google, no pide el código');
select ok((select count(*) from public.salidas) > 0, 'y ve las salidas de su club');
reset role;

-- La administración, con Google y sin código, no entra.
select tests.como((select id from auth.users where email = 'admin@jauria.test'), 'aal1', 'oauth');
select is(private.es_admin(), false, 'la administración con Google sigue pidiendo el código');
reset role;

select tests.como((select id from auth.users where email = 'admin@jauria.test'), 'aal2', 'password');
select is(private.es_admin(), true, 'y con el código, entra');
reset role;

select * from finish();
rollback;
