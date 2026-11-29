-- Pruebas de la migración 74: lista de espera, avisos de gente nueva y «Quiero unirme» sin repetidos. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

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
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- Una salida de Viento Sur (c…01) con 1 plaza, ya cogida por la socia 06.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, plazas, apuntados, creado_por, oficial, fecha_puesta_en, con_organizador)
values ('3f000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Una plaza', now() + interval '3 days', 'Aquí', 1, 1,
        '10000000-0000-4000-8000-000000000004', true, now() - interval '1 day', true);
insert into public.asistencias (salida_id, usuario_id, club_id)
values ('3f000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001');
set local session_replication_role = origin;

-- 1. Lista de espera.
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$insert into public.salida_espera (salida_id) values ('3f000000-0000-4000-8000-000000000001')$$), null,
  'en una salida completa, un socio se pone en la lista de espera');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'hueco'), 0,
  'mientras siga completa, no hay aviso de hueco');
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.salida_espera (salida_id) values ('3f000000-0000-4000-8000-000000000001')$$), 'JAU085',
  'quien ya va no se pone en la lista de espera');
select is((select count(*)::int from public.salida_espera where salida_id = '3f000000-0000-4000-8000-000000000001'), 0,
  'y un socio raso no ve la lista de espera de los demás');
select tests.como('10000000-0000-4000-8000-000000000012');
select is(tests.error_de($$insert into public.salida_espera (salida_id) values ('3f000000-0000-4000-8000-000000000001')$$), 'JAU085',
  'el simpatizante (no puede apuntarse) tampoco espera');

-- Se borra la 06: queda sitio y quien espera tiene su aviso.
select tests.como('10000000-0000-4000-8000-000000000006');
delete from public.asistencias where salida_id = '3f000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000006';
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'hueco'), 1,
  'al quedar sitio, quien espera tiene el aviso de hueco');
select public.marcar_visto('salida', '3f000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'hueco'), 0,
  'al abrir la salida, el aviso de hueco se da por visto');
insert into public.asistencias (salida_id, usuario_id) values ('3f000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.salida_espera where usuario_id = '10000000-0000-4000-8000-000000000007'), 0,
  'al apuntarse sale solo de la lista de espera');
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$insert into public.salida_espera (salida_id) select id from public.salidas
  where club_id = 'c0000000-0000-4000-8000-000000000001' and estado = 'programada' and fecha > now() and plazas is null limit 1$$), 'JAU085',
  'en una salida con sitio no hay lista de espera');

-- 2. Avisos de gente nueva para quien gestiona.
reset role;
select set_config('request.jwt.claims', '', true);
set local role service_role;
insert into public.solicitudes (club_id, nombre, email) values ('c0000000-0000-4000-8000-000000000001', 'Nueva', 'nueva@correo.test');
-- 3. La misma persona otra vez: no se guarda.
insert into public.solicitudes (club_id, nombre, email) values ('c0000000-0000-4000-8000-000000000001', 'Nueva', 'NUEVA@correo.test');
reset role;
select is((select count(*)::int from public.solicitudes where lower(email) = 'nueva@correo.test'), 1, 'la solicitud repetida no se guarda dos veces');
set local role service_role;
select is(tests.error_de($$insert into public.solicitudes (club_id, nombre, email)
  select 'c0000000-0000-4000-8000-000000000001', 'Robot', 'robot' || g || '@correo.test' from generate_series(1, 25) g$$), 'JAU044',
  'muchas solicitudes de golpe en el mismo club se frenan');
reset role;

select tests.como('10000000-0000-4000-8000-000000000002');
select ok((select cuantos from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'solicitud') >= 1,
  'la junta tiene el aviso de que alguien quiere unirse');
select public.marcar_visto('gente', 'c0000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo in ('solicitud', 'altas')), 0,
  'al abrir el panel se da por visto');
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo in ('solicitud', 'altas')), 0,
  'un socio raso no tiene esos avisos');

select * from finish();
rollback;
