-- Pruebas de la migración 138: «Rutas que hemos hecho» de la web pública. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

set local role anon;
select ok((select count(*) from public.rutas_hechas('demo')) >= 2, 'sin cuenta se ven las últimas rutas hechas');
select ok((select bool_and(motos >= 2 and km > 0 and fecha < now()) from public.rutas_hechas('demo')), 'solo rutas ya hechas, con km y con gente');
reset role;

-- Una salida sin abrir no enseña su cartel.
update public.salidas set abierta = false, cartel_ruta = club_id::text || '/prueba.webp'
  where id = (select id from public.rutas_hechas('demo') limit 1);
set local role anon;
select is((select cartel_ruta from public.rutas_hechas('demo') limit 1), null, 'el cartel de una salida no abierta no sale');
reset role;

-- Una ruta libre (no oficial) no cuenta.
update public.salidas set oficial = false where id = (select id from public.rutas_hechas('demo') limit 1);
set local role anon;
select is((select count(*) from public.rutas_hechas('demo') r join public.salidas s on s.id = r.id where not s.oficial)::int, 0, 'una ruta libre no sale');
reset role;

-- Ni una cena en el local (sin km).
update public.salidas set ruta_km = null where id = (select id from public.rutas_hechas('demo') limit 1);
set local role anon;
select is((select count(*) from public.rutas_hechas('demo') r join public.salidas s on s.id = r.id where s.ruta_km is null)::int, 0, 'una salida sin recorrido no sale');
reset role;

update public.clubes set privado = true where slug = 'demo';
set local role anon;
select is((select count(*) from public.rutas_hechas('demo'))::int, 0, 'un club privado no enseña nada');

select * from finish();
rollback;
