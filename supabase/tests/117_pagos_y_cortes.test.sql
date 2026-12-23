-- Pruebas de la migración 133: pagos, estado del plan, cortes y padrino. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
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
grant execute on function tests.error_de(text) to authenticated;

-- Viento Sur (c…01, plan Club, fundador, sin pagar, 12 dentro): presidente 01, socio 06. Cabo Mayor (c…02).
-- Administración: 99.

-- El año gratis: todo abierto.
set local jauria.hoy = '2027-04-15';
select is(private.estado_del_plan('c0000000-0000-4000-8000-000000000001'), 'anio_gratis', 'hasta el 30 de abril, año gratis');

-- Sin pagar, en mayo empieza el mes de margen (todo sigue funcionando).
set local jauria.hoy = '2027-05-10';
select is(private.estado_del_plan('c0000000-0000-4000-8000-000000000001'), 'en_margen', 'en mayo, sin pagar: mes de margen');
select ok(private.club_de_pago('c0000000-0000-4000-8000-000000000001'), 'en el margen, lo de pago sigue');

-- Pasado el margen, cortado.
set local jauria.hoy = '2027-06-15';
select is(private.estado_del_plan('c0000000-0000-4000-8000-000000000001'), 'cortado', 'pasado el mes de margen: cortado');
select is(tests.error_de($$update public.salidas set inscripcion = true where id = '30000000-0000-4000-8000-000000000022'$$),
  'JAU137', 'cortado: no se abren inscripciones');
select is(tests.error_de($$insert into public.encuestas (club_id, pregunta, opciones) values ('c0000000-0000-4000-8000-000000000001', '¿Ruta?', array['Sí', 'No'])$$),
  'JAU137', 'cortado: no se crean encuestas');

-- Hasta 15 personas se puede; la 16 no.
insert into public.miembros (club_id, usuario_id, rol) values
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000021', 'simpatizante'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000022', 'simpatizante'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000023', 'simpatizante');
select is((select count(*)::int from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000001' and activo), 15, 'cortado: hasta 15 entran');
select is(tests.error_de($$insert into public.miembros (club_id, usuario_id, rol) values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000099', 'simpatizante')$$),
  'JAU137', 'cortado: la persona 16 no');

-- «Ya hemos pagado»: el presidente sí, un socio no.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.avisar_de_pago('c0000000-0000-4000-8000-000000000001', 'bizum')$$), 'JAU138', 'un socio no avisa del pago');
select tests.como('10000000-0000-4000-8000-000000000001');
select is(public.avisar_de_pago('c0000000-0000-4000-8000-000000000001', 'bizum'), 'Motoclub Viento Sur', 'el presidente avisa del pago');

-- Cabo Mayor viene apadrinado por Viento Sur.
reset role;
select set_config('request.jwt.claims', '', true);
update public.suscripciones set padrino_id = 'c0000000-0000-4000-8000-000000000001' where club_id = 'c0000000-0000-4000-8000-000000000002';

-- La administración apunta el pago de Viento Sur, ya cortado: un año desde el día del pago, y se borra el aviso.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(public.admin_apuntar_pago('c0000000-0000-4000-8000-000000000001', 49, 'bizum', date '2027-06-15'), date '2028-06-15',
  'pagando ya cortado, cubre un año desde el pago');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select pago_avisado_en from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000001'), null, 'el aviso de pago se borra');
select is(private.estado_del_plan('c0000000-0000-4000-8000-000000000001'), 'al_dia', 'y vuelve a estar al día');

-- Cabo Mayor paga su primer año: su padrino gana un descuento (con el tope de lo que ha pagado Cabo Mayor).
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_apuntar_pago('c0000000-0000-4000-8000-000000000002', 19, 'revolut', date '2027-05-20');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select descuento_padrino from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000001'), 19.00::numeric,
  'el padrino gana un descuento de lo que pagó el nuevo');
-- Cabo Mayor pagaba dentro del margen: alarga desde el vencimiento (30/04), no desde el pago.
select is((select pagado_hasta from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000002'), date '2028-04-30',
  'pagando en el margen, el año cuenta desde el vencimiento');

-- Un plan gratis, en mayo, es «gratis» (lo de pago, no). Sin nada pagado: quien ha pagado conserva su año (migración 173).
update public.suscripciones set plan = 'gratis', pagado_hasta = null where club_id = 'c0000000-0000-4000-8000-000000000002';
select ok(not private.club_de_pago('c0000000-0000-4000-8000-000000000002'), 'en el plan gratis, lo de pago no va');

-- Pago adelantado: el primer pago antes de mayo cubre 13 meses.
update public.suscripciones set plan = 'club', pagado_hasta = null where club_id = 'c0000000-0000-4000-8000-000000000002';
delete from public.pagos where club_id = 'c0000000-0000-4000-8000-000000000002';
set local jauria.hoy = '2027-03-01';
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(public.admin_apuntar_pago('c0000000-0000-4000-8000-000000000002', 49, 'bizum', date '2027-03-01'), date '2028-05-31',
  'pagando antes de mayo, 13 meses');

reset role;
select set_config('request.jwt.claims', '', true);

-- La web pública la pide la página sin sesión: sin plan, «no completa»; con plan, sí.
update public.suscripciones set plan = 'gratis', pagado_hasta = null where club_id = 'c0000000-0000-4000-8000-000000000002';
set local jauria.hoy = '2027-06-01';
set local role anon;
select is(public.web_completa('c0000000-0000-4000-8000-000000000002'), false, 'sin plan, la web pública se queda en lo básico');
select is(public.web_completa('c0000000-0000-4000-8000-000000000001'), true, 'con el plan al día, la web entera');
reset role;

select * from finish();
rollback;
