-- Pruebas de la migración 45: resumen del año del club. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- (Sin disparadores: apuntarse a una salida ya pasada no se puede desde la app.)
set local session_replication_role = replica;
-- Una salida celebrada este año en Viento Sur (c…01), con dos que fueron y una cuota pagada.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, oficial, creado_por)
  values ('a0000000-0000-4000-8000-000000000451', 'c0000000-0000-4000-8000-000000000001', 'Ruta del resumen',
          date_trunc('year', now()) + interval '2 days', 'Plaza', true, '10000000-0000-4000-8000-000000000004');
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('a0000000-0000-4000-8000-000000000451', '10000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001'),
  ('a0000000-0000-4000-8000-000000000451', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001');
insert into public.cuotas (id, club_id, nombre, importe) values
  ('b0000000-0000-4000-8000-000000000451', 'c0000000-0000-4000-8000-000000000001', 'Cuota resumen', 40);
insert into public.cuota_pagos (cuota_id, usuario_id, club_id) values
  ('b0000000-0000-4000-8000-000000000451', '10000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001');

set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000006');
select ok((select salidas >= 1 from public.resumen_del_anio('c0000000-0000-4000-8000-000000000001', extract(year from now())::int)),
  'un socio ve el resumen con las salidas del año');
select ok((select asistencias >= 2 from public.resumen_del_anio('c0000000-0000-4000-8000-000000000001', extract(year from now())::int)),
  'cuenta a quienes fueron');
select is((select recaudado from public.resumen_del_anio('c0000000-0000-4000-8000-000000000001', extract(year from now())::int)),
  null, 'un socio no ve lo recaudado');
select is((select count(*)::int from public.resumen_del_anio('c0000000-0000-4000-8000-000000000002', extract(year from now())::int)),
  0, 'de otro club no hay resumen');

select tests.como('10000000-0000-4000-8000-000000000002');
select ok((select recaudado >= 40 from public.resumen_del_anio('c0000000-0000-4000-8000-000000000001', extract(year from now())::int)),
  'la junta ve lo recaudado en el año');
select is((select salidas from public.resumen_del_anio('c0000000-0000-4000-8000-000000000001', 1990)),
  0, 'un año sin nada sale a cero');

select * from finish();
