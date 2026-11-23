-- Pruebas de los tipos de moto y de las salidas limitadas por tipo. Uso: npm run test:db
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

-- Se fijan aquí los tipos, para no depender de lo que cada cual haya puesto en su perfil.
-- Motoclub Viento Sur: 04 jefe de ruta · 06, 07 y 08 socios. Salida 3000…03: abierta, sin límite de plazas.
update public.perfiles set moto_tipo = 'trail' where id = '10000000-0000-4000-8000-000000000006';
update public.perfiles set moto_tipo = 'naked' where id = '10000000-0000-4000-8000-000000000007';
update public.perfiles set moto_tipo = null where id = '10000000-0000-4000-8000-000000000008';
delete from public.asistencias where salida_id = '30000000-0000-4000-8000-000000000003';

-- ---------------------------------------------------------------------------------------------
-- Cada socio dice de qué tipo es su moto
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$update public.perfiles set moto_tipo = 'clasica' where id = '10000000-0000-4000-8000-000000000008'$$),
          null, 'el socio pone el tipo de su moto');
select is(tests.error_de($$update public.perfiles set moto_tipo = 'tractor' where id = '10000000-0000-4000-8000-000000000008'$$),
          '22P02', 'solo valen los tipos de la lista');
select is((select moto_tipo::text from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          'trail', 'el tipo de moto sale en la ficha de un compañero');

-- ---------------------------------------------------------------------------------------------
-- Una salida solo para ciertas motos
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$update public.salidas set tipos_moto = '{trail}' where id = '30000000-0000-4000-8000-000000000003'$$),
          null, 'un socio no cambia para qué motos es la salida (no afecta a ninguna fila)');

select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$update public.salidas set tipos_moto = '{trail,enduro}' where id = '30000000-0000-4000-8000-000000000003'$$),
          null, 'el jefe de ruta limita la salida a trail y enduro');
select is((select tipos_moto::text from public.salidas where id = '30000000-0000-4000-8000-000000000003'), '{trail,enduro}',
          'y queda guardado (el cambio del socio no se aplicó)');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000003')$$),
          null, 'quien lleva trail se apunta');

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000003')$$),
          'JAU025', 'quien lleva naked no puede');

-- Sin tipo puesto en el perfil tampoco.
reset role;
update public.perfiles set moto_tipo = null where id = '10000000-0000-4000-8000-000000000008';
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000003')$$),
          'JAU025', 'ni quien no ha dicho qué moto tiene');

-- Una salida sin límite de tipos admite cualquier moto, también la de quien no ha dicho cuál tiene.
reset role;
update public.perfiles set moto_tipo = null where id = '10000000-0000-4000-8000-000000000009';
select tests.como('10000000-0000-4000-8000-000000000009');
select is(tests.error_de($$insert into public.asistencias (salida_id) values ('30000000-0000-4000-8000-000000000001')$$),
          null, 'en una salida sin límite de tipos no se mira la moto');

select * from finish();
rollback;
