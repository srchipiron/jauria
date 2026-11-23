-- Pruebas del chat del club. Uso: npm run test:db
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

create function tests.filas(p_sql text) returns int language plpgsql as $$
declare
  v_filas int;
begin
  execute p_sql;
  get diagnostics v_filas = row_count;
  return v_filas;
end
$$;

-- Motoclub Viento Sur (c000…01): 02 junta · 04 jefe de ruta · 06 y 07 socios · 12 simpatizante. 22: socio del otro club.
-- La base local puede traer mensajes de haberla usado: la prueba parte de un chat vacío.
delete from public.chat_mensajes;


select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, texto) values ('c0000000-0000-4000-8000-000000000001', 'Hola a todos')$$),
          null, 'un socio escribe en el chat general');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'junta', 'Me cuelo')$$),
          '42501', 'pero no en el de la junta');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, texto, autor_id)
                           values ('c0000000-0000-4000-8000-000000000001', 'En nombre de otro', '10000000-0000-4000-8000-000000000007')$$),
          '42501', 'ni escribe en nombre de otro');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, texto) values ('c0000000-0000-4000-8000-000000000002', 'En otro club')$$),
          '42501', 'ni en el chat de otro club');

select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'junta', 'Tema de junta')$$),
          null, 'la junta escribe en su chat interno');
select is((select count(*) from public.chat_mensajes), 2::bigint, 'la junta ve los dos canales');

select tests.como('10000000-0000-4000-8000-000000000004');
select is((select string_agg(canal, ',') from public.chat_mensajes), 'general', 'el jefe de ruta ve el general, no el de la junta');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*) from public.chat_mensajes), 0::bigint, 'el simpatizante no ve el chat');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.chat_mensajes), 0::bigint, 'desde otro club no se ve nada');

-- Borrar: cada uno lo suyo; la junta modera.
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.filas($$delete from public.chat_mensajes where texto = 'Hola a todos'$$), 0, 'un socio no borra el mensaje de otro');
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.filas($$delete from public.chat_mensajes where texto = 'Hola a todos'$$), 1, 'la junta sí puede retirarlo');

reset role;
select set_config('request.jwt.claims', '', true);
select set_config('role', 'anon', true);
select is(tests.error_de('select 1 from public.chat_mensajes'), '42501', 'sin sesión no hay chat');

select * from finish();
rollback;
