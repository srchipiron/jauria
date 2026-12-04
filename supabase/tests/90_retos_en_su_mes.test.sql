-- Pruebas de la migración 106: en el historial de puntos, cada reto cumplido sale en su mes (hora peninsular), no el
-- día 1 del mes siguiente (ni los de diciembre en la temporada siguiente). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Hace dos meses (en hora peninsular), en Cabo Mayor (c…02): dos salidas oficiales de 200 km a las 7:00, a las que van
-- 22 y 23, y cada uno vota la moto del otro. Así cumplen todos los retos de ese mes menos el de fotos.
create temp table mes_de_prueba as
  select to_char(date_trunc('month', now() at time zone 'Europe/Madrid') - interval '2 months', 'YYYY-MM') as mes;
grant select on mes_de_prueba to authenticated;
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, oficial, creado_en, fecha_puesta_en, con_organizador, ruta_km)
select ('3f000000-0000-4000-8000-00000000000' || n)::uuid, 'c0000000-0000-4000-8000-000000000002', 'Madrugón ' || n,
       ((m.mes || '-1' || n || ' 07:00')::timestamp at time zone 'Europe/Madrid'), 'Bar',
       '10000000-0000-4000-8000-000000000021', true, now() - interval '100 days', now() - interval '100 days', true, 200
from mes_de_prueba m cross join generate_series(1, 2) n;
insert into public.asistencias (salida_id, usuario_id, club_id)
select ('3f000000-0000-4000-8000-00000000000' || n)::uuid, u, 'c0000000-0000-4000-8000-000000000002'
from generate_series(1, 2) n cross join unnest(array['10000000-0000-4000-8000-000000000022', '10000000-0000-4000-8000-000000000023']::uuid[]) u;
insert into public.votos_moto_del_dia (salida_id, votante_id, club_id, elegido_id, votado_en)
select '3f000000-0000-4000-8000-000000000001', v, 'c0000000-0000-4000-8000-000000000002', e,
       ((select mes from mes_de_prueba) || '-11 20:00')::timestamp at time zone 'Europe/Madrid'
from (values ('10000000-0000-4000-8000-000000000022'::uuid, '10000000-0000-4000-8000-000000000023'::uuid),
             ('10000000-0000-4000-8000-000000000023'::uuid, '10000000-0000-4000-8000-000000000022'::uuid)) x(v, e);
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000022');
select ok((select count(*) from public.mis_puntos('c0000000-0000-4000-8000-000000000002', 1000) where concepto = 'reto') >= 2,
  'cumplió al menos dos retos de ese mes');
select is((select count(*)::int from public.mis_puntos('c0000000-0000-4000-8000-000000000002', 1000)
           where concepto = 'reto' and to_char(fecha at time zone 'Europe/Madrid', 'YYYY-MM') <> (select mes from mes_de_prueba)), 0,
  'en España, todos los retos cumplidos salen en su mes, no en el siguiente');
select is((select min(extract(day from fecha at time zone 'Europe/Madrid'))::int from public.mis_puntos('c0000000-0000-4000-8000-000000000002', 1000)
           where concepto = 'reto'),
          extract(day from (date_trunc('month', ((select mes from mes_de_prueba) || '-01')::date) + interval '1 month' - interval '1 day'))::int,
  'el último día de su mes');

select * from finish();
rollback;
