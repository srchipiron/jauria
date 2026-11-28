-- Pruebas de la migración 70: la matrícula es privada. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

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
create table tests.datos as
select (select id from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006' and principal) as moto_elena,
       (select id from public.motos where usuario_id = '10000000-0000-4000-8000-000000000007' and principal) as moto_javi,
       (select a.salida_id from public.asistencias a join public.salidas s on s.id = a.salida_id
         where a.usuario_id = '10000000-0000-4000-8000-000000000006' and s.club_id = 'c0000000-0000-4000-8000-000000000001' limit 1) as salida;
grant select on tests.datos to authenticated;

-- Elena (06) pone la matrícula de su moto.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.pista_de(format($$insert into public.motos_reservado (moto_id, matricula) values (%L, '1234BCD')$$, (select moto_elena from tests.datos))), null, 'pone su matrícula');
select is(tests.pista_de(format($$insert into public.motos_reservado (moto_id, matricula) values (%L, '9999ZZZ')$$, (select moto_javi from tests.datos))), 'JAU038', 'no se la pone a la moto de otro');
select is(tests.pista_de(format($$update public.motos_reservado set matricula = 'con espacios' where moto_id = %L$$, (select moto_elena from tests.datos))), '23514', 'solo letras y números');
select isnt((select salida from tests.datos), null, 'Elena va a alguna salida del club (dato de ejemplo)');
select is((select count(*)::int from public.matriculas_de_salida((select salida from tests.datos))), 0, 'una socia rasa no saca matrículas de la salida, ni la suya');

-- Un compañero no la ve.
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.motos_reservado), 0, 'un compañero no ve la matrícula de otro');
-- La junta sin «organizar salidas»… en este club la junta organiza; el jefe de ruta (04) también: la ven en la salida.
select tests.como('10000000-0000-4000-8000-000000000004');
select is((select count(*)::int from public.motos_reservado), 0, 'quien organiza tampoco lee la tabla');
select is((select matricula from public.matriculas_de_salida((select salida from tests.datos)) where usuario_id = '10000000-0000-4000-8000-000000000006'), '1234BCD',
  'pero ve la de quien va a la salida');
-- Alguien de otro club, nada.
select tests.como((select m.usuario_id from public.miembros m join public.clubes c on c.id = m.club_id where c.slug = 'ejemplo-norte' and m.rol = 'presidente' limit 1));
select is((select count(*)::int from public.matriculas_de_salida((select salida from tests.datos))), 0, 'el presidente de otro club no ve nada');
reset role;
select is(has_table_privilege('anon', 'public.motos_reservado', 'select'), false, 'sin sesión no se lee');

select * from finish();
rollback;
