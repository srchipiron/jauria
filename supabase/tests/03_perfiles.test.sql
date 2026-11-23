-- Pruebas de la ficha del socio: quién ve el teléfono y el contacto de emergencia, y cambios de rol y bajas.
-- Se apoyan en los datos de ejemplo (supabase/seed.sql). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

-- ---------------------------------------------------------------------------------------------
-- Ayudas (las mismas que en 01_rls.test.sql)
-- ---------------------------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

create function tests.sin_sesion() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'anon', true);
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

create function tests.filas(p_sql text) returns int language plpgsql as $$
declare
  v_filas int;
begin
  execute p_sql;
  get diagnostics v_filas = row_count;
  return v_filas;
end
$$;

-- Usuarios del Motoclub Viento Sur: 01 presidente · 02 junta · 04 jefe de ruta · 06 y 07 socios · 12 simpatizante. 22: socio del otro club.
-- En el seed: 02 enseña su teléfono; 06 no lo enseña y tiene contacto de emergencia; 07 no ha rellenado nada.

-- ---------------------------------------------------------------------------------------------
-- Un socio mira la ficha de sus compañeros
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000007');

select is((select nombre from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          'Elena Vargas', 'un socio ve la ficha de un compañero');
select is((select telefono from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          null, 'no ve el teléfono de quien no lo enseña');
select is((select emergencia_nombre from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          null, 'ni su contacto de emergencia');
select is((select telefono from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002')),
          '600 000 002', 'sí ve el teléfono de quien lo enseña');
select is((select emergencia_nombre from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002')),
          null, 'pero no su contacto de emergencia');
select is((select count(*) from public.perfiles_reservados), 0::bigint, 'la tabla de datos reservados solo enseña los propios');
select is(tests.error_de($$insert into public.perfiles_reservados (usuario_id, telefono)
                           values ('10000000-0000-4000-8000-000000000006', '600 999 999')$$),
          '42501', 'no se pisan los datos reservados de otro');
select is(tests.error_de($$insert into public.perfiles_reservados (usuario_id, telefono)
                           values ('10000000-0000-4000-8000-000000000008', '600 999 999')$$),
          '42501', 'ni se crean datos reservados a nombre de otro');
select is(tests.error_de($$insert into public.perfiles_reservados (usuario_id, telefono, emergencia_nombre, emergencia_telefono)
                           values ('10000000-0000-4000-8000-000000000007', '600 000 007', 'Contacto de Javi', '600 000 017')$$),
          null, 'cada uno guarda sus datos reservados');
select is(tests.filas($$update public.perfiles_reservados set telefono = 'cambiado'$$), 1, 'y al cambiarlos solo toca los suyos');

-- ---------------------------------------------------------------------------------------------
-- Quien organiza (junta y jefes de ruta) ve teléfono y contacto de emergencia
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000002');
select is((select telefono from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          '600 000 006', 'la junta ve el teléfono aunque el socio no lo enseñe a los demás');
select is((select emergencia_nombre from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          'Óscar Vargas (pareja)', 'y su contacto de emergencia');

select tests.como('10000000-0000-4000-8000-000000000004');
select is((select emergencia_telefono from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          '600 000 016', 'el jefe de ruta ve el contacto de emergencia');

-- ---------------------------------------------------------------------------------------------
-- El propio socio: ve lo suyo y decide enseñar el teléfono
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select emergencia_nombre from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          'Óscar Vargas (pareja)', 'cada uno ve su propio contacto de emergencia');
select is(tests.filas($$update public.perfiles_reservados set telefono_visible = true$$), 1, 'el socio decide enseñar su teléfono');

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select telefono from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          '600 000 006', 'y entonces sus compañeros ya lo ven');

-- ---------------------------------------------------------------------------------------------
-- Fuera del club no se ve nada
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          0::bigint, 'un socio de otro club no ve fichas de este');
select is((select count(*) from public.ficha_socio('c0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006')),
          0::bigint, 'ni las consigue preguntando por su propio club');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*) from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          0::bigint, 'el simpatizante no ve fichas de socios');
select is((select count(*) from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000012')),
          1::bigint, 'pero sí la suya');

select tests.sin_sesion();
select is(tests.error_de($$select * from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')$$),
          '42501', 'sin sesión no hay fichas');
select is(tests.error_de('select 1 from public.perfiles_reservados'), '42501', 'ni datos reservados');

-- ---------------------------------------------------------------------------------------------
-- Cambio de rol y baja
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.filas($$update public.miembros set rol = 'jefe_ruta', cargo = 'Jefe de ruta'
                        where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000007'$$),
          1, 'la junta cambia el rol de un socio');
select is(tests.filas($$update public.miembros set activo = false
                        where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000007'$$),
          1, 'la junta da de baja a un socio');

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*) from public.noticias where club_id = 'c0000000-0000-4000-8000-000000000001' and visibilidad = 'socios'),
          0::bigint, 'quien está de baja deja de ver lo interno del club');

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*) from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007')),
          0::bigint, 'y su ficha deja de salir');

select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$update public.miembros set activo = false
                           where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000001'$$),
          'JAU031', 'el presidente no se da de baja dejando el club sin presidente');

select * from finish();
rollback;
