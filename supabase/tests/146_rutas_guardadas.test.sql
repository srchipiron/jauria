-- Pruebas de la migración 164: «Guardar para hacerla», solo de quien guarda. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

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

-- Dos salidas del club demo: una abierta con ruta y otra sin abrir.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, abierta, oficial, ruta, creado_por)
values ('30000000-0000-4000-8000-0000000001a1', 'c0000000-0000-4000-8000-000000000001', 'Abierta con ruta', now() - interval '5 days', 'Aquí', true, true,
        '[[36.8, -2.4], [36.9, -2.3]]'::jsonb, '10000000-0000-4000-8000-000000000001'),
       ('30000000-0000-4000-8000-0000000001a2', 'c0000000-0000-4000-8000-000000000001', 'Cerrada', now() - interval '5 days', 'Aquí', false, true,
        '[[36.8, -2.4], [36.9, -2.3]]'::jsonb, '10000000-0000-4000-8000-000000000001');
set local session_replication_role = origin;

-- Alguien de otro club (Cabo Mayor) guarda la abierta, pero no la cerrada.
select tests.como('10000000-0000-4000-8000-000000000021');
select is(tests.pista_de($$insert into public.rutas_guardadas (salida_id) values ('30000000-0000-4000-8000-0000000001a1')$$), null, 'guarda una ruta abierta');
select is(tests.pista_de($$insert into public.rutas_guardadas (salida_id) values ('30000000-0000-4000-8000-0000000001a2')$$), 'JAU159', 'una sin abrir no');
select isnt(tests.pista_de($$insert into public.rutas_guardadas (salida_id) values ('30000000-0000-4000-8000-0000000001a1')$$), null, 'ni la misma dos veces');
select isnt(tests.pista_de($$insert into public.rutas_guardadas (usuario_id, salida_id) values ('10000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-0000000001a1')$$), '42501', 'ni a nombre de otro');
select is((select count(*)::int from public.rutas_guardadas), 1, 've la suya');

-- Nadie más las ve.
select tests.como('10000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.rutas_guardadas), 0, 'el presidente del club de la ruta no ve quién la guardó');
reset role;
select is(has_table_privilege('anon', 'public.rutas_guardadas', 'select'), false, 'sin sesión no se lee nada');

select * from finish();
rollback;
