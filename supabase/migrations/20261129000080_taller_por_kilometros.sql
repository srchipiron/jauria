-- «Mi taller» por kilómetros (29/11/2026, de las mejoras propuestas por la auditoría):
--   · una fecha que vence puede vencer también a ciertos km («Revisión: en junio o a los 38.000 km, lo que llegue
--     antes») y repetirse cada tantos km (al renovarla, salta sola);
--   · un apunte rápido de solo kilómetros («Kilómetros de hoy») para que la app sepa cuántos lleva la moto.
-- Sigue siendo privado del todo: las mismas reglas de la migración 68.

alter table public.taller_fechas
  add column vence_km int check (vence_km between 1 and 2000000),
  add column cada_km int check (cada_km between 100 and 200000);
grant insert (vence_km, cada_km), update (vence_km, cada_km) on public.taller_fechas to authenticated;

alter table public.taller_apuntes drop constraint taller_apuntes_clase_check;
alter table public.taller_apuntes add constraint taller_apuntes_clase_check
  check (clase in ('aceite', 'ruedas', 'frenos', 'transmision', 'revision', 'itv', 'bateria', 'otro', 'km'));
-- Un apunte de kilómetros sin kilómetros no dice nada.
alter table public.taller_apuntes add constraint taller_apuntes_km_con_km check (clase <> 'km' or km is not null);
