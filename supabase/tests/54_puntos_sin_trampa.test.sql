-- Pruebas de la migración 65: la trampa de puntos de los grupos. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Cabo Mayor (c…02) pasa a ser un grupo: 21 lo lleva, 22 y 23 son miembros.
update public.clubes set tipo = 'grupo' where id = 'c0000000-0000-4000-8000-000000000002';
-- El miembro 22 propone una salida «para ahora» (nace oficial) y se apunta solo él.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, oficial, creado_en, fecha_puesta_en, con_organizador) values
  ('3d000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', 'Café exprés', now() - interval '1 hour', 'Bar', '10000000-0000-4000-8000-000000000022', true, now() - interval '2 hours', now() - interval '2 hours', false),
  ('3d000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'Con un día de aviso', now() - interval '1 hour', 'Bar', '10000000-0000-4000-8000-000000000022', true, now() - interval '2 days', now() - interval '2 days', false),
  ('3d000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000002', 'De quien lo lleva', now() - interval '1 hour', 'Bar', '10000000-0000-4000-8000-000000000021', true, now() - interval '2 hours', now() - interval '2 hours', true);
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('3d000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000022', 'c0000000-0000-4000-8000-000000000002');
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000022');
select lives_ok($$select public.pasar_lista('3d000000-0000-4000-8000-000000000001',
  array['10000000-0000-4000-8000-000000000021','10000000-0000-4000-8000-000000000022','10000000-0000-4000-8000-000000000023']::uuid[])$$,
  'el miembro pasa lista de la suya');
reset role;
select is((select count(*)::int from public.asistencias where salida_id = '3d000000-0000-4000-8000-000000000001'), 1,
  'pero no añade a quien no estaba apuntado');
select is(private.salida_cuenta('3d000000-0000-4000-8000-000000000001'), false, 'la improvisada de un miembro no da puntos');
select is(private.salida_cuenta('3d000000-0000-4000-8000-000000000002'), true, 'la propuesta con un día de antelación sí');
select is(private.salida_cuenta('3d000000-0000-4000-8000-000000000003'), true, 'y la de quien organiza, también aunque sea para hoy');

-- Quien lo lleva sí añade a quien vino sin apuntarse.
select tests.como('10000000-0000-4000-8000-000000000021');
select is(public.pasar_lista('3d000000-0000-4000-8000-000000000003',
  array['10000000-0000-4000-8000-000000000021','10000000-0000-4000-8000-000000000023']::uuid[]), 2, 'quien organiza añade a quien vino');

-- Migración 69: si el grupo pasa a ser club, la improvisada del miembro pasa a ruta libre y sigue sin puntuar.
reset role;
update public.clubes set tipo = 'club' where id = 'c0000000-0000-4000-8000-000000000002';
select is((select oficial from public.salidas where id = '3d000000-0000-4000-8000-000000000001'), false, 'al pasar a club, la improvisada del miembro queda como ruta libre');
select is(private.salida_cuenta('3d000000-0000-4000-8000-000000000001'), false, 'y sigue sin dar puntos');
select is((select count(*)::int from public.salidas where id in ('3d000000-0000-4000-8000-000000000002', '3d000000-0000-4000-8000-000000000003') and oficial), 2,
  'las otras dos siguen siendo oficiales');

select * from finish();
rollback;
