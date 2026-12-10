-- Pruebas de la migración 145: la nevera de la sede. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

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

-- Sin encender, no se apunta nada.
reset role;
set local session_replication_role = replica;
insert into public.nevera_productos (id, club_id, nombre, precio_centimos, quedan)
values ('20000000-0000-4000-8000-0000000000a1', tests.club(), 'Agua', 100, 2);
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.nevera_tomar('20000000-0000-4000-8000-0000000000a1')$$), 'JAU147', 'sin encender la nevera, no se apunta');
reset role;
update public.clubes set nevera_activa = true where slug = 'demo';

-- Un socio no pone productos; la junta sí, y bien.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.nevera_productos (club_id, nombre, precio_centimos) values (tests.club(), 'Cerveza', 150)$$), '42501',
  'un socio no pone productos');
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into public.nevera_productos (club_id, nombre, precio_centimos) values (tests.club(), '  ', 150)$$), 'JAU146',
  'sin nombre, no');
select is(tests.error_de($$insert into public.nevera_productos (club_id, nombre, precio_centimos, foto) values (tests.club(), 'Coca', 150, 'otro/g.x.webp')$$), 'JAU146',
  'una foto de fuera, no');
select lives_ok($$insert into public.nevera_productos (club_id, nombre, precio_centimos) values (tests.club(), 'Cerveza', 150)$$, 'la junta pone una cerveza (sin contar)');

-- El socio coge: se descuenta y suma lo que debe.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(public.nevera_tomar('20000000-0000-4000-8000-0000000000a1'), 100, 'apunta un agua: debe 1 €');
select is(public.nevera_tomar((select id from public.nevera_productos where nombre = 'Cerveza'), 2), 400, 'y dos cervezas: debe 4 €');
select is((select quedan from public.nevera_productos where nombre = 'Agua'), 1, 'queda un agua');
select is(tests.error_de($$select public.nevera_tomar('20000000-0000-4000-8000-0000000000a1', 5)$$), 'JAU147', 'no se cogen más de los que quedan');

-- Deshacer: solo lo suyo.
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.nevera_consumos), 0, 'otro socio no ve lo que debe el primero');
select is(tests.error_de(format($$select public.nevera_deshacer(%L)$$, (select id from public.nevera_consumos limit 1))), 'JAU148', 'ni lo deshace');
select tests.como('10000000-0000-4000-8000-000000000006');
select public.nevera_deshacer((select id from public.nevera_consumos where nombre = 'Agua'));
select is((select quedan from public.nevera_productos where nombre = 'Agua'), 2, 'deshace el agua y vuelve a la nevera');

-- Saldar: solo la junta.
select is(tests.error_de($$select public.nevera_saldar(tests.club(), '10000000-0000-4000-8000-000000000006')$$), '42501', 'un socio no se da por pagado');
select tests.como('10000000-0000-4000-8000-000000000002');
select is(public.nevera_saldar(tests.club(), '10000000-0000-4000-8000-000000000006'), 300, 'la junta lo da por pagado: 3 €');

select * from finish();
rollback;
