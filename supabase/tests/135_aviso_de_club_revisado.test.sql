-- Pruebas de la migración 152: al dar por bueno un club nuevo, su chat recibe el mensaje del equipo. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into public.clubes (id, slug, nombre, tipo, privado, revisado)
values ('4a152000-0000-4000-8000-000000000001', 'los-del-faro-152', 'Los del Faro', 'grupo', true, false);

select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-4000-8000-000000000099', 'role', 'authenticated', 'aal', 'aal2')::text, true);
set local role authenticated;
select public.admin_revisar_club('4a152000-0000-4000-8000-000000000001', true);
-- Otra vez (un doble toque): no se repite el mensaje.
-- (`exigir_admin` borra la sesión al entrar: se vuelve a poner.)
select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-4000-8000-000000000099', 'role', 'authenticated', 'aal', 'aal2')::text, true);
select public.admin_revisar_club('4a152000-0000-4000-8000-000000000001', true);
reset role;

select ok((select revisado and not privado from public.clubes where id = '4a152000-0000-4000-8000-000000000001'), 'queda revisado y público');
select is((select count(*)::int from public.chat_mensajes where club_id = '4a152000-0000-4000-8000-000000000001'), 1, 'un solo mensaje, aunque se pulse dos veces');
select is((select autor_id || ' ' || canal from public.chat_mensajes where club_id = '4a152000-0000-4000-8000-000000000001'),
  '10000000-0000-4000-8000-000000000099 general', 'lo escribe quien lo revisa, en el chat de todos');
select ok((select texto like '%Los del Faro%el grupo sale en Jauría%' from public.chat_mensajes where club_id = '4a152000-0000-4000-8000-000000000001'),
  'con su nombre y sus palabras (grupo)');

select * from finish();
rollback;
