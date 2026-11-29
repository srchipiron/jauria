-- Pruebas de la base de datos: un club no ve lo de otro, cada rol hace solo lo suyo y lo público se ve sin sesión.
-- Se apoyan en los datos de ejemplo (supabase/seed.sql). Todo va en una transacción que se deshace al final.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(57);

-- ---------------------------------------------------------------------------------------------
-- Ayudas
-- ---------------------------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to anon, authenticated;

-- Ponerse en la piel de un usuario (como hace la app con su sesión).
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

-- Ejecuta y devuelve el error: el HINT si es una regla de Jauría (JAUxxx), si no el código de Postgres. Nulo si va bien.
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

-- Ejecuta y devuelve a cuántas filas ha afectado.
create function tests.filas(p_sql text) returns int language plpgsql as $$
declare
  v_filas int;
begin
  execute p_sql;
  get diagnostics v_filas = row_count;
  return v_filas;
end
$$;

-- Clubes:   demo  = c0000000-0000-4000-8000-000000000001     norte = c0000000-0000-4000-8000-000000000002
-- Usuarios: 1000…01 presidente · 02 junta · 04 jefe de ruta · 06 y 07 socios · 12 simpatizante (demo) · 21 presidenta (norte)
-- Salidas:  3000…01 ruta abierta (20 plazas, 6 van) · 02 cena solo socios (5 plazas, 4 van) · 03 abierta sin límite · 11 abierta del norte

-- ---------------------------------------------------------------------------------------------
-- Sin sesión: solo lo público
-- ---------------------------------------------------------------------------------------------
select tests.sin_sesion();

select is((select count(*) from public.clubes), 2::bigint, 'sin sesión se ven los clubes');
select is((select count(*) from public.noticias where club_id = 'c0000000-0000-4000-8000-000000000001'), 2::bigint,
          'sin sesión se ven las noticias públicas del club');
select is((select count(*) from public.noticias where visibilidad = 'socios'), 0::bigint,
          'sin sesión no se ve ninguna noticia de socios');
select is((select count(*) from public.salidas where club_id = 'c0000000-0000-4000-8000-000000000001'), 2::bigint,
          'sin sesión se ven las salidas abiertas del club');
select is((select count(*) from public.salidas where not abierta), 0::bigint, 'sin sesión no se ve ninguna salida de socios');
select is(tests.error_de('select 1 from public.asistencias'), '42501', 'sin sesión no se lee quién va');
select is(tests.error_de('select 1 from public.miembros'), '42501', 'sin sesión no se lee la lista de socios');
select is(tests.error_de('select 1 from public.perfiles'), '42501', 'sin sesión no se leen perfiles');
select is(tests.error_de($$insert into public.solicitudes (club_id, nombre, email)
                           values ('c0000000-0000-4000-8000-000000000001', 'Prueba Anónima', 'prueba@correo.test')$$),
          '42501', 'sin sesión «quiero unirme» no llega directo a la base de datos: pasa por el servidor (migración 78)');
select is(tests.error_de('select 1 from public.solicitudes'), '42501', 'sin sesión no se leen las solicitudes');
select is(tests.error_de($$insert into public.solicitudes (club_id, nombre, email, estado)
                           values ('c0000000-0000-4000-8000-000000000001', 'Tramposo', 'trampa@correo.test', 'aceptada')$$),
          '42501', 'una solicitud no puede llegar ya aceptada');
select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo, visibilidad)
                           values ('c0000000-0000-4000-8000-000000000001', 'Colada', 'x', 'publica')$$),
          '42501', 'sin sesión no se publican noticias');

-- ---------------------------------------------------------------------------------------------
-- Socio del Motoclub Viento Sur: ve todo lo suyo, nada privado del otro club, y no publica
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000006');

select is((select array_agg(slug) from public.mis_clubes()), array['demo'], 'el socio pertenece solo a su club');
select is((select count(*) from public.noticias where club_id = 'c0000000-0000-4000-8000-000000000001'), 4::bigint,
          'el socio ve las 4 noticias de su club');
select is((select count(*) from public.salidas where club_id = 'c0000000-0000-4000-8000-000000000001'), 6::bigint,
          'el socio ve las 6 salidas de su club (3 próximas y 3 ya celebradas)');
select is((select count(*) from public.noticias where club_id = 'c0000000-0000-4000-8000-000000000002'), 1::bigint,
          'del otro club solo ve la noticia pública');
select is((select count(*) from public.salidas where club_id = 'c0000000-0000-4000-8000-000000000002'), 1::bigint,
          'del otro club solo ve la salida abierta');
select is((select count(*) from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000002'), 0::bigint,
          'no ve los socios del otro club');
select is((select count(*) from public.miembros), 12::bigint, 've los 12 socios del suyo');
select is((select count(*) from public.asistencias where club_id = 'c0000000-0000-4000-8000-000000000002'), 0::bigint,
          'no ve quién va a las salidas del otro club');
select is((select count(*) from public.perfiles), 12::bigint, 'solo ve perfiles de gente de su club');
select is((select count(*) from public.solicitudes), 0::bigint, 'el socio no ve las solicitudes de la web');
select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo)
                           values ('c0000000-0000-4000-8000-000000000001', 'No debería', 'x')$$),
          '42501', 'un socio no crea noticias');
select is(tests.error_de($$insert into public.salidas (club_id, titulo, fecha, punto_encuentro)
                           values ('c0000000-0000-4000-8000-000000000001', 'No debería', now() + interval '3 days', 'x')$$),
          null, 'un socio propone una salida (queda libre, no oficial)');
select is(tests.filas($$update public.noticias set titulo = 'Cambiada'$$), 0, 'un socio no cambia noticias');
select is(tests.filas($$delete from public.noticias$$), 0, 'un socio no borra noticias');
select is(tests.filas($$update public.miembros set rol = 'junta' where usuario_id = '10000000-0000-4000-8000-000000000006'$$), 0,
          'un socio no se cambia el rol');

-- ---------------------------------------------------------------------------------------------
-- «Me apunto»
-- ---------------------------------------------------------------------------------------------
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000001')$$),
          null, 'el socio se apunta a una salida de su club');
select is((select apuntados from public.salidas where id = '30000000-0000-4000-8000-000000000001'), 7,
          'la salida cuenta uno más');
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000001')$$),
          '23505', 'no se puede apuntar dos veces');
select is(tests.error_de($$insert into public.asistencias (salida_id, usuario_id)
                           values ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000007')$$),
          '42501', 'no se puede apuntar a otra persona');
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000011')$$),
          '42501', 'no se puede apuntar a una salida de otro club, aunque sea abierta');
select is(tests.filas($$delete from public.asistencias where salida_id = '30000000-0000-4000-8000-000000000001'$$), 1,
          'al borrarse solo quita su propia asistencia');
select is((select apuntados from public.salidas where id = '30000000-0000-4000-8000-000000000001'), 6,
          'la salida vuelve a contar los de antes');

-- Plazas: la cena tiene 5 y van 4.
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000002')$$),
          null, 'coge la última plaza');
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000002')$$),
          'JAU020', 'sin plazas, la base de datos no deja apuntarse');

-- ---------------------------------------------------------------------------------------------
-- Simpatizante: como la web pública
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000012');

select is((select count(*) from public.noticias where club_id = 'c0000000-0000-4000-8000-000000000001'), 2::bigint,
          'el simpatizante solo ve las noticias públicas');
select is((select count(*) from public.salidas where club_id = 'c0000000-0000-4000-8000-000000000001'), 2::bigint,
          'el simpatizante solo ve las salidas abiertas');
select is((select count(*) from public.miembros), 1::bigint, 'el simpatizante solo ve su propia ficha');
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000001')$$),
          '42501', 'el simpatizante no se apunta (su rol no tiene ese permiso)');

-- ---------------------------------------------------------------------------------------------
-- Junta: publica en su club y solo en su club
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000002');

select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo, visibilidad)
                           values ('c0000000-0000-4000-8000-000000000001', 'Noticia de la junta', 'Texto', 'publica')$$),
          null, 'la junta publica una noticia');
select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo)
                           values ('c0000000-0000-4000-8000-000000000002', 'En casa ajena', 'x')$$),
          '42501', 'la junta no publica en otro club');
select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo, autor_id)
                           values ('c0000000-0000-4000-8000-000000000001', 'Firmada por otro', 'x', '10000000-0000-4000-8000-000000000001')$$),
          '42501', 'no se publica en nombre de otro');
select is(tests.error_de($$update public.noticias set club_id = 'c0000000-0000-4000-8000-000000000002'
                           where id = '20000000-0000-4000-8000-000000000001'$$),
          'JAU010', 'una noticia no pasa a otro club');
select is((select count(*) from public.solicitudes), 1::bigint, 'la junta ve las solicitudes de su club');
select is(tests.error_de($$update public.miembros set rol = 'presidente' where usuario_id = '10000000-0000-4000-8000-000000000006'$$),
          'JAU030', 'la junta no nombra presidente');

-- ---------------------------------------------------------------------------------------------
-- Jefe de ruta: salidas sí, noticias no
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000004');

select is(tests.error_de($$insert into public.salidas (club_id, titulo, fecha, punto_encuentro, plazas)
                           values ('c0000000-0000-4000-8000-000000000001', 'Salida de prueba', now() + interval '5 days', 'Plaza', 10)$$),
          null, 'el jefe de ruta crea una salida');
select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo)
                           values ('c0000000-0000-4000-8000-000000000001', 'No debería', 'x')$$),
          '42501', 'el jefe de ruta no publica noticias');
select tests.filas($$update public.salidas set apuntados = 99 where id = '30000000-0000-4000-8000-000000000001'$$);
select is((select apuntados from public.salidas where id = '30000000-0000-4000-8000-000000000001'), 6,
          'el contador de apuntados no se escribe a mano');
select is(tests.error_de($$update public.salidas set plazas = 2 where id = '30000000-0000-4000-8000-000000000001'$$),
          'JAU023', 'las plazas no bajan de los que ya van');

-- ---------------------------------------------------------------------------------------------
-- Presidente: administra su club y no otro; ajustes por persona
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000001');

select is(tests.error_de($$update public.miembros set rol = 'socio' where usuario_id = '10000000-0000-4000-8000-000000000001'$$),
          'JAU031', 'el club no se queda sin presidente');
select is(tests.error_de($$insert into public.permisos_rol (club_id, rol, permiso)
                           values ('c0000000-0000-4000-8000-000000000002', 'socio', 'noticias.publicar')$$),
          '42501', 'un presidente no toca los permisos de otro club');
select is(tests.error_de($$insert into public.permisos_miembro (club_id, usuario_id, permiso, concedido)
                           values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', 'noticias.publicar', true)$$),
          null, 'el presidente da a un socio el permiso de publicar');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.noticias (club_id, titulo, cuerpo)
                           values ('c0000000-0000-4000-8000-000000000001', 'Con permiso', 'x')$$),
          null, 'con el permiso concedido, ese socio sí publica');

-- La presidenta del otro club manda en el suyo, no en este.
select tests.como('10000000-0000-4000-8000-000000000021');
select is((select count(*) from public.noticias where club_id = 'c0000000-0000-4000-8000-000000000001' and visibilidad = 'socios'),
          0::bigint, 'la presidenta de otro club no ve las noticias internas de este');

-- ---------------------------------------------------------------------------------------------
-- Salida ya pasada: ni apuntarse ni borrarse
-- ---------------------------------------------------------------------------------------------
reset role;
-- Como sistema (sin nadie dentro): una persona no puede llevar una salida al pasado (JAU027).
select set_config('request.jwt.claims', '', true);
update public.salidas set fecha = now() - interval '1 day' where id = '30000000-0000-4000-8000-000000000003';

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000003')$$),
          'JAU022', 'no se apunta nadie a una salida que ya ha pasado');
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$delete from public.asistencias where salida_id = '30000000-0000-4000-8000-000000000003'$$),
          'JAU022', 'ni se borra de la lista de una salida pasada');

select * from finish();
rollback;
