-- Pruebas de la galería de las salidas y de «la moto del día». Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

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

create function tests.filas(p_sql text) returns int language plpgsql as $$
declare
  v_filas int;
begin
  execute p_sql;
  get diagnostics v_filas = row_count;
  return v_filas;
end
$$;

-- Motoclub Viento Sur (c000…01): 02 junta · 03 tesorero · 04 jefe de ruta · 06 y 07 socios · 12 simpatizante. 22: socio del otro club.
-- Salida …021: ya celebrada; fueron 01, 02, 04, 05, 06, 07, 08 y 10 (03 no). Salida …003: todavía no ha llegado.

-- La base local puede traer fotos y votos de haberla usado: la prueba parte de cero.
delete from public.salida_fotos;
delete from public.votos_moto_del_dia;

-- ---------------------------------------------------------------------------------------------
-- Galería
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into storage.objects (bucket_id, name)
                           values ('club', 'c0000000-0000-4000-8000-000000000001/g.10000000-0000-4000-8000-000000000006.aaaaaaaa.webp')$$),
          null, 'un socio sube su foto de galería a la carpeta del club');
select is(tests.error_de($$insert into storage.objects (bucket_id, name)
                           values ('club', 'c0000000-0000-4000-8000-000000000001/g.10000000-0000-4000-8000-000000000007.aaaaaaaa.webp')$$),
          '42501', 'pero no con el nombre de otro socio');
select is(tests.error_de($$insert into public.salida_fotos (salida_id, ruta)
                           values ('30000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000001/g.10000000-0000-4000-8000-000000000006.aaaaaaaa.webp')$$),
          null, 'y la pone en la galería de una salida ya celebrada');
select is(tests.error_de($$insert into public.salida_fotos (salida_id, ruta)
                           values ('30000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001/g.10000000-0000-4000-8000-000000000006.bbbbbbbb.webp')$$),
          'JAU070', 'no se suben fotos de una salida que todavía no ha empezado');
select is(tests.error_de($$insert into public.salida_fotos (salida_id, ruta)
                           values ('30000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000001/g.10000000-0000-4000-8000-000000000007.aaaaaaaa.webp')$$),
          'JAU072', 'la foto de la galería tiene que ser de quien la pone');

select tests.como('10000000-0000-4000-8000-000000000012');
select is(tests.error_de($$insert into public.salida_fotos (salida_id, ruta)
                           values ('30000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000001/g.10000000-0000-4000-8000-000000000012.aaaaaaaa.webp')$$),
          '42501', 'el simpatizante no sube fotos');
select is((select count(*) from public.salida_fotos), 0::bigint, 'ni ve la galería');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.salida_fotos), 0::bigint, 'desde otro club no se ve la galería');

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.filas($$delete from public.salida_fotos$$), 0, 'un socio no borra las fotos de otro');

select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.filas($$delete from public.salida_fotos$$), 1, 'quien organiza salidas puede retirar cualquiera');

-- ---------------------------------------------------------------------------------------------
-- La moto del día
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.votos_moto_del_dia (salida_id, elegido_id)
                           values ('30000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000004')$$),
          null, 'quien fue a la salida vota la moto del día');
select is(tests.error_de($$update public.votos_moto_del_dia set elegido_id = '10000000-0000-4000-8000-000000000006'$$),
          'JAU073', 'no vale votarse a uno mismo');
select is(tests.error_de($$update public.votos_moto_del_dia set elegido_id = '10000000-0000-4000-8000-000000000003'$$),
          'JAU073', 'ni votar a quien no fue');
select is(tests.error_de($$insert into public.votos_moto_del_dia (salida_id, elegido_id)
                           values ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004')$$),
          'JAU070', 'no se vota antes de que empiece la salida');

select tests.como('10000000-0000-4000-8000-000000000003');
select is(tests.error_de($$insert into public.votos_moto_del_dia (salida_id, elegido_id)
                           values ('30000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000004')$$),
          'JAU073', 'quien no fue no vota');

select tests.como('10000000-0000-4000-8000-000000000007');
select lives_ok($$insert into public.votos_moto_del_dia (salida_id, elegido_id)
                  values ('30000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000004')$$,
                'otro asistente vota a la misma moto');
select is((select count(*) from public.votos_moto_del_dia), 1::bigint, 'cada uno ve solo su voto');

select tests.como('10000000-0000-4000-8000-000000000002');
select results_eq($$select usuario_id, votos from public.moto_del_dia('30000000-0000-4000-8000-000000000021')$$,
                  $$values ('10000000-0000-4000-8000-000000000004'::uuid, 2)$$,
                  'el recuento lo ven los miembros del club');

select * from finish();
rollback;
