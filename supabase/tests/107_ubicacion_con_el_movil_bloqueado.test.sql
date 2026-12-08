-- Pruebas de la migración 123: el pase de la app de Android para mandar la ubicación con el móvil bloqueado.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
-- El servidor (app/app/ubicacion/route.ts) llama sin sesión de nadie, con la clave de servicio.
create function tests.como_servidor() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'service_role', true);
end
$$;
create table tests.pases (quien text primary key, pase text);
grant all on tests.pases to authenticated, service_role;

-- Una salida de demo dentro de una hora: van Elena (…06) y Javi (…07); Nuria (…08) no va.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, apuntados, fecha_puesta_en, con_organizador) values
  ('40000000-0000-4000-8000-000000000123', 'c0000000-0000-4000-8000-000000000001', 'Con el móvil en el bolsillo', now() + interval '1 hour', 'Aquí', 2, now() - interval '2 days', true);
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('40000000-0000-4000-8000-000000000123', '10000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000123', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001');

-- Pedir el pase.
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok($$insert into tests.pases select 'elena', public.pase_de_ubicacion('40000000-0000-4000-8000-000000000123')$$,
  'quien va a la salida pide su pase');
select ok((select pase ~ '^[0-9a-f]{64}$' from tests.pases where quien = 'elena'), 'el pase es largo y al azar');
select throws_ok($$select count(*) from private.pases_de_ubicacion$$, '42501', null, 'la tabla de pases no se ve');
select throws_ok($$select public.ubicacion_con_pase('00', 1, 1)$$, '42501', null, 'con sesión no se manda con pase: solo el servidor');
reset role;
select tests.como('10000000-0000-4000-8000-000000000008');
select throws_ok($$select public.pase_de_ubicacion('40000000-0000-4000-8000-000000000123')$$,
  'P0001', 'Solo comparte su ubicación quien va a la salida.', 'quien no va, no tiene pase');
reset role;
select tests.como('10000000-0000-4000-8000-000000000022');
select throws_ok($$select public.pase_de_ubicacion('40000000-0000-4000-8000-000000000123')$$,
  'P0001', 'Esa salida no existe.', 'otro club, tampoco');
reset role;
set local role anon;
select throws_ok($$select public.ubicacion_con_pase('00', 1, 1)$$, '42501', null, 'sin sesión tampoco: solo el servidor');
reset role;

-- Solo se guarda la huella.
select is((select count(*)::int from private.pases_de_ubicacion where salida_id = '40000000-0000-4000-8000-000000000123'), 1, 'un pase guardado');
select ok(not exists (select 1 from private.pases_de_ubicacion p, tests.pases t where p.huella = convert_to(t.pase, 'UTF8')),
  'el pase no se guarda tal cual');

-- Mandar la posición (como el servidor).
select tests.como_servidor();
select is(public.ubicacion_con_pase((select pase from tests.pases where quien = 'elena'), 36.851234567, -2.951234567), 'sigue', 'con el pase se manda la posición');
select is((select lat from public.ubicaciones where salida_id = '40000000-0000-4000-8000-000000000123' and usuario_id = '10000000-0000-4000-8000-000000000006'),
  36.85123::float8, 'se guarda en ubicaciones, redondeada');
select is(public.ubicacion_con_pase((select pase from tests.pases where quien = 'elena'), 36.9, -2.9), 'sigue', 'demasiado seguido: sigue…');
select is((select lat from public.ubicaciones where salida_id = '40000000-0000-4000-8000-000000000123' and usuario_id = '10000000-0000-4000-8000-000000000006'),
  36.85123::float8, '…pero no se guarda otra vez antes de 10 segundos');
select is(public.ubicacion_con_pase(repeat('a', 64), 36.9, -2.9), 'fin', 'un pase inventado: fin');
reset role;

-- Pedir otro quita el anterior.
select tests.como('10000000-0000-4000-8000-000000000006');
insert into tests.pases select 'elena2', public.pase_de_ubicacion('40000000-0000-4000-8000-000000000123');
reset role;
select tests.como_servidor();
select is(public.ubicacion_con_pase((select pase from tests.pases where quien = 'elena'), 36.9, -2.9), 'fin', 'el pase viejo ya no vale');
reset role;

-- Si ya no va (pasaron lista y no fue), se acaba y se borra su posición.
update public.asistencias set fue = false where salida_id = '40000000-0000-4000-8000-000000000123' and usuario_id = '10000000-0000-4000-8000-000000000006';
select tests.como_servidor();
select is(public.ubicacion_con_pase((select pase from tests.pases where quien = 'elena2'), 36.9, -2.9), 'fin', 'si no fue, fin');
reset role;
select ok(not exists (select 1 from public.ubicaciones where salida_id = '40000000-0000-4000-8000-000000000123' and usuario_id = '10000000-0000-4000-8000-000000000006'),
  'y su posición se borra');

-- «Parar» desde la notificación.
select tests.como('10000000-0000-4000-8000-000000000007');
insert into tests.pases select 'javi', public.pase_de_ubicacion('40000000-0000-4000-8000-000000000123');
reset role;
select tests.como_servidor();
select is(public.ubicacion_con_pase((select pase from tests.pases where quien = 'javi'), 36.8, -2.8), 'sigue', 'Javi comparte');
select public.parar_pase((select pase from tests.pases where quien = 'javi'));
select is(public.ubicacion_con_pase((select pase from tests.pases where quien = 'javi'), 36.8, -2.8), 'fin', 'tras «Parar», fin');
reset role;

-- «Dejar de compartir» en la web quita su pase.
select tests.como('10000000-0000-4000-8000-000000000007');
insert into tests.pases select 'javi2', public.pase_de_ubicacion('40000000-0000-4000-8000-000000000123');
select ok(public.tengo_pase_de_ubicacion('40000000-0000-4000-8000-000000000123'), 'la web sabe que la app la está mandando');
select public.quitar_pase_de_ubicacion('40000000-0000-4000-8000-000000000123');
select ok(not public.tengo_pase_de_ubicacion('40000000-0000-4000-8000-000000000123'), 'y que ya no');
reset role;
select is((select count(*)::int from private.pases_de_ubicacion where usuario_id = '10000000-0000-4000-8000-000000000007'), 0, 'desde la web se quita el pase');

select * from finish();
rollback;
