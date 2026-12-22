-- Pruebas de la migración 79: «Quiero ser socio» del simpatizante. Uso: npm run test:db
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

-- 12: Pepe, simpatizante de Viento Sur. 10: Carla, aspirante. 01: Ramón, presidente.
select tests.como('10000000-0000-4000-8000-000000000012');
select is(public.he_pedido_ser_socio('c0000000-0000-4000-8000-000000000001'), false, 'todavía no lo ha pedido');
select is(tests.error_de($$insert into public.solicitudes (club_id, usuario_id, nombre, email, mensaje)
  values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000012', 'Pepe Navarro', 'simpatizante@demo.test', 'Quiero ser socio')$$),
  null, 'el simpatizante pide ser socio');
select is(public.he_pedido_ser_socio('c0000000-0000-4000-8000-000000000001'), true, 'y lo ve pedido');
select is(tests.error_de($$insert into public.solicitudes (club_id, usuario_id, nombre, email)
  values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000012', 'Pepe', 'otro@demo.test')$$),
  null, 'pedirlo otra vez no da error…');
reset role;
select is((select count(*)::int from public.solicitudes where usuario_id = '10000000-0000-4000-8000-000000000012' and estado = 'pendiente'), 1,
  '…pero no se guarda otra');

select tests.como('10000000-0000-4000-8000-000000000010');
select is(tests.error_de($$insert into public.solicitudes (club_id, usuario_id, nombre, email)
  values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000010', 'Carla', 'aspirante@demo.test')$$),
  'JAU086', 'quien no es simpatizante no lo pide');
select is(tests.error_de($$insert into public.solicitudes (club_id, usuario_id, nombre, email)
  values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000012', 'Pepe', 'aspirante@demo.test')$$),
  'JAU086', 'ni lo pide en nombre de otro');

-- La junta lo hace socio en su ficha: la petición se cierra sola.
select tests.como('10000000-0000-4000-8000-000000000001');
update public.miembros set rol = 'socio' where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000012';
select is((select estado from public.solicitudes where usuario_id = '10000000-0000-4000-8000-000000000012'), 'aceptada',
  'al hacerlo socio, su petición queda aceptada');
select is(tests.error_de($$update public.solicitudes set usuario_id = '10000000-0000-4000-8000-000000000010' where usuario_id = '10000000-0000-4000-8000-000000000012'$$),
  '42501', 'quién la pidió no se cambia (desde la migración 169, ni se puede intentar: solo se toca el estado)');
reset role;

select * from finish();
rollback;
