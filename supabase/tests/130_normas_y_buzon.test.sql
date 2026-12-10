-- Pruebas de la migración 146: normas con puntos y buzón anónimo. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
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
grant execute on function tests.error_de(text) to anon, authenticated, service_role;
create function tests.club() returns uuid language sql as $$ select id from public.clubes where slug = 'demo' $$;

reset role;
update public.clubes set normas_activas = true, buzon_activo = true where slug = 'demo';

-- NORMAS. Un socio no escribe normas; la junta sí.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.normas (club_id, numero, texto, puntos) values (tests.club(), 1, 'Casco siempre', 3)$$), '42501',
  'un socio no escribe normas');
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into public.normas (club_id, numero, texto, puntos) values (tests.club(), 1, '  ', 3)$$), 'JAU149', 'sin texto, no');
insert into public.normas (club_id, numero, texto, puntos) values (tests.club(), 1, 'Casco siempre, también en la sede', 3);
insert into public.normas (club_id, numero, texto, puntos) values (tests.club(), 2, 'Nada de adelantar al jefe de ruta', 5);

-- Puntos: empieza con 15.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(public.puntos_del_carne(tests.club()), 15, 'empieza con 15 puntos');
select is(public.puntos_del_carne(tests.club(), '10000000-0000-4000-8000-000000000007'), null, 'no ve los puntos de otro');
select is(tests.error_de(format($$select public.poner_falta(tests.club(), '10000000-0000-4000-8000-000000000007', %L)$$,
  (select id from public.normas where numero = 1))), '42501', 'un socio no apunta faltas');

-- La junta apunta una falta; a sí misma, no.
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de(format($$select public.poner_falta(tests.club(), '10000000-0000-4000-8000-000000000002', %L)$$,
  (select id from public.normas where numero = 1))), 'JAU150', 'la junta no se apunta faltas a sí misma');
select lives_ok(format($$select public.poner_falta(tests.club(), '10000000-0000-4000-8000-000000000006', %L, 'En la salida del domingo')$$,
  (select id from public.normas where numero = 2)), 'la junta apunta una falta');
select is(public.puntos_del_carne(tests.club(), '10000000-0000-4000-8000-000000000006'), 10, 'la junta ve que le quedan 10');

-- El afectado: sus puntos, su falta y el aviso; otro socio no ve nada.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(public.puntos_del_carne(tests.club()), 10, 'le quedan 10');
select is((select count(*)::int from public.mis_avisos(tests.club()) where tipo = 'falta'), 1, 'le llega el aviso en la app');
select public.marcar_visto('normas', tests.club());
select is((select count(*)::int from public.mis_avisos(tests.club()) where tipo = 'falta'), 0, 'al mirar las normas se va el aviso');
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.faltas), 0, 'otro socio no ve la falta');
-- Al año vuelven los puntos.
reset role;
update public.faltas set caduca_en = now() - interval '1 minute';
select tests.como('10000000-0000-4000-8000-000000000006');
select is(public.puntos_del_carne(tests.club()), 15, 'al año vuelven los puntos');

-- BUZÓN. Un socio escribe a la junta y otro solo a la presidencia.
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok($$select public.buzon_enviar(tests.club(), 'La nevera huele raro', 'junta')$$, 'un socio escribe a la junta');
select lives_ok($$select public.buzon_enviar(tests.club(), 'Algo de un miembro de la junta', 'presidencia')$$, 'y otro solo a la presidencia');
select is(tests.error_de($$select autor_id from public.buzon$$), '42501', 'ni quien escribe puede leer el autor');

-- La junta (Lucía) ve el primero, no el de la presidencia, ni quién es; le llega el aviso.
select tests.como('10000000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.buzon), 1, 'la junta ve solo el de la junta');
select is(tests.error_de($$select autor_id from public.buzon$$), '42501', 'la junta no puede saber quién lo escribió');
select is((select cuantos from public.mis_avisos(tests.club()) where tipo = 'buzon'), 1, 'a la junta le llega el aviso (1)');
select public.buzon_responder((select id from public.buzon), 'Gracias, la limpiamos el sábado');

-- El presidente ve los dos.
select tests.como('10000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.buzon), 2, 'el presidente ve los dos');

-- Quien escribió ve la respuesta y le llega aviso.
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select respuesta from public.buzon_mios(tests.club()) where para = 'junta'), 'Gracias, la limpiamos el sábado', 've la respuesta');
select is((select count(*)::int from public.mis_avisos(tests.club()) where tipo = 'buzon_respuesta'), 1, 'y le llega aviso');

select * from finish();
rollback;
