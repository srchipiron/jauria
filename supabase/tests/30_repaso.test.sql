-- Pruebas de la migración 40 (repaso general): claves ajenas con índice y el recuento de varias encuestas de una vez.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select is_empty(
  $$
    select c.conrelid::regclass::text || '.' || a.attname
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f'
      and c.connamespace = 'public'::regnamespace
      and c.conrelid::regclass::text not in ('permisos_rol', 'permisos_miembro', 'ajustes_manada')
      and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])
  $$,
  'Todas las claves ajenas tienen índice (salvo permisos_rol, permisos_miembro y ajustes_manada)'
);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Viento Sur (c…01): socios 06 y 07. Cabo Mayor (c…02): presidenta 21.
insert into public.encuestas (id, club_id, pregunta, opciones) values
  ('e0000000-0000-4000-8000-000000000041', 'c0000000-0000-4000-8000-000000000001', '¿Dónde comemos?', array['Venta', 'Asador', 'Bocadillo']),
  ('e0000000-0000-4000-8000-000000000042', 'c0000000-0000-4000-8000-000000000001', '¿A qué hora?', array['8:00', '9:00']);

select tests.como('10000000-0000-4000-8000-000000000007');
select public.votar_encuesta('e0000000-0000-4000-8000-000000000041', array[2]);
select tests.como('10000000-0000-4000-8000-000000000006');
select public.votar_encuesta('e0000000-0000-4000-8000-000000000041', array[2]);
select public.votar_encuesta('e0000000-0000-4000-8000-000000000042', array[1]);

select is(
  (select count(*)::int from public.resultados_encuestas(array['e0000000-0000-4000-8000-000000000041', 'e0000000-0000-4000-8000-000000000042']::uuid[])),
  5, 'trae una fila por opción de cada encuesta'
);
select results_eq(
  $$ select opcion, votos, mio, votantes from public.resultados_encuestas(array['e0000000-0000-4000-8000-000000000041']::uuid[]) order by opcion $$,
  $$ select opcion, votos, mio, votantes from public.resultados_encuesta('e0000000-0000-4000-8000-000000000041') order by opcion $$,
  'cuenta lo mismo que la de una sola encuesta'
);
select is(
  (select votos from public.resultados_encuestas(array['e0000000-0000-4000-8000-000000000041']::uuid[]) where opcion = 2),
  2, 'dos votos a la segunda opción'
);

select tests.como('10000000-0000-4000-8000-000000000021');
select is_empty(
  $$ select 1 from public.resultados_encuestas(array['e0000000-0000-4000-8000-000000000041']::uuid[]) $$,
  'alguien de otro club no ve el recuento'
);

select * from finish();
rollback;
