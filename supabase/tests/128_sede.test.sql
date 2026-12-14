-- Pruebas de la migración 144: la sede del club (abrir, cerrar, quién está). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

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
grant execute on function tests.club() to anon, authenticated;

-- Sin encender, no hay sede.
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$select public.sede_estado(tests.club())$$), 'JAU142', 'sin encender en «Web del club», no hay sede');
reset role;
update public.clubes set sede_activa = true where slug = 'demo';

-- Un socio sin llave no abre ni se da llave.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.sede_abrir(tests.club())$$), 'JAU145', 'sin llave no se abre');
select is(tests.error_de($$insert into public.sede_llaves (club_id, usuario_id) values (tests.club(), '10000000-0000-4000-8000-000000000006')$$), '42501',
  'un socio no se da llave a sí mismo');
select ok(not (public.sede_estado(tests.club()) ->> 'abierta')::boolean, 'empieza cerrada');

-- La junta le da llave.
select tests.como('10000000-0000-4000-8000-000000000002');
insert into public.sede_llaves (club_id, usuario_id) values (tests.club(), '10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.sede_llaves where club_id = tests.club()), 1, 'la junta da llave');

-- Con llave abre de un toque (se cierra sola de madrugada); una hora rara, no.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.sede_abrir(tests.club(), now() + interval '2 days')$$), 'JAU143', 'más de 18 horas, no');
select lives_ok($$select public.sede_abrir(tests.club())$$, 'con llave abre sin elegir hora');
select ok((public.sede_estado(tests.club()) ->> 'abierta')::boolean
          and (public.sede_estado(tests.club()) ->> 'hasta')::timestamptz between now() + interval '15 minutes' and now() + interval '18 hours',
  'abierta, con cierre solo antes de 18 horas');
select is((select count(*)::int from public.mis_avisos(tests.club()) where tipo = 'sede'), 0, 'quien abre no recibe aviso');

-- Los demás lo ven y les llega el aviso (en la app), hasta que miran la sede.
select tests.como('10000000-0000-4000-8000-000000000007');
select ok((public.sede_estado(tests.club()) ->> 'abierta')::boolean and not (public.sede_estado(tests.club()) ->> 'tengo_llave')::boolean,
  'otro socio la ve abierta (y no tiene llave)');
select is((select count(*)::int from public.mis_avisos(tests.club()) where tipo = 'sede'), 1, 'a otro socio le llega «Sede abierta»');
select public.marcar_visto('sede', tests.club());
select is((select count(*)::int from public.mis_avisos(tests.club()) where tipo = 'sede'), 0, 'al mirarla, se va el aviso');
select is(tests.error_de($$select public.sede_cerrar(tests.club())$$), 'JAU145', 'sin llave no se cierra');

-- La web lo enseña solo si el club quiere.
reset role;
set local role anon;
select is(public.sede_abierta_hasta(tests.club()), null, 'sin «Abierto ahora» en la web, no sale');
reset role;
update public.clubes set sede_en_la_web = true where slug = 'demo';
set local role anon;
select isnt(public.sede_abierta_hasta(tests.club()), null, 'con él, la web sabe que está abierta');
reset role;

-- Cerrar queda en el registro, con quién.
select tests.como('10000000-0000-4000-8000-000000000001');
select public.sede_cerrar(tests.club());
select is((select cerrada_por from public.sede_aperturas where club_id = tests.club()), '10000000-0000-4000-8000-000000000001'::uuid,
  'el registro dice quién cerró');

-- Si nadie cierra, se cierra sola a su hora.
select public.sede_abrir(tests.club(), now() + interval '1 hour');
reset role;
update public.sede_aperturas set hasta = now() - interval '1 minute' where club_id = tests.club() and cerrada_en is null;
select tests.como('10000000-0000-4000-8000-000000000007');
select ok(not (public.sede_estado(tests.club()) ->> 'abierta')::boolean, 'pasada la hora, cerrada');
select is((select count(*)::int from public.sede_aperturas where club_id = tests.club() and cerrada_por is null and cerrada_en is not null), 1,
  'y en el registro sale que se cerró sola');

select * from finish();
rollback;
