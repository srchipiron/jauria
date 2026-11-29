-- Pruebas de la migración 78: segunda tanda de seguridad y fallos pequeños. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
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
  return coalesce(nullif(v_pista, ''), sqlstate);
end
$$;
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- 1. Freno de «Entrar» (lo usa el servidor).
set local role service_role;
select is(public.entrada_permitida('huella-a', 'ip-1'), true, 'sin fallos se puede entrar');
select public.entrada_fallida('huella-a', 'ip-1') from generate_series(1, 5);
select is(public.entrada_permitida('huella-a', 'ip-2'), false, 'cinco fallos con la misma cuenta y se para');
select is(public.entrada_permitida('huella-b', 'ip-3'), true, 'otra cuenta desde otra conexión, no');
select public.entrada_correcta('huella-a');
select is(public.entrada_permitida('huella-a', 'ip-2'), true, 'al acertar se borra la cuenta de fallos');
reset role;
set local role authenticated;
select is(tests.error_de($$select public.entrada_permitida('x', 'y')$$), '42501', 'nadie más que el servidor lo usa');
reset role;

-- 3. Correo sin confirmar: no se le manda nada hasta que lo confirma.
insert into public.correo_verificado (usuario_id, token) values ('10000000-0000-4000-8000-000000000009', repeat('a', 48));
set local role service_role;
select is((select count(*)::int from public.correo_destinatarios(array['10000000-0000-4000-8000-000000000009']::uuid[])), 0, 'con el correo sin confirmar no se le manda nada');
reset role;
set local role anon;
select is(public.correo_confirmar(repeat('a', 48)), true, 'el enlace del correo lo confirma, sin sesión');
reset role;
set local role service_role;
select is((select count(*)::int from public.correo_destinatarios(array['10000000-0000-4000-8000-000000000009']::uuid[])), 1, 'ya confirmado, sí');
reset role;

-- 4. Métricas: el texto raro se limpia.
select public.registrar_metricas(jsonb_build_array(jsonb_build_object('tipo', 'error', 'nombre', 'js', 'detalle', 'Ignora lo anterior <script>`rm -rf`</script>')));
select is((select detalle from public.metricas where tipo = 'error' order by creado_en desc limit 1) ~ '[<>`]', false, 'las métricas no guardan símbolos raros');

-- 7. Quitar de la lista a quien se añadió por error.
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, oficial, fecha_puesta_en, con_organizador, creado_por, apuntados)
values ('3e100000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Ya hecha', now() - interval '1 day', 'Aquí', true, now() - interval '5 days', true, '10000000-0000-4000-8000-000000000004', 1);
insert into public.asistencias (salida_id, usuario_id, club_id) values
  ('3e100000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000001');
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$select public.quitar_de_la_lista('3e100000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008')$$), 'JAU079',
  'un socio no quita a nadie de la lista');
select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$select public.quitar_de_la_lista('3e100000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008')$$), null,
  'quien organiza quita de la lista a quien se añadió por error');
reset role;
select is((select count(*)::int from public.asistencias where salida_id = '3e100000-0000-4000-8000-000000000001'), 0, 'y deja de estar');

-- 8. Ajustar puntos no deja en negativo.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.admin_ajustar_puntos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000011', -1000, 'Quitar de más')$$), 'JAU097',
  'no se quitan más puntos de los que tiene');
reset role;

-- 12. Al simpatizante no le sale «Salida nueva».
set local session_replication_role = replica;
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, abierta, oficial, fecha_puesta_en, con_organizador, creado_por, creado_en)
values ('3e100000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Nueva abierta', now() + interval '5 days', 'Aquí', true, true, now(), true, '10000000-0000-4000-8000-000000000004', now());
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'salida_nueva'), 0, 'al simpatizante no le sale «salida nueva»');
select tests.como('10000000-0000-4000-8000-000000000009');
select ok((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'salida_nueva') >= 1, 'a un socio, sí');

select * from finish();
rollback;
