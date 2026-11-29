-- Pruebas de la migración 76: un club desactivado dice que lo está, y nada más. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

update public.clubes set activo = false where id = 'c0000000-0000-4000-8000-000000000002';
set local role anon;
select is((select nombre from public.club_desactivado('ejemplo-norte')), 'Moto Club Cabo Mayor', 'sin sesión se sabe que el club está desactivado');
select is((select count(*)::int from public.club_desactivado('demo')), 0, 'de un club activo no dice nada');
select is((select count(*)::int from public.club_desactivado('no-existe')), 0, 'ni de uno que no existe');
reset role;

select * from finish();
rollback;
