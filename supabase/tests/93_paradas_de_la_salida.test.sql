-- Pruebas de la migración 109: paradas de una salida (desayuno, café, repostaje, comida) con km y minutos.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.pista_de(p_sql text) returns text language plpgsql as $$
declare v_pista text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_pista = pg_exception_hint;
  return v_pista;
end
$$;
grant execute on all functions in schema tests to anon, authenticated;

select has_column('public', 'salidas', 'paradas', 'las salidas tienen paradas');
select is((select paradas from public.salidas where id = '30000000-0000-4000-8000-000000000001'), '[]'::jsonb, 'sin paradas, la lista está vacía');

-- El presidente de Viento Sur pone un desayuno y la comida en una salida de su club.
select tests.como('10000000-0000-4000-8000-000000000001');
select lives_ok(
  $$update public.salidas set paradas = '[{"tipo":"desayuno","km":40,"minutos":45,"sitio":"Venta El Puerto"},{"tipo":"comida","km":150,"minutos":90,"sitio":null}]'
    where id = '30000000-0000-4000-8000-000000000001'$$,
  'quien organiza guarda un desayuno y una comida');
select is((select jsonb_array_length(paradas) from public.salidas where id = '30000000-0000-4000-8000-000000000001'), 2, 'se guardan las dos');

select is(tests.pista_de($$update public.salidas set paradas = '[{"tipo":"siesta","km":10,"minutos":30}]' where id = '30000000-0000-4000-8000-000000000001'$$),
  'JAU116', 'un tipo que no existe no vale');
select is(tests.pista_de($$update public.salidas set paradas = '[{"tipo":"cafe","km":10,"minutos":600}]' where id = '30000000-0000-4000-8000-000000000001'$$),
  'JAU116', 'una parada de 10 horas no vale');
select is(tests.pista_de($$update public.salidas set paradas = '[{"tipo":"cafe","km":1,"minutos":10},{"tipo":"cafe","km":2,"minutos":10},{"tipo":"cafe","km":3,"minutos":10},{"tipo":"cafe","km":4,"minutos":10},{"tipo":"cafe","km":5,"minutos":10}]' where id = '30000000-0000-4000-8000-000000000001'$$),
  'JAU116', 'más de 4 paradas no vale');
select is(tests.pista_de($$update public.salidas set paradas = '[{"tipo":"cafe","km":10,"minutos":20,"precio":"gratis"}]' where id = '30000000-0000-4000-8000-000000000001'$$),
  'JAU116', 'con datos de más no vale');

select * from finish();
rollback;
