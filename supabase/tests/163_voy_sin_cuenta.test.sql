-- Pruebas de la migración 181: «Voy» sin cuenta desde el enlace de una salida.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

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

-- Viento Sur (c…01): la secretaria 02 lleva a la gente; el socio 06, no lleva nada.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, plazas) values
  ('51000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'La de prueba', now() + interval '3 days', 'Sitio secreto', '10000000-0000-4000-8000-000000000002', null),
  ('51000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Con plazas', now() + interval '3 days', 'Sitio secreto', '10000000-0000-4000-8000-000000000002', 5);
select tests.como('10000000-0000-4000-8000-000000000002');
insert into tests.guardado values ('t', public.enlace_entrada_abrir('c0000000-0000-4000-8000-000000000001', true));
reset role; set local request.jwt.claims = '';
create function tests.t() returns text language sql security definer as $$ select valor from tests.guardado where clave = 't' $$;
grant execute on function tests.t() to anon, authenticated, service_role;
grant usage on schema tests to service_role; grant all on tests.guardado to service_role; grant execute on function tests.error_de(text) to service_role;

set local role anon;
select is(tests.error_de($$select public.voy_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000001', 'Paco')$$), '42501', 'sin pasar por el servidor, nadie se apunta');
select is(tests.error_de($$select * from public.van_sin_cuenta$$), '42501', 'ni ve la lista');
select ok((select admite and titulo = 'La de prueba' from public.salida_del_enlace(tests.t(), '51000000-0000-4000-8000-000000000001')), 'con el enlace se ve la salida y que admite');
select ok((select x::text not like '%secreto%' from public.salida_del_enlace(tests.t(), '51000000-0000-4000-8000-000000000001') x), 'sin el punto de encuentro');
select is((select count(*)::int from public.salida_del_enlace(repeat('a', 64), '51000000-0000-4000-8000-000000000001')), 0, 'con otro enlace, nada');
select ok(not (select admite from public.salida_del_enlace(tests.t(), '51000000-0000-4000-8000-000000000002')), 'una con plazas no admite');

set local role service_role;
insert into tests.guardado select 'clave', public.voy_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000001', '  Paco   el del bar ')::text;
select is((select nombre from public.van_sin_cuenta), 'Paco el del bar', 'se apunta con su nombre, limpio');
select is(tests.error_de($$select public.voy_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000001', ' x ')$$), 'JAU163', 'un nombre de una letra no vale');
select is(tests.error_de($$select public.voy_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000001', 'cipote')$$), 'JAU163', 'ni uno feo');
select is(tests.error_de($$select public.voy_sin_cuenta(repeat('a', 64), '51000000-0000-4000-8000-000000000001', 'Luis')$$), 'JAU161', 'ni con otro enlace');
select is(tests.error_de($$select public.voy_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000002', 'Luis')$$), 'JAU161', 'ni a una con plazas');

set local role anon;
select is((select mi_nombre from public.salida_del_enlace(tests.t(), '51000000-0000-4000-8000-000000000001', (select valor::uuid from tests.guardado where clave = 'clave'))), 'Paco el del bar', 'con su clave ve que va');
select is((select mi_nombre from public.salida_del_enlace(tests.t(), '51000000-0000-4000-8000-000000000001', gen_random_uuid())), null, 'con otra, no');

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.van_sin_cuenta), 1, 'un socio ve que va');
select is(tests.error_de($$select clave from public.van_sin_cuenta$$), '42501', 'pero no su clave');
delete from public.van_sin_cuenta;
select is((select count(*)::int from public.van_sin_cuenta), 1, 'y no lo puede quitar');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'va_sin_cuenta'), 0, 'ni le avisa');

select tests.como('10000000-0000-4000-8000-000000000002');
select is((select cuantos from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'va_sin_cuenta'), 1, 'a quien la creó le sale en la campana');
select public.marcar_visto('salida', '51000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'va_sin_cuenta'), 0, 'y se va al abrir la salida');

-- Dos veces con la misma clave: le cambia el nombre, no se repite.
reset role; set local request.jwt.claims = '';
set local role anon;
select is(tests.error_de($$select public.ya_no_voy_sin_cuenta('51000000-0000-4000-8000-000000000001', gen_random_uuid())$$), '42501', 'sin pasar por el servidor, nadie borra');
set local role service_role;
select is(public.voy_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000001', 'Paco', (select valor::uuid from tests.guardado where clave = 'clave'))::text,
  (select valor from tests.guardado where clave = 'clave'), 'con su clave, la misma fila');
select is((select string_agg(nombre, ',') from public.van_sin_cuenta), 'Paco', 'con el nombre nuevo');
reset role;
select is((select count(*)::int from private.toques_sin_cuenta), 1, 'un toque al móvil apuntado');

-- Inscripción, motos y salida pasada: no admiten. Quien ya iba, sigue viéndose.
update public.salidas set inscripcion = true where id = '51000000-0000-4000-8000-000000000001';
select ok(not private.admite_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000001'), 'con inscripción no admite');
set local role anon;
select ok((select not admite and mi_nombre = 'Paco' from public.salida_del_enlace(tests.t(), '51000000-0000-4000-8000-000000000001', (select valor::uuid from tests.guardado where clave = 'clave'))), 'quien ya iba lo ve, y que ya no admite');
reset role;
update public.salidas set inscripcion = false, tipos_moto = '{trail}' where id = '51000000-0000-4000-8000-000000000001';
select ok(not private.admite_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000001'), 'solo para ciertas motos, tampoco');
update public.salidas set tipos_moto = '{}' where id = '51000000-0000-4000-8000-000000000001';
select ok(private.admite_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000001'), 'y al quitarlo, sí');

-- Con el enlace cerrado: quien ya iba la ve; los demás, no; y nadie nuevo.
update public.enlaces_entrada set activo = false where token = tests.t();
set local role anon;
select is((select count(*)::int from public.salida_del_enlace(tests.t(), '51000000-0000-4000-8000-000000000001')), 0, 'con el enlace cerrado no se ve');
select is((select mi_nombre from public.salida_del_enlace(tests.t(), '51000000-0000-4000-8000-000000000001', (select valor::uuid from tests.guardado where clave = 'clave'))), 'Paco', 'salvo quien ya iba');
reset role;
update public.enlaces_entrada set activo = true where token = tests.t();

-- Quien lleva la salida, sí puede quitar; y el borrado a los 7 días.
insert into public.van_sin_cuenta (club_id, salida_id, nombre) values ('c0000000-0000-4000-8000-000000000001', '51000000-0000-4000-8000-000000000001', 'El que sobra');
select tests.como('10000000-0000-4000-8000-000000000001');
delete from public.van_sin_cuenta where nombre = 'El que sobra';
select is((select count(*)::int from public.van_sin_cuenta), 1, 'quien organiza las salidas lo quita');
reset role; set local request.jwt.claims = '';
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, fecha_puesta_en) values
  ('51000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'La de hace días', now() - interval '8 days', 'Sitio', now() - interval '20 days');
insert into public.van_sin_cuenta (club_id, salida_id, nombre) values ('c0000000-0000-4000-8000-000000000001', '51000000-0000-4000-8000-000000000003', 'Ya fue');
set local session_replication_role = origin;
select ok(not private.admite_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000003'), 'una pasada no admite');
do $$ begin execute (select command from cron.job where jobname = 'jauria-borrar-van-sin-cuenta'); end $$;
select is((select string_agg(nombre, ',') from public.van_sin_cuenta), 'Paco', 'a los 7 días se borra; lo de las que vienen, no');

-- En una salida que no lleva: el socio que la propuso quita a los suyos.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, oficial) values
  ('51000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001', 'Ruta libre', now() + interval '2 days', 'Sitio', '10000000-0000-4000-8000-000000000006', false);
insert into public.van_sin_cuenta (club_id, salida_id, nombre) values ('c0000000-0000-4000-8000-000000000001', '51000000-0000-4000-8000-000000000004', 'Amigo suyo');
select tests.como('10000000-0000-4000-8000-000000000006');
delete from public.van_sin_cuenta;
select is((select count(*)::int from public.van_sin_cuenta where nombre = 'Amigo suyo'), 0, 'quien propuso la salida lo quita de la suya');
select is((select count(*)::int from public.van_sin_cuenta where nombre = 'Paco'), 1, 'y no de las demás');

-- Otro club no ve nada.
reset role; set local request.jwt.claims = '';
select tests.como((select usuario_id from public.miembros where club_id <> 'c0000000-0000-4000-8000-000000000001' and activo
  and usuario_id not in (select usuario_id from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000001') limit 1));
select is((select count(*)::int from public.van_sin_cuenta), 0, 'la gente de otro club no lo ve');

-- El tope, borrarse y la salida cancelada.
reset role; set local request.jwt.claims = '';
insert into public.van_sin_cuenta (club_id, salida_id, nombre)
  select 'c0000000-0000-4000-8000-000000000001', '51000000-0000-4000-8000-000000000001', 'Amigo ' || n from generate_series(1, 19) n;
set local role service_role;
select is(tests.error_de($$select public.voy_sin_cuenta(tests.t(), '51000000-0000-4000-8000-000000000001', 'El que sobra')$$), 'JAU162', 'como mucho, 20');
select public.ya_no_voy_sin_cuenta('51000000-0000-4000-8000-000000000001', (select valor::uuid from tests.guardado where clave = 'clave'));
select is((select count(*)::int from public.van_sin_cuenta), 19, '«Ya no voy» lo quita');
reset role;
select is((select apuntados from public.salidas where id = '51000000-0000-4000-8000-000000000001'), 0, 'no cuentan como apuntados de la app');
update public.salidas set estado = 'cancelada' where id = '51000000-0000-4000-8000-000000000001';
set local role anon;
select ok((select not admite and estado = 'cancelada' from public.salida_del_enlace(tests.t(), '51000000-0000-4000-8000-000000000001')), 'cancelada: se dice y no admite a nadie');

select * from finish();
rollback;
