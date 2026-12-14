-- Pruebas de la migración 147: aforo de la sede y código de barras en la nevera. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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
update public.clubes set sede_activa = true, nevera_activa = true where slug = 'demo';

-- Cerrada, nadie entra.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.sede_entrar(tests.club())$$), 'JAU153', 'con la sede cerrada no se entra');

-- La junta abre y pone aforo de 2.
select tests.como('10000000-0000-4000-8000-000000000002');
select public.sede_abrir(tests.club());
select is(tests.error_de($$select public.sede_poner_aforo(tests.club(), 0)$$), 'JAU153', 'aforo de 0, no');
select public.sede_poner_aforo(tests.club(), 2);

-- Entran dos; el tercero no cabe. Entrar dos veces no cuenta doble.
select tests.como('10000000-0000-4000-8000-000000000006');
select public.sede_entrar(tests.club());
select public.sede_entrar(tests.club());
select is(tests.error_de($$select public.sede_entrar(tests.club(), '10000000-0000-4000-8000-000000000007')$$), '42501', 'un socio no apunta a otro');
select tests.como('10000000-0000-4000-8000-000000000007');
select public.sede_entrar(tests.club());
select is((select count(*)::int from public.sede_presencias where salio_en is null), 2, 'hay dos dentro (entrar dos veces no cuenta doble)');
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$select public.sede_entrar(tests.club())$$), 'JAU153', 'llena: el tercero no entra');

-- Uno se va y entra el tercero; la junta saca a otro a mano.
select tests.como('10000000-0000-4000-8000-000000000007');
select public.sede_salir(tests.club());
select tests.como('10000000-0000-4000-8000-000000000008');
select lives_ok($$select public.sede_entrar(tests.club())$$, 'al irse uno, entra otro');
select tests.como('10000000-0000-4000-8000-000000000002');
select public.sede_salir(tests.club(), '10000000-0000-4000-8000-000000000008');
select is((select count(*)::int from public.sede_presencias where salio_en is null), 1, 'la junta saca a alguien a mano');

-- Al cerrar, salen todos.
select public.sede_cerrar(tests.club());
select is((select count(*)::int from public.sede_presencias where salio_en is null), 0, 'al cerrar salen todos');

-- Nevera: código de barras, único por club.
insert into public.nevera_productos (club_id, nombre, precio_centimos, codigo) values (tests.club(), 'Cerveza', 150, '8410793210118');
select is(tests.error_de($$insert into public.nevera_productos (club_id, nombre, precio_centimos, codigo) values (tests.club(), 'Otra', 150, '8410793210118')$$), '23505',
  'el mismo código no vale para dos productos');
select is(tests.error_de($$insert into public.nevera_productos (club_id, nombre, precio_centimos, codigo) values (tests.club(), 'Rara', 150, 'a b')$$), '23514',
  'un código raro, no');
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select codigo from public.nevera_productos where nombre = 'Cerveza'), '8410793210118', 'los del club ven el código');

select * from finish();
rollback;
