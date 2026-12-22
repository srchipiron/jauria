-- Pruebas de la migración 173 (segunda auditoría del 22/12/2026). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_n int, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-4000-8000-' || lpad(p_n::text, 12, '0'), 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function tests.sistema() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;
create function tests.u(p_n int) returns uuid language sql as $$ select ('10000000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
grant execute on all functions in schema tests to anon, authenticated;
\set D '''c0000000-0000-4000-8000-000000000001'''
\set N '''c0000000-0000-4000-8000-000000000002'''

-- 1. Aplazar: quien había llegado el primer día no ha llegado al nuevo; media hora de retraso no quita a nadie.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, encuentro_lat, encuentro_lon, creado_por, abrir_obligatorio)
values ('5a000000-0000-4000-8000-000000000001', :D, 'Aplazada', now() + interval '30 minutes', 'Plaza', 40, -3, tests.u(1), true);
insert into public.asistencias (salida_id, usuario_id) values ('5a000000-0000-4000-8000-000000000001', tests.u(6)) on conflict do nothing;
insert into public.llegadas (salida_id, usuario_id, club_id, donde)
select '5a000000-0000-4000-8000-000000000001', tests.u(x), :D, 'encuentro' from unnest(array[1, 6]) x;
update public.salidas set fecha = now() + interval '1 hour' where id = '5a000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.llegadas where salida_id = '5a000000-0000-4000-8000-000000000001'), 2, 'media hora más tarde: siguen llegados');
update public.salidas set fecha = now() + interval '7 days' where id = '5a000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.llegadas where salida_id = '5a000000-0000-4000-8000-000000000001'), 0, 'aplazada una semana: no ha llegado nadie');

-- 2. Quien la creó ya no está en el club: con gente en el punto, la salida sigue.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, encuentro_lat, encuentro_lon, creado_por, abrir_obligatorio)
values ('5a000000-0000-4000-8000-000000000002', :D, 'Sin quien la creó', now() - interval '70 minutes', 'Plaza', 40, -3, tests.u(5), true),
       ('5a000000-0000-4000-8000-000000000003', :D, 'Con quien la creó en casa', now() - interval '70 minutes', 'Plaza', 40, -3, tests.u(4), true);
update public.salidas set abrir_obligatorio = true where id in ('5a000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-000000000003');
insert into public.llegadas (salida_id, usuario_id, club_id, donde, llegado_en)
select s::uuid, tests.u(x), :D, 'encuentro', now() - interval '80 minutes'
from unnest(array[1, 7]) x, unnest(array['5a000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-000000000003']) s;
update public.miembros set activo = false where club_id = :D and usuario_id = tests.u(5);
select private.cancelar_salidas_sin_abrir();
select is((select estado from public.salidas where id = '5a000000-0000-4000-8000-000000000002'), 'programada', 'quien la creó ya no está: no se cancela sola');
select is((select estado from public.salidas where id = '5a000000-0000-4000-8000-000000000003'), 'cancelada', 'quien la creó sigue en el club y no fue: se cancela, como siempre');

-- 3. Plazas por debajo de las ocupadas, contando inscritos.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, plazas, inscripcion, inscripcion_plazas, creado_por)
values ('5a000000-0000-4000-8000-000000000004', :D, 'Con inscritos', now() + interval '9 days', 'Plaza', 10, true, 10, tests.u(1));
insert into public.inscripciones (salida_id, club_id, usuario_id, nombre, acompanantes) values ('5a000000-0000-4000-8000-000000000004', :D, tests.u(6), 'Elena', 2);
insert into public.inscripciones (salida_id, club_id, usuario_id, nombre, pagada, pagada_en) values ('5a000000-0000-4000-8000-000000000004', :D, tests.u(7), 'Javi', true, now());
select tests.como(1);
select throws_ok($$update public.salidas set plazas = 3 where id = '5a000000-0000-4000-8000-000000000004'$$, 'P0001', null, 'las plazas no bajan de las ocupadas');
select throws_ok($$update public.salidas set inscripcion_plazas = 3 where id = '5a000000-0000-4000-8000-000000000004'$$, 'P0001', null, 'ni las de inscripción, de los inscritos');
select lives_ok($$update public.salidas set plazas = 8 where id = '5a000000-0000-4000-8000-000000000004'$$, 'bajarlas sin pasarse, sí');
select tests.sistema();

-- 4. Quien se va suelta su inscripción sin pagar y la espera; la pagada se queda.
alter table public.salida_espera disable trigger a0_reglas;
insert into public.salida_espera (salida_id, usuario_id, club_id) values ('5a000000-0000-4000-8000-000000000004', tests.u(6), :D);
alter table public.salida_espera enable trigger a0_reglas;
update public.miembros set activo = false where club_id = :D and usuario_id in (tests.u(6), tests.u(7));
select is((select count(*)::int from public.inscripciones where salida_id = '5a000000-0000-4000-8000-000000000004' and usuario_id = tests.u(6)), 0, 'su inscripción sin pagar se va con quien se va');
select is((select count(*)::int from public.salida_espera where salida_id = '5a000000-0000-4000-8000-000000000004' and usuario_id = tests.u(6)), 0, 'y su sitio en la espera');
select is((select count(*)::int from public.inscripciones where salida_id = '5a000000-0000-4000-8000-000000000004' and usuario_id = tests.u(7)), 1, 'la pagada se queda');

-- 5. Quien vuelve: fecha de vuelta, libro sin solapar y carné al día.
update public.libro_socios set baja = current_date - 400 where club_id = :D and usuario_id = tests.u(6);
insert into public.cuotas (id, club_id, nombre, importe, vence) values ('5c000000-0000-4000-8000-0000000000a1', :D, 'De cuando no estaba', 50, current_date - 200);
insert into public.cuota_pagos (cuota_id, usuario_id) select c.id, tests.u(6) from public.cuotas c where c.club_id = :D and c.id <> '5c000000-0000-4000-8000-0000000000a1' on conflict do nothing;
update public.miembros set activo = true where club_id = :D and usuario_id = tests.u(6);
select ok((select vuelta_en is not null and alta_en < now() - interval '300 days' from public.miembros where club_id = :D and usuario_id = tests.u(6)), 'guarda cuándo vuelve y conserva su antigüedad');
select is((select alta from public.libro_socios where club_id = :D and usuario_id = tests.u(6) and baja is null), (now() at time zone 'Europe/Madrid')::date, 'el libro abre su fila el día que vuelve');
select ok((select c.al_dia from public.ver_carne((select carne_token from public.miembros where club_id = :D and usuario_id = tests.u(6))) c), 'el carné no le pide cuotas de cuando no estaba');
select tests.como(1);
select throws_ok($$update public.miembros set vuelta_en = now() where usuario_id = '10000000-0000-4000-8000-000000000006'$$, '42501', null, 'esa fecha no se pone a mano');
select tests.sistema();

-- 6. Cuentas: cada pago, en su año.
insert into public.cuotas (id, club_id, nombre, importe) values ('5c000000-0000-4000-8000-0000000000a2', :D, 'Cuota de dos años', 50);
alter table public.cuota_pagos disable trigger a0_reglas;
insert into public.cuota_pagos (club_id, cuota_id, usuario_id, pagada_en) select :D, '5c000000-0000-4000-8000-0000000000a2', tests.u(x), '2025-12-20 12:00+01' from unnest(array[1, 2, 3]) x;
insert into public.cuota_pagos (club_id, cuota_id, usuario_id, pagada_en) values (:D, '5c000000-0000-4000-8000-0000000000a2', tests.u(4), '2026-01-08 12:00+01');
alter table public.cuota_pagos enable trigger a0_reglas;
select results_eq($$select extract(year from fecha)::int, importe from public.movimientos where origen_id = '5c000000-0000-4000-8000-0000000000a2' order by 1$$,
  $$values (2025, 150.00::numeric), (2026, 50.00::numeric)$$, 'un pago de enero no se lleva de año los de diciembre');
delete from public.cuota_pagos where cuota_id = '5c000000-0000-4000-8000-0000000000a2' and usuario_id = tests.u(4);
select is((select count(*)::int from public.movimientos where origen_id = '5c000000-0000-4000-8000-0000000000a2'), 1, 'y al desmarcarlo, su año se quita');

-- 7. Ranking: el total de km cuadra con la suma de cada salida.
update public.salidas set ruta = null where club_id = :D and fecha < now();
update public.salidas set ruta_km = 100.7 where club_id = :D and fecha < now();
select tests.como(1);
select is((select count(*)::int from public.manada(:D) where rutas > 1 and km_puntos % 100 <> 0), 0, 'varias salidas de 100,7 km cuentan 100 cada una');
select tests.sistema();

-- 8. Cambiar de tipo: enlace de entrada, rutas libres y plan.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, oficial, con_organizador, fecha_puesta_en)
values ('5a000000-0000-4000-8000-000000000005', :D, 'Libre de antes', now() - interval '20 days', 'Plaza', tests.u(8), false, false, now() - interval '25 days');
insert into public.enlaces_entrada (club_id, token, rol) values (:D, repeat('a', 64), 'aspirante') on conflict (club_id) do update set rol = 'aspirante';
update public.salidas set oficial = false, con_organizador = false where id = '5a000000-0000-4000-8000-000000000005';
update public.clubes set tipo = 'grupo' where id = :D;
select is((select rol::text from public.enlaces_entrada where club_id = :D), 'socio', 'en un grupo, el enlace mete de miembro');
select ok((select oficial from public.salidas where id = '5a000000-0000-4000-8000-000000000005'), 'en un grupo, la ruta libre cuenta');
set local jauria.hoy = '2027-09-01';
update public.clubes set tipo = 'club' where id = :D;
select is((select rol::text from public.enlaces_entrada where club_id = :D), 'aspirante', 'en un club, de aspirante');
select ok((select not oficial from public.salidas where id = '5a000000-0000-4000-8000-000000000005'), 'y la ruta libre vuelve a ser libre');
select is(private.estado_del_plan(:D), 'cortado', 'un club que ya lo era no gana un mes de prueba yendo y volviendo');
update public.suscripciones set prueba_de_club = false, plan = 'gratis' where club_id = :N;
update public.clubes set tipo = 'grupo' where id = :N;
update public.clubes set tipo = 'club' where id = :N;
select ok(private.club_de_pago(:N), 'un grupo que se hace club desde mayo tiene su mes de prueba');

-- 9. Un grupo «gratis» de más de 15 va con el plan de su tamaño: margen, recordatorio y corte.
update public.clubes set tipo = 'grupo' where id = :N;
update public.suscripciones set plan = 'gratis', prueba_hasta = null, pagado_hasta = null, importe_anual = null where club_id = :N;
set local jauria.hoy = '2027-05-10';
select is(private.estado_del_plan(:N), 'gratis', 'un grupo pequeño, gratis');
insert into auth.users (id, email, instance_id, aud, role) select ('17300000-0000-4000-8000-' || lpad(x::text, 12, '0'))::uuid, 'm173-' || x || '@demo.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated' from generate_series(1, 16) x;
insert into public.perfiles (id, nombre) select ('17300000-0000-4000-8000-' || lpad(x::text, 12, '0'))::uuid, 'Persona ' || x from generate_series(1, 16) x on conflict do nothing;
set local jauria.hoy = '2027-04-01';
insert into public.miembros (club_id, usuario_id, rol) select :N, ('17300000-0000-4000-8000-' || lpad(x::text, 12, '0'))::uuid, 'socio' from generate_series(1, 16) x;
set local jauria.hoy = '2027-05-10';
select is(private.estado_del_plan(:N), 'en_margen', 'uno grande tiene su mes de margen');
select is((select plan from public.planes_para_recordar() where club_id = :N), 'grupo', 'y se le recuerda, con el plan que le toca');
set local jauria.hoy = '2027-06-15';
select is(private.estado_del_plan(:N), 'cortado', 'sin pagar, se corta como los demás');

-- 10. Borrar un pago mal apuntado deja los descuentos como estaban; el doble toque no son dos años.
update public.suscripciones set padrino_id = :D where club_id = :N;
update public.suscripciones set descuento_padrino = null, pagado_hasta = null where club_id = :D;
delete from public.pagos where club_id in (:D, :N);
select tests.como(99, 'aal2');
select public.admin_apuntar_pago(:N, 19, 'bizum', date '2027-06-15');
select throws_ok($$select public.admin_apuntar_pago('c0000000-0000-4000-8000-000000000002', 19, 'bizum', date '2027-06-15')$$, 'P0001', null, 'el mismo pago dos veces seguidas, no');
select tests.sistema();
select is((select descuento_padrino from public.suscripciones where club_id = :D), 19.00::numeric, 'el padrino gana su descuento');
select tests.como(99, 'aal2');
select public.admin_borrar_pago((select id from public.pagos where club_id = :N));
select tests.sistema();
select ok((select descuento_padrino is null from public.suscripciones where club_id = :D) and (select pagado_hasta is null from public.suscripciones where club_id = :N), 'y al borrar el pago se deshace');

-- 11. Quien creó su club y vuelve al correo pasadas dos semanas.
insert into public.peticiones_alta (tipo, nombre_club, contacto_nombre, contacto_email) values ('grupo', 'Los del 173', 'Ana', 'ana173@demo.test');
update public.peticiones_alta set clave = repeat('a1', 24) where contacto_email = 'ana173@demo.test';
select * from public.confirmar_alta(repeat('a1', 24), 'los-del-173');
update public.invitaciones set caduca_en = now() - interval '1 day' where email = 'ana173@demo.test';
select ok((select token is not null from public.confirmar_alta(repeat('a1', 24), 'los-del-173')), 'con la invitación caducada y nadie dentro, se renueva');
insert into public.miembros (club_id, usuario_id, rol) select club_id, tests.u(9), 'presidente' from public.invitaciones where email = 'ana173@demo.test';
select ok((select token is null from public.confirmar_alta(repeat('a1', 24), 'los-del-173')), 'con gente dentro, ese correo ya no da la invitación');

select * from finish();
rollback;
