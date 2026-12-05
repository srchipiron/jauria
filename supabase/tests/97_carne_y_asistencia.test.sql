-- Pruebas de la migración 113: el carné y el teléfono de asistencia en Mi taller.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.pista_de(p_sql text) returns text language plpgsql as $$
declare v_pista text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_pista = pg_exception_hint;
  return v_pista;
end
$$;

-- Elena (…006) apunta su carné, sin moto.
select tests.como('10000000-0000-4000-8000-000000000006');
insert into public.taller_fechas (moto_id, tipo, vence) values (null, 'carne', '2030-03-01');
reset role;
select is((select usuario_id::text from public.taller_fechas where tipo = 'carne'), '10000000-0000-4000-8000-000000000006', 'el carné es de quien lo apunta');

select tests.como('10000000-0000-4000-8000-000000000006');
select throws_ok($$insert into public.taller_fechas (moto_id, tipo, vence) values (null, 'carne', '2031-01-01')$$, '23505', null, 'un solo carné por persona');
select throws_ok($$insert into public.taller_fechas (moto_id, tipo, vence) values (null, 'itv', '2031-01-01')$$, '23514', null, 'lo demás va con su moto');
select throws_ok(format($$insert into public.taller_fechas (moto_id, tipo, vence) values (%L, 'carne', '2031-01-01')$$,
  (select id from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006' limit 1)), '23514', null, 'el carné no va con una moto');

-- El seguro con su teléfono de asistencia; en otra cosa, no.
select lives_ok(format($$insert into public.taller_fechas (moto_id, tipo, titulo, vence, telefono) values (%L, 'seguro', 'Mutua', '2027-06-01', '900 100 200')$$,
  (select id from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006' limit 1)), 'el seguro guarda el teléfono de asistencia');
select throws_ok(format($$insert into public.taller_fechas (moto_id, tipo, vence, telefono) values (%L, 'itv', '2027-06-01', '900 100 200')$$,
  (select id from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006' limit 1)), '23514', null, 'la ITV no lleva teléfono');

-- Nadie más lo ve: ni Javi (…007).
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.taller_fechas where tipo in ('carne', 'seguro') and usuario_id = '10000000-0000-4000-8000-000000000006'), 0, 'el carné y el seguro de otro no se ven');
update public.taller_fechas set vence = '2026-01-01' where tipo = 'carne';
reset role;
select is((select vence::text from public.taller_fechas where tipo = 'carne'), '2030-03-01', 'ni se puede cambiar');

select * from finish();
rollback;
