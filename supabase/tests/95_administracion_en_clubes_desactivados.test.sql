-- Pruebas de la migración 111: la administración entra en los clubes desactivados; su gente, no.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Moto Club Cabo Mayor, apagado.
update public.clubes set activo = false where id = 'c0000000-0000-4000-8000-000000000002';

-- Su presidente ya no lo ve ni puede tocar nada.
select tests.como('10000000-0000-4000-8000-000000000021');
select is((select count(*)::int from public.clubes where id = 'c0000000-0000-4000-8000-000000000002'), 0, 'su gente no ve el club desactivado');
select ok(not private.puede('noticias.publicar', 'c0000000-0000-4000-8000-000000000002'), 'ni publica en él');

-- La administración (con el código del móvil) sí.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is((select count(*)::int from public.clubes where id = 'c0000000-0000-4000-8000-000000000002'), 1, 'la administración lo ve');
select ok(private.puede('noticias.publicar', 'c0000000-0000-4000-8000-000000000002'), 'y puede arreglarlo');
select ok('c0000000-0000-4000-8000-000000000002'::uuid = any (private.clubes_con('salidas.organizar')), 'sus salidas también');
select ok(not ('c0000000-0000-4000-8000-000000000002'::uuid = any (private.clubes_con('salidas.apuntarse'))), 'pero no se apunta a ellas');

select * from finish();
rollback;
