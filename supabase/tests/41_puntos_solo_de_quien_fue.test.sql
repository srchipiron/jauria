-- Pruebas de la migración 51: el reto «Vota la moto del día» solo cuenta votos de quien fue a quien fue. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

-- El reto «votar» sale unos meses sí y otros no (3 de 5 cada mes): si este mes no toca, la prueba se da por buena.
create temporary table este_mes as
  select to_char(now() at time zone 'Europe/Madrid', 'YYYY-MM') as mes,
         exists (select 1 from private.retos_del_mes(to_char(now() at time zone 'Europe/Madrid', 'YYYY-MM')) r where r.codigo = 'votar') as hay_reto;

-- Elena (06) vota la moto de El Presi (01) en el desayuno de hace 9 días (salida 21 de los datos de ejemplo; fueron los dos).
insert into public.votos_moto_del_dia (salida_id, votante_id, elegido_id)
values ('30000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001');

select case when (select hay_reto from este_mes) then
  is((select n from private.progreso_retos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')
      where codigo = 'votar' and mes = (select mes from este_mes)), 1, 'votar a quien fue cuenta para el reto')
  else pass('este mes no hay reto de votar') end;

-- Al pasar lista resulta que El Presi no fue: el voto ya no cuenta para el reto.
update public.asistencias set fue = false
where salida_id = '30000000-0000-4000-8000-000000000021' and usuario_id = '10000000-0000-4000-8000-000000000001';

select case when (select hay_reto from este_mes) then
  is(coalesce((select n from private.progreso_retos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')
               where codigo = 'votar' and mes = (select mes from este_mes)), 0), 0, 'votar a quien no fue no cuenta para el reto')
  else pass('este mes no hay reto de votar') end;

select * from finish();
