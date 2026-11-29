-- Pruebas de la migración 82: «Ya estoy en casa» y la ruta terminada. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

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
grant execute on all functions in schema tests to anon, authenticated;

-- Una salida de Viento Sur que empezó hace 3 horas; van 04 y 07 (llegaron los dos) y 08 (apuntado, no llegó).
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, apuntados, fecha_puesta_en, con_organizador) values
  ('40000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Vuelta a casa', now() - interval '3 hours', 'Aquí', 3, now() - interval '3 days', true);
insert into public.asistencias (salida_id, usuario_id, club_id, fue) values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001', true),
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001', true),
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000001', false);
insert into public.llegadas (salida_id, usuario_id, club_id) values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001');
insert into public.ubicaciones (salida_id, usuario_id, club_id, lat, lon) values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001', 36.8, -2.4);
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000004');
select is(public.salida_terminada('40000000-0000-4000-8000-000000000001'), false, 'con gente en ruta, no ha terminado');
select is(tests.error_de($$select public.ya_en_casa('40000000-0000-4000-8000-000000000001')$$), null, 'Marta ya está en casa');
select is((select count(*)::int from public.ubicaciones where salida_id = '40000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000004'), 0,
  'y su ubicación se borra');
select is(tests.error_de($$insert into public.ubicaciones (salida_id, usuario_id, lat, lon) values ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 36.8, -2.4)$$),
  'JAU087', 'y no la vuelve a mandar');
select is(public.salida_terminada('40000000-0000-4000-8000-000000000001'), false, 'falta Javi');

select tests.como('10000000-0000-4000-8000-000000000007');
select public.ya_en_casa('40000000-0000-4000-8000-000000000001');
select is(public.salida_terminada('40000000-0000-4000-8000-000000000001'), true, 'todos los que llegaron, en casa: la ruta ha terminado');

select tests.como('10000000-0000-4000-8000-000000000010');
select is(tests.error_de($$select public.ya_en_casa('40000000-0000-4000-8000-000000000001')$$), 'JAU087', 'quien no va no marca nada');
reset role;

-- Resumen de la ruta: una oficial de 100 km ya celebrada; fueron 04 (la creó), 07 y 08 (08 llegó antes de la hora).
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, apuntados, ruta_km, oficial, creado_por, fecha_puesta_en, con_organizador) values
  ('40000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Resumen', now() - interval '20 hours', 'Aquí', 3, 100, true,
   '10000000-0000-4000-8000-000000000004', now() - interval '5 days', true);
insert into public.asistencias (salida_id, usuario_id, club_id, fue) values
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001', true),
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001', true),
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000001', true);
insert into public.llegadas (salida_id, usuario_id, club_id, llegado_en) values
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000001', now() - interval '21 hours');
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select puntos from public.resumen_de_salida('40000000-0000-4000-8000-000000000002') where usuario_id = '10000000-0000-4000-8000-000000000007'),
  200, 'ir a una oficial de 100 km: 100 + 100');
select is((select puntos from public.resumen_de_salida('40000000-0000-4000-8000-000000000002') where usuario_id = '10000000-0000-4000-8000-000000000004'),
  370, 'organizarla con dos más: 200 + 150 + 20');
select is((select puntos from public.resumen_de_salida('40000000-0000-4000-8000-000000000002') where usuario_id = '10000000-0000-4000-8000-000000000008'),
  225, 'llegar antes de la hora: 200 + 25');
reset role;

select * from finish();
rollback;
