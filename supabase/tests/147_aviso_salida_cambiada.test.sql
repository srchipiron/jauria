-- Pruebas de la migración 165: si cambia el día, la hora o el punto de encuentro de una salida, o vuelve tras cancelarla,
-- a quien va le sale «cambiada» en la campana (no a quien la cambió); otros cambios no avisan y nadie lo pone a mano.
-- Y: anular la invitación de una solicitud de la web la devuelve a «Quieren entrar».
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.cambiadas(p_usuario uuid) returns int language plpgsql as $$
declare v int;
begin
  perform tests.como(p_usuario);
  select count(*)::int into v from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'cambiada';
  reset role;
  return v;
end
$$;

-- Una salida de Elena (…06) dentro de cinco días, con Javi (…07) apuntado.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, oficial, creado_en, fecha_puesta_en, estado)
values ('3f147000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Vuelta a la sierra', now() + interval '5 days',
        'Gasolinera', '10000000-0000-4000-8000-000000000006', false, now() - interval '2 days', now() - interval '2 days', 'programada');
insert into public.asistencias (salida_id, usuario_id, club_id)
values ('3f147000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000001'),
       ('3f147000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001');
set local session_replication_role = origin;

select is(tests.cambiadas('10000000-0000-4000-8000-000000000007'), 0, 'sin cambios, no hay aviso');

-- Elena le cambia solo el título: no avisa.
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set titulo = 'Vuelta a la sierra (con café)' where id = '3f147000-0000-4000-8000-000000000001';
reset role;
select is(tests.cambiadas('10000000-0000-4000-8000-000000000007'), 0, 'cambiar el título no avisa');

-- Y la hora: a Javi le sale; a Elena, que la cambió, no.
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set fecha = fecha + interval '30 minutes' where id = '3f147000-0000-4000-8000-000000000001';
reset role;
select is(tests.cambiadas('10000000-0000-4000-8000-000000000007'), 1, 'al cambiar la hora, a quien va le sale');
select is(tests.cambiadas('10000000-0000-4000-8000-000000000006'), 0, 'a quien la cambió no');

-- Abrir la salida lo da por visto.
insert into public.chat_vistos (usuario_id, canal, ref, visto_en)
values ('10000000-0000-4000-8000-000000000007', 'salida', '3f147000-0000-4000-8000-000000000001', now() + interval '1 second');
select is(tests.cambiadas('10000000-0000-4000-8000-000000000007'), 0, 'al abrir la salida se va');

-- Nadie lo pone a mano.
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set cambiada_en = now() + interval '1 hour', cambiada_por = null where id = '3f147000-0000-4000-8000-000000000001';
reset role;
select is((select cambiada_en < now() + interval '1 minute' from public.salidas where id = '3f147000-0000-4000-8000-000000000001'), true,
  'la marca no se pone a mano');

-- Se cancela y vuelve: el aviso «cambiada» vuelve a salir (la cancelación tiene el suyo).
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set estado = 'cancelada' where id = '3f147000-0000-4000-8000-000000000001';
reset role;
select is(tests.cambiadas('10000000-0000-4000-8000-000000000007'), 0, 'cancelada: no sale «cambiada»');
-- (`now()` es el mismo en toda la prueba: se adelanta lo visto para que la vuelta cuente como nueva.)
update public.chat_vistos set visto_en = now() - interval '1 minute'
where usuario_id = '10000000-0000-4000-8000-000000000007' and ref = '3f147000-0000-4000-8000-000000000001';
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set estado = 'programada' where id = '3f147000-0000-4000-8000-000000000001';
reset role;
select is(tests.cambiadas('10000000-0000-4000-8000-000000000007'), 1, 'al volver a ponerla en pie, a quien iba le sale');

-- Ramón (presidente, …01) invita a quien lo pidió por la web y luego anula la invitación.
set local session_replication_role = replica;
insert into public.solicitudes (id, club_id, nombre, email, estado)
values ('3f147000-0000-4000-8000-0000000000a1', 'c0000000-0000-4000-8000-000000000001', 'Lola Prueba', 'lola@ejemplo.test', 'pendiente');
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000001');
insert into public.invitaciones (id, club_id, nombre, email, rol, solicitud_id)
values ('3f147000-0000-4000-8000-0000000000b1', 'c0000000-0000-4000-8000-000000000001', 'Lola Prueba', 'lola@ejemplo.test', 'aspirante',
        '3f147000-0000-4000-8000-0000000000a1');
reset role;
select is((select estado from public.solicitudes where id = '3f147000-0000-4000-8000-0000000000a1'), 'aceptada', 'al invitarla, la solicitud queda atendida');
select tests.como('10000000-0000-4000-8000-000000000001');
update public.invitaciones set estado = 'anulada' where id = '3f147000-0000-4000-8000-0000000000b1';
reset role;
select is((select estado from public.solicitudes where id = '3f147000-0000-4000-8000-0000000000a1'), 'pendiente', 'al anular la invitación, vuelve a «Quieren entrar»');

select * from finish();
rollback;
