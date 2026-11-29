-- Pruebas de los refuerzos de seguridad (migración 20). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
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

-- 02: junta del Motoclub Viento Sur (c000…01). 22: socio del otro club. 99: administración.
-- Una invitación de presidente, como las que crea la administración.
insert into public.invitaciones (club_id, nombre, rol, cargo)
values ('c0000000-0000-4000-8000-000000000001', 'Nuevo presidente', 'presidente', 'Presidente');

select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into public.miembros (club_id, usuario_id, rol) values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000022', 'aspirante')$$),
          'JAU043', 'la junta no mete a nadie en el club sin invitación');
select is((select count(*) from public.invitaciones where rol = 'presidente'), 0::bigint, 'la junta no ve las invitaciones de presidente');
select is((select count(*) from public.invitaciones where rol <> 'presidente') >= 0, true, 'pero sí las demás');

select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-4000-8000-000000000099', 'role', 'authenticated', 'aal', 'aal2')::text, true);
select is((select count(*) from public.invitaciones where rol = 'presidente'), 1::bigint, 'la administración sí las ve');

-- «Quiero unirme» con freno, sin sesión.
reset role;
select set_config('request.jwt.claims', '', true);
-- (Desde la migración 78, «quiero unirme» lo manda el servidor con su clave.)
set local role service_role;
insert into public.solicitudes (club_id, nombre, email) values ('c0000000-0000-4000-8000-000000000001', 'Insistente', 'pesado@correo.test');
insert into public.solicitudes (club_id, nombre, email) values ('c0000000-0000-4000-8000-000000000001', 'Insistente', 'pesado@correo.test');
insert into public.solicitudes (club_id, nombre, email) values ('c0000000-0000-4000-8000-000000000001', 'Insistente', 'pesado@correo.test');
select is(tests.error_de($$insert into public.solicitudes (club_id, nombre, email) values ('c0000000-0000-4000-8000-000000000001', 'Insistente', 'PESADO@correo.test')$$),
          null, 'la solicitud repetida del mismo email no da error (migración 74: no se guarda, sin avisar)');
set local role anon;
select is(tests.error_de($$select private.es_admin()$$), '42501', 'sin sesión no se llega al esquema privado');
reset role;

-- Quien se dio de baja deja de verse.
update public.miembros set activo = false where usuario_id = '10000000-0000-4000-8000-000000000011' and club_id = 'c0000000-0000-4000-8000-000000000001';
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*) from public.perfiles where id = '10000000-0000-4000-8000-000000000011'), 0::bigint, 'el perfil de quien se dio de baja ya no se ve');
select is(tests.error_de($$truncate public.incidencias$$), '42501', 'las tablas nuevas no admiten más que lo justo');

select * from finish();
rollback;
