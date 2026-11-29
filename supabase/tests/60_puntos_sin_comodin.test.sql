-- Pruebas de la migración 73: salida comodín, Liga y meta de km, y creador que se va. Uso: npm run test:db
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

-- Cabo Mayor (c…02) pasa a ser un grupo en la liga: 21 lo lleva, 22 y 23 son miembros.
update public.clubes set tipo = 'grupo', en_liga = true where id = 'c0000000-0000-4000-8000-000000000002';

-- 1. El miembro 22 propone una salida para dentro de tres días (nace oficial, pero no la creó quien organiza).
select tests.como('10000000-0000-4000-8000-000000000022');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro)
values ('3e000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', 'Comodín', now() + interval '3 days', 'Bar');
reset role;
select is((select con_organizador from public.salidas where id = '3e000000-0000-4000-8000-000000000001'), false,
  'la salida de un miembro queda apuntada como «sin quien organiza»');
-- Hace como si se hubiera creado hace tres días.
set local session_replication_role = replica;
update public.salidas set creado_en = now() - interval '3 days', fecha_puesta_en = now() - interval '3 days'
 where id = '3e000000-0000-4000-8000-000000000001';
set local session_replication_role = origin;
select is(private.salida_cuenta('3e000000-0000-4000-8000-000000000001'), true, 'con la fecha puesta con días de antelación, cuenta');

-- El miembro le cambia la fecha a «dentro de diez minutos».
select tests.como('10000000-0000-4000-8000-000000000022');
update public.salidas set fecha = now() + interval '10 minutes' where id = '3e000000-0000-4000-8000-000000000001';
reset role;
select ok((select fecha_puesta_en > now() - interval '1 minute' from public.salidas where id = '3e000000-0000-4000-8000-000000000001'),
  'cambiar la fecha vuelve a poner su sello');
select is(private.salida_cuenta('3e000000-0000-4000-8000-000000000001'), false, 'y la salida comodín deja de dar puntos');

-- 2. La celebra con ruta: ni la Liga ni la meta del grupo la suman.
set local session_replication_role = replica;
update public.salidas set fecha = now() - interval '1 hour', ruta_km = 150 where id = '3e000000-0000-4000-8000-000000000001';
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('3e000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000002'),
  ('3e000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000022', 'c0000000-0000-4000-8000-000000000002'),
  ('3e000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000023', 'c0000000-0000-4000-8000-000000000002') on conflict do nothing;
set local session_replication_role = origin;
select is((select count(*)::int from public.liga_clubes() where slug = 'ejemplo-norte'), 0, 'la Liga no suma los km de la salida comodín');
select tests.como('10000000-0000-4000-8000-000000000021');
select is((select km from public.km_del_club('c0000000-0000-4000-8000-000000000002', extract(year from now() at time zone 'Europe/Madrid')::int)), 0::bigint,
  'ni la meta de km del grupo');
reset role;

-- 3. Si quien la creó se borra la cuenta, sigue sin contar.
set local session_replication_role = replica;
update public.salidas set creado_por = null where id = '3e000000-0000-4000-8000-000000000001';
set local session_replication_role = origin;
select is(private.salida_cuenta('3e000000-0000-4000-8000-000000000001'), false, 'aunque quien la creó ya no exista');

-- 4. La de quien organiza, para hoy, cuenta; y sigue contando aunque deje de organizar.
select tests.como('10000000-0000-4000-8000-000000000021');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro)
values ('3e000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'De quien lo lleva', now() + interval '10 minutes', 'Bar');
reset role;
select is(private.salida_cuenta('3e000000-0000-4000-8000-000000000002'), true, 'la de quien organiza cuenta aunque sea para hoy');
delete from public.permisos_rol where club_id = 'c0000000-0000-4000-8000-000000000002' and permiso = 'salidas.organizar';
select is(private.salida_cuenta('3e000000-0000-4000-8000-000000000002'), true, 'y sigue contando aunque luego deje de organizar');

select * from finish();
rollback;
