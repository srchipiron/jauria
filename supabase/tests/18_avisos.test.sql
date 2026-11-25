-- Pruebas de los comentarios en las noticias y de los avisos de lo no visto. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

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

-- Motoclub Viento Sur (c000…01): 04 jefa de ruta · 07 y 09 socios · 12 simpatizante. 22: otro club.
-- Noticia …004 (solo socios) y salida …001 del Motoclub Viento Sur.
delete from public.chat_mensajes;
delete from public.chat_vistos;

-- Comentarios en las noticias
select tests.como('10000000-0000-4000-8000-000000000009');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, noticia_id, texto)
                           values ('c0000000-0000-4000-8000-000000000001', 'noticia', '20000000-0000-4000-8000-000000000004', 'Yo quiero una XL')$$),
          null, 'un socio comenta una noticia');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, texto)
                           values ('c0000000-0000-4000-8000-000000000001', 'noticia', 'Sin noticia')$$),
          '23514', 'un comentario tiene que decir de qué noticia es');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*) from public.chat_mensajes where canal = 'noticia'), 0::bigint, 'el simpatizante no ve los comentarios');

select tests.como('10000000-0000-4000-8000-000000000022');
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, noticia_id, texto)
                           values ('c0000000-0000-4000-8000-000000000002', 'noticia', '20000000-0000-4000-8000-000000000004', 'Desde fuera')$$),
          '42501', 'desde otro club no se comenta');

select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.filas($$delete from public.chat_mensajes where canal = 'noticia'$$), 0, 'quien organiza salidas no modera los comentarios');

-- Avisos
select tests.como('10000000-0000-4000-8000-000000000007');
select ok(exists (select 1 from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'noticia' and ref = '20000000-0000-4000-8000-000000000004'),
          'una noticia sin abrir sale en los avisos');
select is((select count(*) from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'comentarios'), 0::bigint,
          'los comentarios de una noticia que no sigue no avisan');
select public.marcar_visto('noticia', '20000000-0000-4000-8000-000000000004');
select ok(not exists (select 1 from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'noticia' and ref = '20000000-0000-4000-8000-000000000004'),
          'al abrirla deja de avisar');
-- 07 escribe en la salida (la sigue desde entonces). Las marcas se echan atrás una hora: en una transacción, now() no avanza.
select is(tests.error_de($$insert into public.chat_mensajes (club_id, canal, salida_id, texto)
                           values ('c0000000-0000-4000-8000-000000000001', 'salida', '30000000-0000-4000-8000-000000000001', '¿A qué hora?')$$),
          null, 'un socio pregunta en una salida');
reset role;
update public.chat_vistos set visto_en = visto_en - interval '1 hour';

select tests.como('10000000-0000-4000-8000-000000000009');
insert into public.chat_mensajes (club_id, canal, texto) values ('c0000000-0000-4000-8000-000000000001', 'general', 'Buenas');
insert into public.chat_mensajes (club_id, canal, salida_id, texto) values ('c0000000-0000-4000-8000-000000000001', 'salida', '30000000-0000-4000-8000-000000000001', 'A las 9');
insert into public.chat_mensajes (club_id, canal, noticia_id, texto) values ('c0000000-0000-4000-8000-000000000001', 'noticia', '20000000-0000-4000-8000-000000000004', 'Y otra M');

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select array_agg(tipo || ':' || cuantos order by tipo) from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo not in ('noticia', 'salida_nueva')),
          array['comentarios:2', 'general:1', 'salida:1'],
          'avisa del chat general, de la salida que sigue y de los comentarios de la noticia que abrió');
select public.marcar_visto('general', 'c0000000-0000-4000-8000-000000000001');
select ok(not exists (select 1 from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'general'), 'al abrir el chat deja de avisar');

insert into public.preferencias_avisos (chat_salidas, noticias) values (false, false);
select is((select count(*) from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo in ('salida', 'noticia')), 0::bigint,
          'con esos avisos apagados, no salen');
select is((select count(*) from public.chat_vistos where usuario_id <> '10000000-0000-4000-8000-000000000007'), 0::bigint,
          'cada uno ve solo sus marcas');

select tests.como('10000000-0000-4000-8000-000000000009');
select is((select count(*) from public.preferencias_avisos), 0::bigint, 'las preferencias de otro no se ven');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*) from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo in ('general', 'comentarios', 'salida')), 0::bigint,
          'al simpatizante no le avisan de chats que no puede leer');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.mis_avisos('c0000000-0000-4000-8000-000000000001')), 0::bigint, 'desde otro club no hay avisos de este');

reset role;
set local role anon;
select is(tests.error_de($$select public.marcar_visto('general', 'c0000000-0000-4000-8000-000000000001')$$), '42501', 'sin sesión no se marca nada');

select * from finish();
rollback;
