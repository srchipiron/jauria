-- Pruebas de la migración 163: los papeles de la moto en «Mi taller», solo de su dueño. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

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

-- Elena (06) sube la póliza de su moto, en su carpeta.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.pista_de(format($$insert into public.taller_papeles (moto_id, clase, ruta, nombre_fichero, tipo, bytes) values (%L, 'seguro', 'u/10000000-0000-4000-8000-000000000006/p.1.pdf', 'poliza.pdf', 'application/pdf', 1000)$$, (select moto_elena from tests.datos))),
  null, 'sube la póliza de su moto');
select is(tests.pista_de(format($$insert into public.taller_papeles (moto_id, clase, ruta, nombre_fichero, tipo, bytes) values (%L, 'permiso', 'u/10000000-0000-4000-8000-000000000007/p.2.pdf', 'permiso.pdf', 'application/pdf', 1000)$$, (select moto_elena from tests.datos))),
  'JAU038', 'no lo guarda en la carpeta de otro');
select is(tests.pista_de(format($$insert into public.taller_papeles (moto_id, clase, ruta, nombre_fichero, tipo, bytes) values (%L, 'permiso', 'u/10000000-0000-4000-8000-000000000006/p.3.pdf', 'permiso.pdf', 'application/pdf', 1000)$$, (select moto_javi from tests.datos))),
  'JAU038', 'ni en la moto de otro');
select is(tests.pista_de(format($$insert into public.taller_papeles (moto_id, clase, ruta, nombre_fichero, tipo, bytes) select %L, 'otro', 'u/10000000-0000-4000-8000-000000000006/p.x' || g || '.pdf', 'otro.pdf', 'application/pdf', 1000 from generate_series(1, 9) g$$, (select moto_elena from tests.datos))),
  null, 'caben 10 papeles por moto');
select is(tests.pista_de(format($$insert into public.taller_papeles (moto_id, clase, ruta, nombre_fichero, tipo, bytes) values (%L, 'otro', 'u/10000000-0000-4000-8000-000000000006/p.y.pdf', 'otro.pdf', 'application/pdf', 1000)$$, (select moto_elena from tests.datos))),
  'JAU038', 'y ni uno más');
select isnt(tests.pista_de($$select ruta from public.taller_papeles$$), null, 'ni su dueño lee dónde está el fichero');
select isnt(tests.pista_de($$update public.taller_papeles set ruta = 'u/otra/p.z.pdf'$$), null, 'ni lo cambia de sitio');
update public.taller_papeles set titulo = 'Mapfre' where clase = 'seguro';
reset role;
select is((select ruta || ' ' || titulo from public.taller_papeles where clase = 'seguro'), 'u/10000000-0000-4000-8000-000000000006/p.1.pdf Mapfre', 'el título sí lo cambia');

create table tests.papel as select id from public.taller_papeles where clase = 'seguro';
grant select on tests.papel to authenticated;

-- Nadie más lo ve ni lo quita.
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.taller_papeles), 0, 'un compañero no ve los papeles de otro');
select is(public.quitar_papel((select id from tests.papel)), null, 'ni los quita');
select tests.como('10000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.taller_papeles), 0, 'el presidente tampoco los ve');
reset role;
select is(has_table_privilege('anon', 'public.taller_papeles', 'select'), false, 'sin sesión no se lee nada');

-- Su dueño lo quita y recibe la ruta para borrar el fichero.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(public.quitar_papel((select id from tests.papel)), 'u/10000000-0000-4000-8000-000000000006/p.1.pdf', 'su dueño lo quita y el servidor sabe qué fichero borrar');

select * from finish();
rollback;
