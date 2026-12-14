-- Pruebas de la migración 149: abrir la sede sin hora vale a cualquier hora, también de madrugada. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select is(private.sede_cierre_por_defecto('2026-12-10 21:00 Europe/Madrid'), '2026-12-11 03:00 Europe/Madrid'::timestamptz,
  'por la noche, se cierra sola a las 3');
select is(private.sede_cierre_por_defecto('2026-12-10 01:00 Europe/Madrid'), '2026-12-10 03:00 Europe/Madrid'::timestamptz,
  'pasada la medianoche, a las 3 de esa misma noche');
select is(private.sede_cierre_por_defecto('2026-12-10 02:50 Europe/Madrid'), '2026-12-10 20:50 Europe/Madrid'::timestamptz,
  'a las 2:50 ya no vale las 3: la noche siguiente, con el tope de 18 horas');
select is(private.sede_cierre_por_defecto('2026-12-10 10:00 Europe/Madrid'), '2026-12-11 03:00 Europe/Madrid'::timestamptz,
  'por la mañana, a las 3 de la noche que viene');

select * from finish();
rollback;
