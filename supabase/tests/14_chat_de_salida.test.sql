-- Pruebas del chat de cada salida. Uso: npm run test:db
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

-- Motoclub Viento Sur (c000…01): 04 jefa de ruta · 07 y 09 socios (09 no está apuntado a nada) · 12 simpatizante. 22: otro club.
-- Salida …001 del Motoclub Viento Sur.
delete from public.chat_mensajes;

select tests.como('10000000-0000-4000-8000-000000000009');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, salida_id, texto)
                           values ('c0000000-0000-4000-8000-000000000001', 'salida', '30000000-0000-4000-8000-000000000001', '¿Hay que llevar el depósito lleno?')$$),
          null, 'un socio pregunta en el chat de una salida aunque no esté apuntado');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, texto)
                           values ('c0000000-0000-4000-8000-000000000001', 'salida', 'Sin salida')$$),
          '23514', 'un mensaje de salida tiene que decir de qué salida es');

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*) from public.chat_mensajes where salida_id = '30000000-0000-4000-8000-000000000001'), 1::bigint, 'otro socio lo lee');
select is((select count(*) from public.chat_mensajes where canal = 'general'), 0::bigint, 'y no se mezcla con el chat general');
select is(tests.filas($$delete from public.chat_mensajes$$), 0, 'un socio no borra mensajes de otro');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*) from public.chat_mensajes), 0::bigint, 'el simpatizante no lo ve');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.chat_mensajes), 0::bigint, 'desde otro club no se ve');

select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.filas($$delete from public.chat_mensajes$$), 1, 'quien organiza salidas modera el chat de la salida');

select * from finish();
rollback;
