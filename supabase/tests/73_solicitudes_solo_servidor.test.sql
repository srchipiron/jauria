-- Pruebas de la migración 88: «Quiero unirme» y peticiones de alta solo por el servidor. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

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

select * from finish();
rollback;
