-- Pruebas de la migración 39: el plan de cada club. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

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

-- Viento Sur (c…01): presidente 01, socio 06. Cabo Mayor (c…02): presidenta 21. Administración: 99.

-- Cada club del seed tiene su fila, y un club nuevo nace con la suya.
reset role;
select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.clubes c where not exists (select 1 from public.suscripciones s where s.club_id = c.id)), 0,
          'todos los clubes tienen su plan');
insert into public.clubes (id, slug, nombre, tipo) values ('c0000000-0000-4000-8000-0000000000f1', 'grupo-de-prueba', 'Grupo de prueba', 'grupo');
select is((select plan from public.suscripciones where club_id = 'c0000000-0000-4000-8000-0000000000f1'), 'gratis',
          'un grupo nuevo nace en el plan gratis');

-- El presidente ve el plan de su club y no el de otro; el socio no ve ninguno.
select tests.como('10000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000001'), 1,
          'el presidente ve el plan de su club');
select is((select count(*)::int from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000002'), 0,
          'no ve el plan de otro club');
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.suscripciones), 0, 'un socio no ve el plan');

-- Nadie del club lo cambia: ni por la tabla ni con la función de la administración.
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$update public.suscripciones set plan = 'gratis' where club_id = 'c0000000-0000-4000-8000-000000000001'$$),
          '42501', 'el presidente no cambia su plan por la tabla');
select is(tests.error_de($$select public.admin_guardar_suscripcion('c0000000-0000-4000-8000-000000000001', 'gratis', true, null, null)$$),
          'JAU090', 'ni con la función de la administración');

-- La administración (con el segundo paso) lo cambia, y queda anotado.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_guardar_suscripcion('c0000000-0000-4000-8000-000000000001', 'grande', true, 150, date '2028-04-30');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select (plan, importe_anual, pagado_hasta)::text from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000001'),
          '(grande,150.00,2028-04-30)', 'la administración cambia el plan y lo que ha pagado');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.admin_guardar_suscripcion('c0000000-0000-4000-8000-000000000001', 'oro', true, null, null)$$),
          'JAU096', 'un plan que no existe no vale');

select * from finish();
rollback;
