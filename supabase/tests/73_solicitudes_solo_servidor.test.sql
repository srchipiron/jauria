-- Pruebas de la migración 88: «Quiero unirme» y peticiones de alta solo por el servidor. Uso: npm run test:db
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
grant execute on all functions in schema tests to anon, authenticated;

-- Un socio del segundo club intenta mandar «Quiero unirme» a Viento Sur por la API, sin pasar por la pantalla.
select tests.como('10000000-0000-4000-8000-000000000022');
select throws_ok(
  $$insert into public.solicitudes (club_id, nombre, email) values ('c0000000-0000-4000-8000-000000000001', 'Spam', 'spam@ejemplo.test')$$,
  '42501', null, 'una cuenta cualquiera no manda «Quiero unirme» por la API');
select throws_ok(
  $$insert into public.peticiones_alta (tipo, nombre_club, contacto_nombre, contacto_email) values ('club', 'Spam', 'Spam', 'spam@ejemplo.test')$$,
  '42501', null, 'ni una petición de alta');
reset role;

-- El simpatizante de Viento Sur sí pide ser socio, a su nombre.
select tests.como('10000000-0000-4000-8000-000000000012');
select lives_ok(
  $$insert into public.solicitudes (club_id, usuario_id, nombre, email) values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000012', 'Pepe', 'simpatizante@demo.test')$$,
  'el simpatizante pide ser socio con su cuenta');
reset role;

-- El servidor (clave de servicio) sigue guardando «Quiero unirme».
set local role service_role;
select lives_ok(
  $$insert into public.solicitudes (club_id, nombre, email) values ('c0000000-0000-4000-8000-000000000001', 'Alguien', 'alguien@ejemplo.test')$$,
  'el servidor guarda «Quiero unirme»');
reset role;

-- Lucía (junta) no le cambia el cargo a Andrés (junta), ni se pone «Presidenta» a sí misma.
select tests.como('10000000-0000-4000-8000-000000000002');
select throws_ok(
  $$update public.miembros set cargo = 'Hacker' where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000003'$$,
  'P0001', null, 'la junta no cambia el cargo de otro de la junta');
select throws_ok(
  $$update public.miembros set cargo = 'Presidenta' where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000002'$$,
  'P0001', null, 'ni el suyo');
reset role;

-- El presidente sí.
select tests.como('10000000-0000-4000-8000-000000000001');
select lives_ok(
  $$update public.miembros set cargo = 'Tesorera' where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000003'$$,
  'quien administra el club cambia el cargo');
reset role;

-- La limpieza de cada noche borra una solicitud aceptada de hace meses aunque su invitación ya se usara.
insert into public.solicitudes (id, club_id, nombre, email, estado, creado_en)
  values ('5e000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Vieja', 'vieja@ejemplo.test', 'aceptada', now() - interval '200 days');
insert into public.invitaciones (club_id, nombre, rol, solicitud_id)
  values ('c0000000-0000-4000-8000-000000000001', 'Vieja', 'aspirante', '5e000000-0000-4000-8000-000000000001');
update public.invitaciones set estado = 'anulada' where solicitud_id = '5e000000-0000-4000-8000-000000000001';
select lives_ok(
  $$delete from public.solicitudes where estado <> 'pendiente' and creado_en < now() - interval '90 days' and not (estado = 'aceptada' and traido_por is not null)$$,
  'la limpieza de solicitudes viejas no se atasca con una invitación cerrada');

select * from finish();
rollback;
