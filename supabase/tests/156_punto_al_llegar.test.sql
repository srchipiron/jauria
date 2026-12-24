-- Pruebas de la migración 174: el punto de encuentro que faltaba lo pone quien creó la salida al llegar.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.error_de(p_sql text) returns text language plpgsql as $$
declare
  v_pista text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_pista = pg_exception_hint;
  return case when v_pista like 'JAU%' then v_pista else sqlstate end;
end
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- 04: Marta, jefa de ruta de Viento Sur (las crea). 07 y 08: socios.
select tests.como('10000000-0000-4000-8000-000000000004');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro) values
  ('3f100000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Sin punto', now() + interval '2 days', 'Gasolinera'),
  ('3f100000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Sin punto y tarde', now() + interval '9 days', 'Gasolinera'),
  ('3f100000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'Pasada de hora', now() + interval '16 days', 'Gasolinera'),
  ('3f100000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001', 'Para poner el punto antes', now() + interval '23 days', 'Gasolinera');

-- Poner el punto antes de la salida no es un cambio; moverlo, sí.
update public.salidas set encuentro_lat = 36.8, encuentro_lon = -2.4 where id = '3f100000-0000-4000-8000-000000000004';
select is((select cambiada_en from public.salidas where id = '3f100000-0000-4000-8000-000000000004'), null, 'poner el punto que faltaba no avisa de cambio');
update public.salidas set encuentro_lat = 36.9 where id = '3f100000-0000-4000-8000-000000000004';
select isnt((select cambiada_en from public.salidas where id = '3f100000-0000-4000-8000-000000000004'), null, 'moverlo, sí');

select is(tests.error_de($$select public.estoy_aqui('3f100000-0000-4000-8000-000000000001', 36.8, -2.4)$$), 'JAU083', 'dos días antes todavía no');

reset role;
select set_config('request.jwt.claims', '', true);
set local session_replication_role = replica;
insert into public.asistencias (salida_id, usuario_id, club_id)
select s, u, 'c0000000-0000-4000-8000-000000000001'
from unnest(array['3f100000-0000-4000-8000-000000000001', '3f100000-0000-4000-8000-000000000002']::uuid[]) s,
     unnest(array['10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000008']::uuid[]) u
on conflict do nothing;
update public.salidas set fecha = now() + interval '30 minutes' where id = '3f100000-0000-4000-8000-000000000001';
set local session_replication_role = origin;

-- Antes de la hora: primero quien la creó.
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$select public.estoy_aqui('3f100000-0000-4000-8000-000000000001', 36.8, -2.4)$$), 'JAU082', 'quien solo va no pone el punto');
select is((select encuentro_lat from public.salidas where id = '3f100000-0000-4000-8000-000000000001'), null, 'y la salida sigue sin él');
select tests.como('10000000-0000-4000-8000-000000000004');
select is(public.estoy_aqui('3f100000-0000-4000-8000-000000000001', 36.8, -2.4), 0, 'quien la creó marca su llegada');
select is((select array[encuentro_lat, encuentro_lon]::numeric[] from public.salidas where id = '3f100000-0000-4000-8000-000000000001'), array[36.8, -2.4]::numeric[],
  'y ese sitio queda como punto de encuentro');
select is((select donde from public.llegadas where salida_id = '3f100000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000004'), 'encuentro', 'con la ruta abierta');
select is((select cambiada_en from public.salidas where id = '3f100000-0000-4000-8000-000000000001'), null, 'sin avisar de que ha cambiado');
select is(tests.error_de($$update public.salidas set encuentro_lat = 36.7 where id = '3f100000-0000-4000-8000-000000000001'$$), 'JAU027', 'desde ahí ya no se mueve');
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$select public.estoy_aqui('3f100000-0000-4000-8000-000000000001', 36.9, -2.4)$$), 'JAU082', 'los demás tienen que estar allí');
select ok(public.estoy_aqui('3f100000-0000-4000-8000-000000000001', 36.8001, -2.4) <= 300, 'y al llegar, marcan la suya');

-- Media hora tarde vale; hora y media, ya no.
reset role;
select set_config('request.jwt.claims', '', true);
set local session_replication_role = replica;
delete from public.llegadas where salida_id = '3f100000-0000-4000-8000-000000000001';
update public.salidas set fecha = now() - interval '30 minutes' where id = '3f100000-0000-4000-8000-000000000002';
update public.salidas set fecha = now() - interval '90 minutes' where id = '3f100000-0000-4000-8000-000000000003';
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$select public.estoy_aqui('3f100000-0000-4000-8000-000000000003', 36.8, -2.4)$$), 'JAU082', 'pasada una hora, no se abre');
select is(tests.error_de($$select public.estoy_aqui('3f100000-0000-4000-8000-000000000002', 36.8, -2.4)$$), null, 'media hora tarde, sí');
select is((select encuentro_lat::numeric from public.salidas where id = '3f100000-0000-4000-8000-000000000002'), 36.8, 'y queda el punto');

select * from finish();
rollback;
