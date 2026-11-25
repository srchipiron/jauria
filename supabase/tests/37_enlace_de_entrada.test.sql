-- Pruebas de la migración 47: entrada abierta con un enlace. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

create schema tests;
grant usage on schema tests to anon, authenticated;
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
grant execute on function tests.error_de(text) to anon, authenticated;
create table tests.guardado (clave text primary key, valor text);
grant all on tests.guardado to anon, authenticated;

-- Viento Sur (c…01) es un club: la secretaria 02 lleva a la gente; el socio 06, no.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.enlace_entrada_abrir('c0000000-0000-4000-8000-000000000001')$$), 'JAU049',
  'un socio no abre el enlace');

select tests.como('10000000-0000-4000-8000-000000000002');
insert into tests.guardado values ('uno', public.enlace_entrada_abrir('c0000000-0000-4000-8000-000000000001'));
select is(length((select valor from tests.guardado where clave = 'uno')), 64, 'la junta abre el enlace (64 caracteres)');
select is(public.enlace_entrada_abrir('c0000000-0000-4000-8000-000000000001'), (select valor from tests.guardado where clave = 'uno'),
  'abrirlo otra vez no lo cambia');
select is((select rol::text from public.enlaces_entrada where club_id = 'c0000000-0000-4000-8000-000000000001'), 'aspirante',
  'en un club se entra como aspirante');

-- Sin sesión se ve a qué club lleva, pero no la tabla.
reset role;
set local role anon;
select is((select valida from public.enlace_entrada_ver((select valor from tests.guardado where clave = 'uno'))), true,
  'sin sesión se ve que el enlace vale');
select is(tests.error_de($$select * from public.enlaces_entrada$$), '42501', 'sin sesión no se lee la tabla');
select is(tests.error_de(format('select public.enlace_entrada_aceptar(%L)', (select valor from tests.guardado where clave = 'uno'))),
  '42501', 'sin sesión no se entra');

-- Iván (22, de Cabo Mayor) entra en Viento Sur con el enlace.
select tests.como('10000000-0000-4000-8000-000000000022');
select is(public.enlace_entrada_aceptar((select valor from tests.guardado where clave = 'uno')), 'demo', 'con el enlace se entra');
select is((select rol::text from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000001'
           and usuario_id = '10000000-0000-4000-8000-000000000022' and activo), 'aspirante', 'y queda como aspirante');
select is(tests.error_de(format('select public.enlace_entrada_aceptar(%L)', (select valor from tests.guardado where clave = 'uno'))),
  'JAU042', 'no se entra dos veces');

-- Cambiar el enlace: el viejo deja de valer.
select tests.como('10000000-0000-4000-8000-000000000002');
insert into tests.guardado values ('dos', public.enlace_entrada_abrir('c0000000-0000-4000-8000-000000000001', true));
select tests.como('10000000-0000-4000-8000-000000000023');
select is(tests.error_de(format('select public.enlace_entrada_aceptar(%L)', (select valor from tests.guardado where clave = 'uno'))),
  'JAU040', 'el enlace viejo ya no sirve');

-- Cerrarlo: el nuevo tampoco sirve.
select tests.como('10000000-0000-4000-8000-000000000002');
select public.enlace_entrada_cerrar('c0000000-0000-4000-8000-000000000001');
select tests.como('10000000-0000-4000-8000-000000000023');
select is(tests.error_de(format('select public.enlace_entrada_aceptar(%L)', (select valor from tests.guardado where clave = 'dos'))),
  'JAU040', 'con la entrada cerrada no se entra');

-- Quien estuvo y se fue no vuelve por el enlace.
select tests.como('10000000-0000-4000-8000-000000000002');
select public.enlace_entrada_abrir('c0000000-0000-4000-8000-000000000001');
select tests.como('10000000-0000-4000-8000-000000000022');
select public.salir_del_club('c0000000-0000-4000-8000-000000000001');
select is(tests.error_de(format('select public.enlace_entrada_aceptar(%L)', (select valor from tests.guardado where clave = 'dos'))),
  'JAU039', 'quien se fue necesita una invitación personal');

-- En un grupo de amigos se entra como miembro (rol socio).
reset role;
update public.clubes set tipo = 'grupo' where id = 'c0000000-0000-4000-8000-000000000002';
select tests.como('10000000-0000-4000-8000-000000000021');
select public.enlace_entrada_abrir('c0000000-0000-4000-8000-000000000002');
select is((select rol::text from public.enlaces_entrada where club_id = 'c0000000-0000-4000-8000-000000000002'), 'socio',
  'en un grupo se entra como miembro');

select * from finish();
