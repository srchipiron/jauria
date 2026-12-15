-- Pruebas de la migración 161: el muro de pegatinas. El club pone la suya, no se ve hasta que la administración la
-- acepta, y nadie más la toca. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Dos imágenes ya subidas al club de Viento Sur y una del otro club.
set local session_replication_role = replica;
insert into public.imagenes (ruta) values
  ('c0000000-0000-4000-8000-000000000001/peg-1.webp'),
  ('c0000000-0000-4000-8000-000000000001/peg-2.webp'),
  ('c0000000-0000-4000-8000-000000000002/peg-norte.webp');
set local session_replication_role = origin;

-- Un socio (…06) no puede ponerla.
select tests.como('10000000-0000-4000-8000-000000000006');
select throws_ok($$select public.poner_pegatina('c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001/peg-1.webp')$$,
  'P0001', null, 'un socio no pone la pegatina');
reset role;

-- El presidente (…01) no puede usar una imagen de otro club.
select tests.como('10000000-0000-4000-8000-000000000001');
select throws_ok($$select public.poner_pegatina('c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002/peg-norte.webp')$$,
  'P0001', null, 'la imagen tiene que ser del club');
select is(public.poner_pegatina('c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001/peg-1.webp'),
  null, 'la pone el presidente (no había otra)');
select is((select estado from public.pegatinas where club_id = 'c0000000-0000-4000-8000-000000000001'), 'pendiente', 'la ve y está pendiente');
-- No puede darla por aceptada él mismo.
select throws_ok($$update public.pegatinas set estado = 'aceptada'$$, '42501', null, 'el club no la acepta a mano');
select throws_ok($$select public.admin_revisar_pegatina('c0000000-0000-4000-8000-000000000001', true)$$,
  'P0001', null, 'ni por la función de la administración');
reset role;

-- Pendiente: no sale en el muro.
set local role anon;
select is((select count(*)::int from public.muro_de_pegatinas() where slug = 'demo'), 0, 'pendiente no sale en el muro');
select throws_ok($$select * from public.pegatinas$$, '42501', null, 'sin sesión no se lee la tabla');
reset role;

-- Otro club no la ve.
select tests.como('10000000-0000-4000-8000-000000000021');
select is((select count(*)::int from public.pegatinas where club_id = 'c0000000-0000-4000-8000-000000000001'), 0, 'otro club no la ve');
reset role;

-- La administración la acepta (dos veces: un doble toque).
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select lives_ok($$select public.admin_revisar_pegatina('c0000000-0000-4000-8000-000000000001', true)$$, 'la administración la acepta');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_revisar_pegatina('c0000000-0000-4000-8000-000000000001', true);
reset role;
select is((select count(*)::int from public.chat_mensajes where club_id = 'c0000000-0000-4000-8000-000000000001'
  and texto like '%muro de pegatinas%'), 1, 'un solo mensaje del equipo en su chat');

set local role anon;
select is((select ruta from public.muro_de_pegatinas() where slug = 'demo'),
  'c0000000-0000-4000-8000-000000000001/peg-1.webp', 'aceptada: sale en el muro, también sin sesión');
reset role;

-- Si suben otra, vuelve a pendiente y devuelve la anterior para borrarla.
select tests.como('10000000-0000-4000-8000-000000000001');
select is(public.poner_pegatina('c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001/peg-2.webp'),
  'c0000000-0000-4000-8000-000000000001/peg-1.webp', 'cambiarla devuelve la anterior');
reset role;
select is((select estado from public.pegatinas where club_id = 'c0000000-0000-4000-8000-000000000001'), 'pendiente', 'la nueva vuelve a esperar');

-- Rechazada, con su motivo.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_revisar_pegatina('c0000000-0000-4000-8000-000000000001', false, 'Se ve muy borrosa');
reset role;
select is((select estado || ': ' || motivo from public.pegatinas where club_id = 'c0000000-0000-4000-8000-000000000001'),
  'rechazada: Se ve muy borrosa', 'rechazada, con el motivo para el club');

-- El club la quita.
select tests.como('10000000-0000-4000-8000-000000000001');
select is(public.quitar_pegatina('c0000000-0000-4000-8000-000000000001'), 'c0000000-0000-4000-8000-000000000001/peg-2.webp', 'quitarla devuelve su imagen');
reset role;

select * from finish();
rollback;
