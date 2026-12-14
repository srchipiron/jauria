-- Pruebas de grupos, peticiones de alta, encuestas, cuotas, carné digital y refuerzos. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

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

create function tests.filas(p_sql text) returns int language plpgsql as $$
declare
  v_filas int;
begin
  execute p_sql;
  get diagnostics v_filas = row_count;
  return v_filas;
end
$$;

-- Viento Sur (c000…01): 02 junta · 07 y 09 socios · 12 simpatizante. Cabo Mayor (c000…02): 21 presidenta · 22 y 23 socios.
-- Los carnés de 07 y 09, para leerlos luego sin sesión.
create table tests.carnes as
  select right(usuario_id::text, 2) as quien, carne_token as token from public.miembros
  where club_id = 'c0000000-0000-4000-8000-000000000001'
    and usuario_id in ('10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000009');
grant select on tests.carnes to anon, authenticated;

-- ------------------------------------------------------------------ Grupos
update public.clubes set tipo = 'grupo' where id = 'c0000000-0000-4000-8000-000000000002';

select tests.como('10000000-0000-4000-8000-000000000022');
select ok((select 'salidas.proponer' = any (permisos) and not ('salidas.organizar' = any (permisos))
           from public.mis_clubes() where club_id = 'c0000000-0000-4000-8000-000000000002'),
          'en un grupo, el miembro propone salidas pero no las organiza');
select is(tests.error_de($$insert into public.salidas (club_id, titulo, fecha, punto_encuentro)
                           values ('c0000000-0000-4000-8000-000000000002', 'Vuelta al faro', now() + interval '3 days', 'El puerto')$$),
          null, 'un miembro del grupo propone una salida');
select is(tests.filas($$update public.salidas set descripcion = 'Cambiada' where club_id = 'c0000000-0000-4000-8000-000000000002'$$),
          1, 'y solo puede cambiar la suya');
select ok(not (select ve_reservado from public.ficha_socio('c0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000023')),
          'proponer salidas no abre los datos reservados de nadie');

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$insert into public.salidas (club_id, titulo, fecha, punto_encuentro)
                           values ('c0000000-0000-4000-8000-000000000001', 'Por mi cuenta', now() + interval '3 days', 'Aquí')$$),
          null, 'en un motoclub, un socio propone salidas libres');

reset role;
update public.clubes set tipo = 'club' where id = 'c0000000-0000-4000-8000-000000000002';
select is((select count(*) from public.permisos_rol where club_id = 'c0000000-0000-4000-8000-000000000002' and permiso = 'salidas.proponer'),
          1::bigint, 'al volver a ser club, el miembro sigue proponiendo salidas (libres)');

-- ------------------------------------------------------------------ Peticiones de alta
-- (Desde la migración 78, la petición la manda el servidor con su clave; sin sesión no llega directo.)
set local role anon;
select is(tests.error_de($$insert into public.peticiones_alta (nombre_club, contacto_nombre, contacto_email) values ('Directo', 'Ana', 'a@b.es')$$), '42501', 'sin sesión no se manda directo a la base de datos');
select is(tests.error_de($$select 1 from public.peticiones_alta$$), '42501', 'y las peticiones no se pueden leer');
set local role service_role;
select is(tests.error_de($$insert into public.peticiones_alta (tipo, nombre_club, contacto_nombre, contacto_email)
                           values ('grupo', 'Moteros del Cabo', 'Pepe', 'pepe@ejemplo.test')$$),
          null, 'sin cuenta se pide el alta de un grupo (a través del servidor)');
select is(tests.error_de($$insert into public.peticiones_alta (nombre_club, contacto_nombre) values ('Sin contacto', 'Ana')$$),
          '23514', 'sin email ni teléfono no vale');
insert into public.peticiones_alta (nombre_club, contacto_nombre, contacto_email) values ('Otra', 'Pepe', 'pepe@ejemplo.test');
insert into public.peticiones_alta (nombre_club, contacto_nombre, contacto_email) values ('Otra más', 'Pepe', 'pepe@ejemplo.test');
select is(tests.error_de($$insert into public.peticiones_alta (nombre_club, contacto_nombre, contacto_email)
                           values ('Y otra', 'Pepe', 'PEPE@ejemplo.test')$$),
          'JAU045', 'el mismo contacto no manda más de tres al día (migración 140)');
reset role;
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$select public.admin_peticiones_alta()$$), 'JAU090', 'solo la administración ve las peticiones');

-- ------------------------------------------------------------------ Encuestas
select tests.como('10000000-0000-4000-8000-000000000002');
insert into public.encuestas (id, club_id, pregunta, opciones)
values ('e0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '¿Dónde comemos?', array['Venta El Pilar', 'Asador', 'Bocadillo']);
select pass('la junta crea una encuesta');

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$insert into public.encuestas (club_id, pregunta, opciones) values ('c0000000-0000-4000-8000-000000000001', '¿Y yo?', array['Sí', 'No'])$$),
          '42501', 'un socio de un motoclub no crea encuestas');
select is(tests.error_de($$select public.votar_encuesta('e0000000-0000-4000-8000-000000000001', array[2])$$), null, 'un socio vota');
select is(tests.error_de($$select public.votar_encuesta('e0000000-0000-4000-8000-000000000001', array[1, 2])$$), 'JAU102', 'una sola opción si no admite varias');
select is(tests.error_de($$select public.votar_encuesta('e0000000-0000-4000-8000-000000000001', array[9])$$), 'JAU101', 'una opción que no existe no vale');
select is(tests.error_de($$select public.votar_encuesta('e0000000-0000-4000-8000-000000000001', array[1])$$), null, 'cambia su voto');
select is((select array_agg(votos order by opcion) from public.resultados_encuesta('e0000000-0000-4000-8000-000000000001')),
          array[1, 0, 0], 'el recuento cuenta el voto cambiado una sola vez');
select ok((select mio from public.resultados_encuesta('e0000000-0000-4000-8000-000000000001') where opcion = 1), 'y sabe qué votó');

select tests.como('10000000-0000-4000-8000-000000000012');
select is(tests.error_de($$select public.votar_encuesta('e0000000-0000-4000-8000-000000000001', array[1])$$), 'JAU103', 'el simpatizante no vota');

reset role;
update public.encuestas set cierra_en = now() - interval '1 minute' where id = 'e0000000-0000-4000-8000-000000000001';
select tests.como('10000000-0000-4000-8000-000000000009');
select is(tests.error_de($$select public.votar_encuesta('e0000000-0000-4000-8000-000000000001', array[3])$$), 'JAU100', 'cerrada no se vota');

-- ------------------------------------------------------------------ Cuotas y carné
select tests.como('10000000-0000-4000-8000-000000000002');
insert into public.cuotas (id, club_id, nombre, importe, vence)
values ('f0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Cuota 2026', 40, current_date - 1);
insert into public.cuota_pagos (cuota_id, usuario_id) values ('f0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007');
select pass('la junta pone una cuota y apunta un pago');

select tests.como('10000000-0000-4000-8000-000000000009');
select is((select count(*) from public.cuotas), 1::bigint, 'el socio ve las cuotas de su club');
select is((select count(*) from public.cuota_pagos), 0::bigint, 'y no ve los pagos de otros');
select is(tests.error_de($$insert into public.cuota_pagos (cuota_id, usuario_id) values ('f0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009')$$),
          '42501', 'ni se apunta un pago él mismo');
select is(tests.error_de($$select carne_token from public.miembros limit 1$$), '42501', 'nadie lee los carnés de la tabla');
select is(public.mi_carne('c0000000-0000-4000-8000-000000000001'), (select token from tests.carnes where quien = '09'), 'cada uno pide el suyo');

reset role;
set local role anon;
select ok((select al_dia from public.ver_carne((select token from tests.carnes where quien = '07'))), 'quien escanea el carné ve que está al día');
select ok(not (select al_dia from public.ver_carne((select token from tests.carnes where quien = '09'))), 'y que el otro debe la cuota vencida');
select is((select count(*) from public.ver_carne('no-es-un-carne')), 0::bigint, 'un enlace inventado no enseña nada');

-- ------------------------------------------------------------------ Refuerzos
reset role;
insert into public.invitaciones (id, club_id, nombre, rol, email)
values ('a1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', 'Para otra', 'socio', 'otra-persona@ejemplo.test');
create table tests.invitacion as select token from public.invitaciones where id = 'a1000000-0000-4000-8000-000000000001';
grant select on tests.invitacion to authenticated;
select tests.como('10000000-0000-4000-8000-000000000009');
select is(tests.error_de($$select public.invitacion_aceptar((select token from tests.invitacion))$$),
          'JAU041', 'una invitación con email no la acepta otra cuenta');

-- (Se cuenta antes y después: la prueba de recorrido puede haber dejado marcas suyas.)
create temporary table vistos_antes as select count(*) as n from public.chat_vistos where usuario_id = '10000000-0000-4000-8000-000000000009';
select public.marcar_visto('salida', gen_random_uuid());
select is((select count(*) from public.chat_vistos where usuario_id = '10000000-0000-4000-8000-000000000009'), (select n from vistos_antes),
          'no se marcan como vistas conversaciones que no existen');

do $$
begin
  for i in 1..10 loop
    insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'general', 'Mensaje ' || i);
  end loop;
end
$$;
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'general', 'Uno más')$$),
          'JAU046', 'el chat frena a quien escribe demasiado seguido');

-- ------------------------------------------------------------------ Modo actualización
select is(tests.error_de($$select public.admin_mantenimiento(true, 'Hackeado', null)$$), 'JAU090', 'solo la administración pone la app en boxes');
reset role;
set local role anon;
select is((select mantenimiento from public.estado_sitio), false, 'cualquiera puede saber si la app está en boxes');

select * from finish();
rollback;
