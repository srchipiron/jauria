-- Pruebas de la migración 41: añadir opciones a una encuesta. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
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
grant execute on function tests.error_de(text) to authenticated;

-- Viento Sur (c…01): junta 02 (secretaria), socios 06 y 07.
insert into public.encuestas (id, club_id, pregunta, opciones, creada_por) values
  ('e0000000-0000-4000-8000-000000000051', 'c0000000-0000-4000-8000-000000000001', '¿Dónde comemos?', array['Venta', 'Asador'], '10000000-0000-4000-8000-000000000002'),
  ('e0000000-0000-4000-8000-000000000052', 'c0000000-0000-4000-8000-000000000001', '¿Ya pasó?', array['Sí', 'No'], '10000000-0000-4000-8000-000000000002');
update public.encuestas set cierra_en = now() - interval '1 hour' where id = 'e0000000-0000-4000-8000-000000000052';

select tests.como('10000000-0000-4000-8000-000000000006');
select public.votar_encuesta('e0000000-0000-4000-8000-000000000051', array[2]);
select is(tests.error_de($$select public.anadir_opcion_encuesta('e0000000-0000-4000-8000-000000000051', 'Bocadillo')$$),
          'JAU107', 'un socio que no la creó no añade opciones');

select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$select public.anadir_opcion_encuesta('e0000000-0000-4000-8000-000000000051', 'Bocadillo')$$),
          null, 'quien la creó añade una opción');
select is((select opciones from public.encuestas where id = 'e0000000-0000-4000-8000-000000000051'),
          array['Venta', 'Asador', 'Bocadillo'], 'va al final');
select is((select votos from public.resultados_encuesta('e0000000-0000-4000-8000-000000000051') where opcion = 2),
          1, 'el voto que había sigue en su opción');
select is(tests.error_de($$select public.anadir_opcion_encuesta('e0000000-0000-4000-8000-000000000051', ' asador ')$$),
          'JAU106', 'no se repite una opción (sin mirar mayúsculas ni espacios)');
select is(tests.error_de($$select public.anadir_opcion_encuesta('e0000000-0000-4000-8000-000000000051', '  ')$$),
          'JAU101', 'una opción vacía no vale');
select is(tests.error_de($$update public.encuestas set opciones = array['Asador', 'Venta', 'Bocadillo'] where id = 'e0000000-0000-4000-8000-000000000051'$$),
          'JAU105', 'las que había no se cambian de sitio');
select is(tests.error_de($$select public.anadir_opcion_encuesta('e0000000-0000-4000-8000-000000000052', 'Quizá')$$),
          'JAU100', 'a una encuesta cerrada no se le añade nada');
select is(tests.error_de($$select public.anadir_opcion_encuesta('e0000000-0000-4000-8000-000000000051', 'Opción ' || o) from generate_series(4, 13) o$$),
          'JAU106', 'como mucho 12 opciones');

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$select public.votar_encuesta('e0000000-0000-4000-8000-000000000051', array[3])$$),
          null, 'se puede votar la opción nueva');

select * from finish();
rollback;
