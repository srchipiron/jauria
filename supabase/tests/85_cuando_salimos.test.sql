-- Pruebas de la migración 101: «cuándo solemos salir» en la web pública.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

-- El segundo club, sin salidas pasadas de partida: nada que contar.
set local role anon;
select is_empty($$select * from public.cuando_salimos('ejemplo-norte')$$,
  'con menos de dos salidas no dice nada');
reset role;

-- Tres domingos a las 9:00 (hora peninsular) y un sábado por la tarde; una cancelada no cuenta.
set local session_replication_role = replica;
insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, creado_en, ruta_km, estado)
select c.id, 'Pasada ' || n, f, 'Bar', true, true, f - interval '3 days', f - interval '3 days', km, e
from public.clubes c,
  (values
    (1, (date_trunc('week', now() at time zone 'Europe/Madrid') - interval '1 day' + interval '9 hours') at time zone 'Europe/Madrid', 100, 'programada'),
    (2, (date_trunc('week', now() at time zone 'Europe/Madrid') - interval '8 days' + interval '9 hours') at time zone 'Europe/Madrid', 200, 'programada'),
    (3, (date_trunc('week', now() at time zone 'Europe/Madrid') - interval '15 days' + interval '9 hours') at time zone 'Europe/Madrid', 0, 'programada'),
    (4, (date_trunc('week', now() at time zone 'Europe/Madrid') - interval '9 days' + interval '17 hours') at time zone 'Europe/Madrid', 60, 'programada'),
    (5, (date_trunc('week', now() at time zone 'Europe/Madrid') - interval '2 days' + interval '17 hours') at time zone 'Europe/Madrid', 60, 'cancelada')
  ) v(n, f, km, e)
where c.slug = 'ejemplo-norte';
set local session_replication_role = origin;

set local role anon;
select is((select salidas from public.cuando_salimos('ejemplo-norte')), 4, 'cuenta las salidas hechas, sin las canceladas');
select is((select dia from public.cuando_salimos('ejemplo-norte')), 7, 'el día más habitual es el domingo');
select is((select hora from public.cuando_salimos('ejemplo-norte')), 9, 'a las 9, en hora peninsular');
select is((select km from public.cuando_salimos('ejemplo-norte')), 120, 'km de media de las que tienen ruta');
reset role;

select * from finish();
rollback;
