-- Pruebas de la migración 150: el material del club (banderola, chalecos…) y quién lo tiene. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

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

-- Sin encender, no se lleva nada.
reset role;
set local session_replication_role = replica;
insert into public.material (id, club_id, nombre, cantidad, donde)
values ('20000000-0000-4000-8000-0000000000b1', tests.club(), 'Banderola', 1, 'Armario de la sede');
set local session_replication_role = origin;
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.material_llevar('20000000-0000-4000-8000-0000000000b1')$$), 'JAU155', 'sin encender el material, no se lleva');
reset role;
update public.clubes set material_activo = true where slug = 'demo';

-- Un socio no pone material; la junta sí, y bien.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.material (club_id, nombre) values (tests.club(), 'Carpa')$$), '42501', 'un socio no pone material');
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into public.material (club_id, nombre, cantidad) values (tests.club(), ' ', 3)$$), 'JAU155', 'sin nombre, no');
select is(tests.error_de($$insert into public.material (club_id, nombre, foto) values (tests.club(), 'Carpa', 'otro/g.x.webp')$$), 'JAU155', 'una foto de fuera, no');
select lives_ok($$insert into public.material (club_id, nombre, cantidad, donde) values (tests.club(), 'Chalecos', 10, 'Caja azul')$$, 'la junta apunta diez chalecos');

-- Llevar: lo que queda baja; la banderola, una sola, no se la llevan dos.
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok($$select public.material_llevar('20000000-0000-4000-8000-0000000000b1')$$, 'un socio se lleva la banderola');
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$select public.material_llevar('20000000-0000-4000-8000-0000000000b1')$$), 'JAU154', 'otro ya no puede: está prestada');
select is((select count(*)::int from public.material_prestamos where devuelto_en is null), 1, 'y todos ven quién la tiene');
select is(tests.error_de($$select public.material_llevar((select id from public.material where nombre = 'Chalecos'), 1, '10000000-0000-4000-8000-000000000006')$$), '42501',
  'un socio no apunta material a otro');
select is(tests.error_de($$select public.material_devolver((select id from public.material_prestamos limit 1))$$), '42501', 'ni devuelve lo de otro');

-- La junta apunta por otro y devuelve.
select tests.como('10000000-0000-4000-8000-000000000002');
select lives_ok($$select public.material_llevar((select id from public.material where nombre = 'Chalecos'), 4, '10000000-0000-4000-8000-000000000007')$$,
  'la junta apunta cuatro chalecos a otro socio');
select is(tests.error_de($$select public.material_llevar((select id from public.material where nombre = 'Chalecos'), 7)$$), 'JAU154', 'quedan seis: siete no');
select tests.como('10000000-0000-4000-8000-000000000006');
select public.material_devolver((select p.id from public.material_prestamos p join public.material m on m.id = p.material_id where m.nombre = 'Banderola'));
select is((select count(*)::int from public.material_prestamos where devuelto_en is null), 1, 'devuelve la banderola: solo quedan los chalecos fuera');

select * from finish();
rollback;
