-- Pruebas de la migración 68: «Mi taller» es privado de cada uno. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.pista_de(p_sql text) returns text language plpgsql as $$
declare v text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v = pg_exception_hint;
  return coalesce(nullif(v, ''), sqlstate);
end
$$;
grant execute on function tests.pista_de(text) to anon, authenticated;
create table tests.datos as
select (select id from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006' and principal) as moto_elena,
       (select id from public.motos where usuario_id = '10000000-0000-4000-8000-000000000007' and principal) as moto_javi;
grant select on tests.datos to authenticated;

-- Elena (06) apunta en su moto.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.pista_de(format($$insert into public.taller_apuntes (moto_id, fecha, clase, que, km, coste) values (%L, '2026-10-01', 'aceite', 'Cambio de aceite y filtro', 23000, 89.50)$$, (select moto_elena from tests.datos))),
  null, 'apunta un mantenimiento en su moto');
select is(tests.pista_de(format($$insert into public.taller_fechas (moto_id, tipo, vence) values (%L, 'itv', '2027-03-15')$$, (select moto_elena from tests.datos))),
  null, 'y la fecha de su ITV');
select is(tests.pista_de(format($$insert into public.taller_apuntes (moto_id, fecha, que) values (%L, '2026-10-01', 'Colado')$$, (select moto_javi from tests.datos))),
  'JAU038', 'no apunta en la moto de otro');
select is(tests.pista_de(format($$insert into public.taller_fechas (moto_id, tipo, vence) values (%L, 'seguro', '2027-01-01')$$, (select moto_javi from tests.datos))),
  'JAU038', 'ni le pone fechas');
select isnt(tests.pista_de(format($$update public.taller_apuntes set moto_id = %L$$, (select moto_javi from tests.datos))), null, 'un apunte no cambia de moto');
select is(tests.pista_de(format($$insert into public.taller_fechas (moto_id, tipo, vence) select %L, 'otro', '2027-01-01' from generate_series(1, 19)$$, (select moto_elena from tests.datos))),
  null, 'caben 20 fechas por moto');
select is(tests.pista_de(format($$insert into public.taller_fechas (moto_id, tipo, vence) values (%L, 'otro', '2027-01-01')$$, (select moto_elena from tests.datos))),
  'JAU038', 'y ni una más');

-- Nadie más lo ve: ni un compañero, ni la junta, ni quien no ha entrado.
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.taller_apuntes), 0, 'un compañero no ve el cuaderno de otro');
select tests.como('10000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.taller_apuntes) + (select count(*)::int from public.taller_fechas), 0, 'el presidente tampoco');
delete from public.taller_apuntes;
reset role;
select is((select count(*)::int from public.taller_apuntes), 1, 'ni puede borrarlo');
select is(has_table_privilege('anon', 'public.taller_apuntes', 'select') or has_table_privilege('anon', 'public.taller_fechas', 'select'), false, 'sin sesión no se lee nada del taller');

-- Al quitar la moto se va su cuaderno.
delete from public.motos where id = (select moto_elena from tests.datos);
select is((select count(*)::int from public.taller_apuntes) + (select count(*)::int from public.taller_fechas), 0, 'al quitar la moto se borra su taller');

select * from finish();
rollback;
