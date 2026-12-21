-- Pruebas de la migración 168: el enlace de entrada caduca a los 90 días y la administración vigila lo raro.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.error_de(p_sql text) returns text language plpgsql as $$
declare
  v_pista text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_pista = pg_exception_hint;
  return case when v_pista like 'JAU%' then v_pista else sqlstate end;
end
$$;
grant execute on function tests.error_de(text) to anon, authenticated;
create table tests.guardado (clave text primary key, valor text);
grant all on tests.guardado to anon, authenticated;

-- La secretaria de Viento Sur (…02) abre el enlace.
select tests.como('10000000-0000-4000-8000-000000000002');
insert into tests.guardado values ('token', public.enlace_entrada_abrir('c0000000-0000-4000-8000-000000000001'));
reset role;

set local role anon;
select ok((select valida from public.enlace_entrada_ver((select valor from tests.guardado where clave = 'token'))), 'recién abierto, vale');
reset role;

-- Pasan 91 días sin tocarlo.
update public.enlaces_entrada set cambiado_en = now() - interval '91 days' where club_id = 'c0000000-0000-4000-8000-000000000001';
set local role anon;
select ok(not (select valida from public.enlace_entrada_ver((select valor from tests.guardado where clave = 'token'))), 'a los 91 días, caducado');
reset role;

-- Un usuario con cuenta (…99, de la administración, no es de Viento Sur) no entra con él.
select tests.como('10000000-0000-4000-8000-000000000099');
select is(tests.error_de($$select public.enlace_entrada_aceptar((select valor from tests.guardado where clave = 'token'))$$), 'JAU040',
  'con el enlace caducado no se entra');
reset role;

-- A los 89 días todavía vale.
update public.enlaces_entrada set cambiado_en = now() - interval '89 days' where club_id = 'c0000000-0000-4000-8000-000000000001';
set local role anon;
select ok((select valida from public.enlace_entrada_ver((select valor from tests.guardado where clave = 'token'))), 'a los 89 días, aún vale');
reset role;

-- La junta lo alarga (abrir sin cambiar): el mismo enlace vuelve a valer 90 días.
update public.enlaces_entrada set cambiado_en = now() - interval '120 days' where club_id = 'c0000000-0000-4000-8000-000000000001';
select tests.como('10000000-0000-4000-8000-000000000002');
select is(public.enlace_entrada_abrir('c0000000-0000-4000-8000-000000000001', false), (select valor from tests.guardado where clave = 'token'),
  'alargar no cambia el enlace');
reset role;
set local role anon;
select ok((select valida from public.enlace_entrada_ver((select valor from tests.guardado where clave = 'token'))), 'alargado, vuelve a valer');
reset role;

-- Vigilancia: solo la administración, con el código del móvil.
insert into public.intentos_entrada (email_huella, ip_huella)
select 'huella-de-prueba', 'conexion-de-prueba' from generate_series(1, 6);
set local role anon;
select is(tests.error_de($$select public.admin_vigilancia()$$), '42501', 'sin sesión no se ve');
reset role;
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$select public.admin_vigilancia()$$), 'JAU090', 'un presidente de club no la ve');
reset role;
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
create temp table v as select public.admin_vigilancia() as j;
reset role;
select ok((select (j ->> 'fallos_entrada')::int >= 6 and (j ->> 'peor_cuenta')::int >= 6 from v), 'cuenta los fallos al entrar');
select ok((select (j ->> 'cuentas_frenadas')::int >= 1 from v), 'y la cuenta frenada por probar contraseñas');

select * from finish();
rollback;
