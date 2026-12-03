-- Pruebas de la migración 104: la undécima mesa del taller. Con 10 en plantilla cabe uno más; con 11, nadie.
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

select is((select count(*)::int from public.taller_agentes where activo), 10, 'empiezan 10 en plantilla');

select lives_ok($$select public.taller_contratar('pregones', 'Paco Pregones', 'El de captar clubes', '#f4a261', 'Sale a buscar clubes y prepara el estreno.', 'Hace falta alguien que traiga clubes')$$,
  'con 10 en plantilla cabe un undécimo');
select is((select count(*)::int from public.taller_agentes where activo), 11, 'ya son 11');

select is(tests.error_de($$select public.taller_contratar('otro', 'Otro', 'Otro', null, 'Algo', 'Porque sí, para probar')$$), 'JAU099',
  'con 11 el taller está lleno');
select lives_ok($$select public.taller_contratar('pregones', 'Paco Pregones', 'El de captar clubes', '#f4a261', 'Sale a buscar clubes.', 'Se le vuelve a contratar con otro encargo')$$,
  'volver a contratar a quien ya está no cuenta dos veces');
select is((select count(*)::int from public.taller_agentes where activo), 11, 'siguen siendo 11');

select * from finish();
rollback;
