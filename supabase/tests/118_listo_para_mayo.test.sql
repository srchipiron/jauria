-- Pruebas de la migración 134: todo listo para mayo de 2027 (mes de prueba, inscripciones que no rompen, donativos y
-- datos de cobro). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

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

-- Un club que entra el 1 de junio de 2027: un mes de prueba, no nace cortado.
set local jauria.hoy = '2027-06-01';
insert into public.clubes (id, slug, nombre, tipo) values ('c0000000-0000-4000-8000-0000000000e1', 'nuevo-en-junio', 'Nuevo en junio', 'club');
select is((select prueba_hasta from public.suscripciones where club_id = 'c0000000-0000-4000-8000-0000000000e1'), date '2027-07-01',
  'un club que entra desde mayo tiene un mes de prueba');
select ok(private.club_de_pago('c0000000-0000-4000-8000-0000000000e1'), 'y en ese mes lo tiene todo');
select is(private.estado_del_plan('c0000000-0000-4000-8000-0000000000e1'), 'al_dia', 'recién entrado, al día');
set local jauria.hoy = '2027-07-15';
select is(private.estado_del_plan('c0000000-0000-4000-8000-0000000000e1'), 'en_margen', 'acabada la prueba, el mes de margen');
select is((select en_prueba from public.planes_para_recordar() where club_id = 'c0000000-0000-4000-8000-0000000000e1'), true,
  'los recordatorios saben que era la prueba');

-- Viento Sur (c…01) sin pagar, en junio de 2027: cortado.
set local jauria.hoy = '2027-06-15';
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, inscripcion)
values ('30000000-0000-4000-8000-0000000000e1', 'c0000000-0000-4000-8000-000000000001', 'Copia con inscripción', now() + interval '5 days', 'Plaza', true);
select is((select inscripcion from public.salidas where id = '30000000-0000-4000-8000-0000000000e1'), false,
  'sin plan, una salida con inscripción se crea igual, pero sin inscripción');
select is(tests.error_de($$update public.salidas set inscripcion = true where id = '30000000-0000-4000-8000-0000000000e1'$$), 'JAU137',
  'encenderla a mano sí avisa');

-- Un donativo se apunta pero no alarga el plan; un pago sí.
set local jauria.hoy = '2027-03-01';
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(public.admin_apuntar_pago('c0000000-0000-4000-8000-000000000001', 10, 'bizum', date '2027-03-01', null, true), date '2027-04-30',
  'un donativo no alarga el plan');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(public.admin_apuntar_pago('c0000000-0000-4000-8000-000000000001', 49, 'bizum', date '2027-03-01'), date '2028-05-31',
  'el primer pago de verdad (aunque haya donativos) cubre los 13 meses');

-- Datos de cobro: la administración los pone; los ve quien lleva un club, no un socio.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.admin_guardar_cobro('12', 'https://revolut.me/x')$$), 'JAU139', 'un teléfono mal puesto no vale');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select lives_ok($$select public.admin_guardar_cobro('600 000 000', 'https://revolut.me/jauria-prueba')$$, 'la administración guarda el Bizum y el Revolut');
select tests.como('10000000-0000-4000-8000-000000000001');
select is((select bizum from public.datos_de_cobro()), '600000000', 'el presidente ve a dónde pagar');
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.datos_de_cobro()), 0, 'un socio, no');

select * from finish();
rollback;
