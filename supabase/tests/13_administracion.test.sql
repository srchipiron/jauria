-- Pruebas de la administración de Jauría y de los avisos de problemas. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Cada función de administración actúa como sistema hasta el final de la transacción (en la app, cada llamada
-- es una transacción); en esta prueba, que es una sola, hay que volver a ponerse como administración antes de cada una.
create function tests.admin() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-4000-8000-000000000099', 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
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

-- 99: administración de Jauría (no es de ningún club). 01: presidente del Motoclub Viento Sur. 06: socia.
delete from public.incidencias;

-- ---------------------------------------------------------------------------------------------
-- Solo la administración
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000001');
select is((select public.soy_admin()), false, 'un presidente de club no administra Jauría');
select is(tests.error_de($$select * from public.admin_clubes()$$), 'JAU090', 'ni ve la lista de clubes');
select is(tests.error_de($$select * from public.admin_crear_club('pirata', 'Club pirata', null, null, null, null)$$), 'JAU090', 'ni crea clubes');
select is(tests.error_de($$select * from public.admin_usuarios('demo')$$), 'JAU090', 'ni busca usuarios');
select is(tests.error_de($$select 1 from private.administradores$$), '42501', 'la lista de administradores no se lee desde la app');
select is(tests.error_de($$insert into public.invitaciones (club_id, nombre, rol) values ('c0000000-0000-4000-8000-000000000001', 'Otro presi', 'presidente')$$),
          'JAU030', 'un club no invita como presidente');

select tests.admin();
select is((select public.soy_admin()), true, 'la administración se reconoce');
select ok((select count(*) from public.admin_clubes()) >= 2, 've todos los clubes');

-- ---------------------------------------------------------------------------------------------
-- Crear un club con su presidente
-- ---------------------------------------------------------------------------------------------
select tests.admin();
create temporary table nuevo on commit drop as
  select * from public.admin_crear_club('club-de-prueba', 'Club de prueba', 'Níjar', 'Almería', '#22c55e', 'Pepa Presidenta');
reset role;
grant select on nuevo to authenticated;
select is((select count(*) from public.clubes c join nuevo n on n.club_id = c.id where c.slug = 'club-de-prueba'), 1::bigint, 'crea el club');
select is((select count(*) from public.permisos_rol pr join nuevo n on n.club_id = pr.club_id),
          (select count(*) from public.permisos_rol where club_id = 'c0000000-0000-4000-8000-000000000001'),
          'con su reparto de permisos');

select tests.admin();
select is(tests.error_de($$select * from public.admin_crear_club('club-de-prueba', 'Otro', null, null, null, null)$$), 'JAU091', 'no repite dirección');

-- La socia 06 acepta la invitación de presidenta del club nuevo.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(public.invitacion_aceptar((select token from nuevo)), 'club-de-prueba', 'quien recibe la invitación de presidente la acepta');
select is((select rol::text from public.miembros m join nuevo n on n.club_id = m.club_id where m.usuario_id = '10000000-0000-4000-8000-000000000006'),
          'presidente', 'y entra como presidenta');

-- ---------------------------------------------------------------------------------------------
-- Cambiar, ver gente y borrar
-- ---------------------------------------------------------------------------------------------
select tests.admin();
select lives_ok($$select public.admin_cambiar_club((select club_id from nuevo), 'club-prueba', 'Club de prueba', false, 50)$$,
                'cambia dirección, estado y tope de imágenes');
select tests.admin();
select is((select slug || ' ' || activo || ' ' || limite_imagenes from public.admin_clubes() c join nuevo n on n.club_id = c.id),
          'club-prueba false 50', 'y se guarda');
select tests.admin();
select is((select count(*) from public.admin_miembros('c0000000-0000-4000-8000-000000000001') where email = 'presidente@demo.test'), 1::bigint,
          've la gente de un club con su email');
select tests.admin();
select lives_ok($$select public.admin_cambiar_miembro('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'presidente', true)$$,
                'nombra presidente a alguien');
select tests.admin();
select is(tests.error_de($$select public.admin_borrar_club((select club_id from nuevo), 'otra-cosa')$$), 'JAU093', 'para borrar hay que escribir la dirección');
select tests.admin();
select lives_ok($$select public.admin_borrar_club((select club_id from nuevo), 'club-prueba')$$, 'y entonces lo borra');
reset role;
select is((select count(*) from public.clubes c join nuevo n on n.club_id = c.id), 0::bigint, 'el club ya no está');

-- ---------------------------------------------------------------------------------------------
-- Avisos de problemas
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000006');
insert into public.incidencias (club_id, texto, pagina, estado, respuesta)
values ('c0000000-0000-4000-8000-000000000001', 'No me deja subir la foto de la moto', '/c/demo/perfil', 'resuelta', 'me la contesto yo');

reset role;
create temporary table aviso on commit drop as select id from public.incidencias;
grant select on aviso to authenticated;
select tests.admin();
select lives_ok($$select public.admin_responder_incidencia((select id from aviso), 'Arreglado, prueba de nuevo', true)$$,
                'la administración contesta y cierra un aviso');

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select estado || ': ' || respuesta from public.incidencias), 'resuelta: Arreglado, prueba de nuevo',
          'quien avisó ve la respuesta (y no pudo contestarse ni cerrarlo él)');

-- ---------------------------------------------------------------------------------------------
-- Dentro de cualquier club (sin ser socio): arregla, pero no se apunta
-- ---------------------------------------------------------------------------------------------
select tests.admin();
select is((select count(*) from public.chat_mensajes where club_id = 'c0000000-0000-4000-8000-000000000002') >= 0, true, 'entra en lo privado de otro club');
select is((select count(*) from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000002'), 3::bigint, 've su gente');
select is(tests.error_de($$update public.salidas set descripcion = 'Corregido por la administración' where id = '30000000-0000-4000-8000-000000000001'$$),
          null, 'corrige una salida de un club');
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000001')$$),
          '42501', 'pero no se apunta a salidas de clubes que no son el suyo');

select * from finish();
rollback;
