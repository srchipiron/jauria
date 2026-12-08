-- Pruebas de la migración 130: a quien lleva una salida que hay que abrir le sale el aviso «sin_punto» si faltan menos
-- de 36 horas y no tiene el punto en el mapa; se va al ponerlo, y no sale a otros ni a salidas lejanas.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Dos salidas de Elena (…06) en demo: una mañana sin punto y otra dentro de cinco días sin punto.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, oficial, creado_en, fecha_puesta_en,
                            con_organizador, abrir_obligatorio, estado)
values ('3f100000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Mañana sin punto', now() + interval '20 hours',
        'Gasolinera', '10000000-0000-4000-8000-000000000006', false, now() - interval '2 days', now() - interval '2 days', true, true, 'programada'),
       ('3f100000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Lejos sin punto', now() + interval '5 days',
        'Gasolinera', '10000000-0000-4000-8000-000000000006', false, now() - interval '2 days', now() - interval '2 days', true, true, 'programada');
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select array_agg(ref::text) from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'sin_punto'),
  array['3f100000-0000-4000-8000-000000000001'], 'a quien la lleva le sale solo la de mañana');
reset role;

select tests.como('10000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'sin_punto'), 0,
  'a los demás no les sale');
reset role;

update public.salidas set encuentro_lat = 36.84, encuentro_lon = -2.46 where id = '3f100000-0000-4000-8000-000000000001';
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'sin_punto'), 0,
  'al poner el punto se va');
reset role;

-- `abrir_obligatorio` no lo quita nadie desde la app: aquí, como sistema.
set local session_replication_role = replica;
update public.salidas set encuentro_lat = null, encuentro_lon = null, abrir_obligatorio = false where id = '3f100000-0000-4000-8000-000000000001';
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'sin_punto'), 0,
  'si no hay que abrirla, no sale');
reset role;

set local session_replication_role = replica;
update public.salidas set abrir_obligatorio = true, estado = 'cancelada', cancelada_en = now() where id = '3f100000-0000-4000-8000-000000000001';
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'sin_punto'), 0,
  'una cancelada tampoco');
reset role;

select * from finish();
rollback;
