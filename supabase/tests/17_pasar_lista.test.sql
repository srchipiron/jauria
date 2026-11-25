-- Pruebas de «pasar lista» en las salidas. Uso: npm run test:db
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

-- Motoclub Viento Sur (c000…01): 04 jefe de ruta · 06 y 07 socios. 22: socio del otro club.
-- Salida …021: ya celebrada; fueron 01, 02, 04, 05, 06, 07, 08 y 10. Salida …003: todavía no ha llegado.
delete from public.votos_moto_del_dia;

-- El ranking de antes, para comparar (lo pide la junta, 02).
select tests.como('10000000-0000-4000-8000-000000000002');
reset role;
create temp table ranking_antes as select * from public.ranking_de_salidas('c0000000-0000-4000-8000-000000000001');
grant select on ranking_antes to authenticated;

-- Antes de pasar lista, 07 vota la moto de 06: estar apuntado cuenta como haber ido.
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$insert into public.votos_moto_del_dia (salida_id, votante_id, elegido_id)
                           values ('30000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000006')$$),
          null, 'sin lista pasada, cualquier apuntado vota');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.pasar_lista('30000000-0000-4000-8000-000000000021', '{}')$$),
          'JAU074', 'un socio no pasa lista');
select is(tests.error_de($$update public.asistencias set fue = true where salida_id = '30000000-0000-4000-8000-000000000021'$$),
          '42501', 'ni marca a mano que fue');

select tests.como('10000000-0000-4000-8000-000000000022');
select is(tests.error_de($$select public.pasar_lista('30000000-0000-4000-8000-000000000021', '{}')$$),
          'JAU074', 'desde otro club no se pasa lista');

select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$select public.pasar_lista('30000000-0000-4000-8000-000000000003', '{}')$$),
          'JAU075', 'la lista se pasa cuando la salida ya ha empezado');
select is(public.pasar_lista('30000000-0000-4000-8000-000000000021',
            array['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002',
                  '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000006']::uuid[]),
          4, 'quien organiza pasa lista: fueron 4');
select is((select count(*) from public.asistencias where salida_id = '30000000-0000-4000-8000-000000000021' and fue is false),
          4::bigint, 'los demás apuntados quedan como que no fueron');

reset role;
select is((select count(*) from public.votos_moto_del_dia v
           where v.votante_id = '10000000-0000-4000-8000-000000000007'
             and exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.votante_id and a.fue is not false)),
          0::bigint, 'el voto de quien no fue deja de valer (se ignora; si se corrige la lista, vuelve)');

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$insert into public.votos_moto_del_dia (salida_id, votante_id, elegido_id)
                           values ('30000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000006')$$),
          'JAU073', 'quien no fue ya no vota');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.votos_moto_del_dia (salida_id, votante_id, elegido_id)
                           values ('30000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001')$$),
          null, 'quien fue vota a otro que fue');

-- Ranking: 07 pierde esa salida; 06 la conserva.
select tests.como('10000000-0000-4000-8000-000000000002');
select is(coalesce((select salidas from public.ranking_de_salidas('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000007'), 0),
          (select salidas - 1 from ranking_antes where usuario_id = '10000000-0000-4000-8000-000000000007'),
          'en el ranking no cuenta la salida a la que no fue');
select is((select salidas from public.ranking_de_salidas('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000006'),
          (select salidas from ranking_antes where usuario_id = '10000000-0000-4000-8000-000000000006'),
          'y a quien fue le sigue contando');

select * from finish();
rollback;
