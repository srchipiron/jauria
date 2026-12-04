-- Pruebas de la migración 105: la clasificación de toda Jauría no nombra los clubes privados.
-- Uso: npm run test:db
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
create function tests.dia(p_dia int) returns timestamptz language sql as $$
  select make_timestamptz(extract(year from now())::int - 1, 7, p_dia, 10, 0, 0, 'Europe/Madrid')
$$;

set local session_replication_role = replica;
update public.miembros set alta_en = '2000-01-01' where club_id = 'c0000000-0000-4000-8000-000000000001';
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, creado_en, ruta_km, estado)
values ('3e000000-0000-4000-8000-000000000099', 'c0000000-0000-4000-8000-000000000001', 'Ruta', tests.dia(1), 'Bar', true, true,
        tests.dia(1) - interval '5 days', tests.dia(1) - interval '5 days', 50, 'programada');
insert into public.asistencias (salida_id, usuario_id, club_id)
select '3e000000-0000-4000-8000-000000000099', ('10000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
       'c0000000-0000-4000-8000-000000000001' from generate_series(6, 9) n;
insert into public.llegadas (salida_id, usuario_id, club_id, llegado_en)
select '3e000000-0000-4000-8000-000000000099', ('10000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
       'c0000000-0000-4000-8000-000000000001', tests.dia(1) from generate_series(6, 9) n;
update public.perfiles set en_jauria = true where id = '10000000-0000-4000-8000-000000000006';
update public.clubes set privado = true where id = 'c0000000-0000-4000-8000-000000000001';
set local session_replication_role = origin;

-- Desde otro club (presidenta de Cabo Mayor).
select tests.como('10000000-0000-4000-8000-000000000021');
create temp table fuera as select * from public.clasificacion_jauria(extract(year from now())::int - 1);
reset role;
-- Desde el mismo club (el 7).
select tests.como('10000000-0000-4000-8000-000000000007');
create temp table dentro as select * from public.clasificacion_jauria(extract(year from now())::int - 1) where not soy_yo;
reset role;

select is((select count(*)::int from fuera), 1, 'quien sale en Jauría desde un club privado sigue saliendo');
select ok((select club is null and club_slug is null and color is null from fuera), 'pero sin el nombre, la dirección ni el color del club');
select is((select club from dentro), 'Motoclub Viento Sur', 'los de su club sí lo ven con su club');

update public.clubes set privado = false where id = 'c0000000-0000-4000-8000-000000000001';
select tests.como('10000000-0000-4000-8000-000000000021');
select is((select club from public.clasificacion_jauria(extract(year from now())::int - 1)), 'Motoclub Viento Sur', 'un club que no es privado se nombra como siempre');
reset role;

select * from finish();
rollback;
