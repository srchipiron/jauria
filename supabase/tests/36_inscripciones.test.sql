-- Pruebas de la migración 46: inscripciones a eventos. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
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
grant execute on function tests.error_de(text) to anon, authenticated;

-- Viento Sur (c…01). Salida 3: abierta y futura. Salida 2: solo socios. Jefa de ruta 04, socios 06 y 08, secretaria 02.
select tests.como('10000000-0000-4000-8000-000000000006');
update public.salidas set inscripcion = true where id = '30000000-0000-4000-8000-000000000003';
select is((select inscripcion from public.salidas where id = '30000000-0000-4000-8000-000000000003'), false, 'un socio no abre la inscripción');

select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$update public.salidas set inscripcion = true, inscripcion_precio = 25, inscripcion_plazas = 4,
  inscripcion_talla = true, inscripcion_comida = true where id = '30000000-0000-4000-8000-000000000003'$$),
  null, 'quien organiza abre la inscripción');

-- Sin sesión: alguien de fuera se inscribe desde la web pública.
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select is(tests.error_de($$select public.inscribirse('30000000-0000-4000-8000-000000000003', 'Directo', '600', null, null, null, 'M', false, 0, null)$$), '42501', 'sin sesión no se inscribe directo: pasa por el servidor (migración 78)');
select is((select abierta from public.inscripcion_estado('30000000-0000-4000-8000-000000000003')), true, 'sin sesión se ve que está abierta');
set local role service_role;
select is(tests.error_de($$select public.inscribirse('30000000-0000-4000-8000-000000000003', 'Rafa de Fuera', '611 222 333', 'rafa@ejemplo.test',
  'BMW R 1250 GS', 'MC Otro', 'L', true, 1, null)$$), null, 'alguien de fuera se inscribe con un acompañante');
select is(tests.error_de($$select public.inscribirse('30000000-0000-4000-8000-000000000003', 'Rafa otra vez', null, 'RAFA@ejemplo.test',
  null, null, 'M', false, 0, null)$$), 'JAU112', 'no se repite el email');
select is(tests.error_de($$select public.inscribirse('30000000-0000-4000-8000-000000000003', 'Rafa sin email', '+34 611-222-333', null,
  null, null, 'M', false, 0, null)$$), 'JAU112', 'ni el teléfono, aunque se escriba distinto (migración 75)');
select is(tests.error_de($$select public.inscribirse('30000000-0000-4000-8000-000000000003', 'Sin contacto', null, null,
  null, null, 'M', false, 0, null)$$), 'JAU113', 'de fuera hace falta un teléfono o un email');
select is(tests.error_de($$select public.inscribirse('30000000-0000-4000-8000-000000000003', 'Sin talla', '600', null,
  null, null, null, false, 0, null)$$), 'JAU113', 'si se pide talla, hace falta');
select is(tests.error_de($$select public.inscribirse('30000000-0000-4000-8000-000000000002', 'Cerrada', '600', null,
  null, null, 'M', false, 0, null)$$), 'JAU110', 'en una salida solo de socios no entra nadie de fuera');
set local role anon;
select is(tests.error_de($$select count(*) from public.inscripciones$$), '42501', 'sin sesión no se leen las inscripciones');

-- Un socio se inscribe desde la app: queda también apuntado.
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$select public.inscribirse('30000000-0000-4000-8000-000000000003', 'Toni', null, null, null, null, 'XL', true, 0, null)$$),
  null, 'un socio se inscribe');
select ok(exists (select 1 from public.asistencias where salida_id = '30000000-0000-4000-8000-000000000003'
  and usuario_id = '10000000-0000-4000-8000-000000000008'), 'y queda apuntado a la salida');
select is((select count(*)::int from public.inscripciones), 1, 'un socio solo ve la suya');
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$select public.inscribirse('30000000-0000-4000-8000-000000000003', 'Otro', '600', null, null, null, 'S', false, 1, null)$$),
  'JAU111', 'con 4 plazas y 3 ocupadas no caben 2 más');
select tests.como('10000000-0000-4000-8000-000000000008');

-- La organización ve todas y marca pagos; un socio no.
select is(tests.error_de($$select public.marcar_inscripcion_pagada((select id from public.inscripciones limit 1), true)$$),
  'JAU115', 'un socio no marca pagos');
select tests.como('10000000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.inscripciones where salida_id = '30000000-0000-4000-8000-000000000003'), 2,
  'la junta ve todas las inscripciones');
select public.marcar_inscripcion_pagada(id, true) from public.inscripciones where email = 'rafa@ejemplo.test';
select is((select pagada from public.inscripciones where email = 'rafa@ejemplo.test'), true, 'la junta marca la inscripción como pagada');

select * from finish();
