-- Pruebas de la migración 139: en la primera hora de una salida que hay que abrir, la moto del día solo la votan quienes
-- han llegado. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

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

-- Una salida de Elena (…06) que hay que abrir, empezada hace 20 minutos. Apuntados: Elena, Javi (…07) y Nuria (…08).
-- Han llegado Elena y Javi; Nuria no.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, oficial, creado_en, fecha_puesta_en,
                            con_organizador, abrir_obligatorio, estado)
values ('3f139000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Recién empezada', now() - interval '20 minutes',
        'Gasolinera', '10000000-0000-4000-8000-000000000006', true, now() - interval '3 days', now() - interval '3 days', true, true, 'programada');
insert into public.asistencias (salida_id, usuario_id, club_id)
select '3f139000-0000-4000-8000-000000000001', u, 'c0000000-0000-4000-8000-000000000001'
  from unnest(array['10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000007',
                    '10000000-0000-4000-8000-000000000008']::uuid[]) u;
insert into public.llegadas (salida_id, usuario_id, club_id, donde)
select '3f139000-0000-4000-8000-000000000001', u, 'c0000000-0000-4000-8000-000000000001', 'encuentro'
  from unnest(array['10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000007']::uuid[]) u;
set local session_replication_role = origin;

select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$insert into public.votos_moto_del_dia (salida_id, elegido_id)
                           values ('3f139000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')$$),
          'JAU073', 'quien no ha llegado no vota en la primera hora');
reset role;

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$insert into public.votos_moto_del_dia (salida_id, elegido_id)
                           values ('3f139000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008')$$),
          'JAU073', 'ni se puede votar a quien no ha llegado');
select is(tests.error_de($$insert into public.votos_moto_del_dia (salida_id, elegido_id)
                           values ('3f139000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')$$),
          null, 'quien ha llegado vota a otro que ha llegado');
reset role;

-- En una salida normal (sin abrir), estar apuntado sigue valiendo mientras no se pase lista.
set local session_replication_role = replica;
update public.salidas set abrir_obligatorio = false where id = '3f139000-0000-4000-8000-000000000001';
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$insert into public.votos_moto_del_dia (salida_id, elegido_id)
                           values ('3f139000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')$$),
          null, 'en una salida normal vota quien está apuntado');

select * from finish();
rollback;
