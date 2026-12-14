-- Pruebas de las migraciones 104 y 151: el tope del taller. Con 11 en plantilla (Sole Social incluida) cabe uno más; con 12, nadie.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

create schema tests;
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

select is((select count(*)::int from public.taller_agentes where activo), 11, 'empiezan 11 en plantilla (con Sole Social, migración 151)');

select lives_ok($$select public.taller_contratar('pregones', 'Paco Pregones', 'El de captar clubes', '#f4a261', 'Sale a buscar clubes y prepara el estreno.', 'Hace falta alguien que traiga clubes')$$,
  'con 11 en plantilla cabe un duodécimo');
select is((select count(*)::int from public.taller_agentes where activo), 12, 'ya son 12');

select is(tests.error_de($$select public.taller_contratar('otro', 'Otro', 'Otro', null, 'Algo', 'Porque sí, para probar')$$), 'JAU099',
  'con 12 el taller está lleno');
select lives_ok($$select public.taller_contratar('pregones', 'Paco Pregones', 'El de captar clubes', '#f4a261', 'Sale a buscar clubes.', 'Se le vuelve a contratar con otro encargo')$$,
  'volver a contratar a quien ya está no cuenta dos veces');
select is((select count(*)::int from public.taller_agentes where activo), 12, 'siguen siendo 12');

select * from finish();
rollback;
