-- Verificación en dos pasos para todos (migración 156): quien la tiene activada y entró solo con la contraseña (aal1) no
-- ve nada; con el código (aal2), todo como siempre; quien no la tiene, como siempre.
begin;
select plan(8);

create schema if not exists tests;
create function tests.como(p_usuario uuid, p_aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Nuria (socio3) activa el código del móvil.
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('13900000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008', 'prueba', 'totp', 'verified', now(), now(), 'X');

-- Sin sesión: la web pública sigue abierta.
set local role anon;
select lives_ok($$ select public.antes_de_cada_peticion() $$, 'sin sesión no frena nada');
reset role;

-- Con solo la contraseña.
select tests.como('10000000-0000-4000-8000-000000000008', 'aal1');
select throws_ok($$ select public.antes_de_cada_peticion() $$, '42501', 'Falta el código del móvil: escríbelo para seguir.', 'con la contraseña sola, cada petición se frena');
select is((select count(*) from public.salidas where not abierta)::int, 0, 'y las normas de los clubes no le dejan ver las salidas de dentro');
select is(private.clubes_con('privado.ver'), '{}'::uuid[], 'ningún club con permisos');
reset role;

-- Con el código.
select tests.como('10000000-0000-4000-8000-000000000008', 'aal2');
select lives_ok($$ select public.antes_de_cada_peticion() $$, 'con el código pasa');
select ok((select count(*) from public.salidas) > 0, 'y ve las salidas de su club');
reset role;

-- Otra persona sin el código activado, con la contraseña sola: como siempre.
select tests.como('10000000-0000-4000-8000-000000000007', 'aal1');
select lives_ok($$ select public.antes_de_cada_peticion() $$, 'quien no lo tiene activado entra como siempre');
reset role;

-- La app la tiene puesta antes de cada petición.
select ok(
  exists (select 1 from pg_roles where rolname = 'authenticator' and 'pgrst.db_pre_request=public.antes_de_cada_peticion' = any (rolconfig)),
  'puesta antes de cada petición'
);

select * from finish();
rollback;
