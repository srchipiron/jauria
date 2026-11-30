-- Pruebas de la migración 86: logros (números para el catálogo y la vitrina del perfil). Uso: npm run test:db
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
grant execute on all functions in schema tests to anon, authenticated;

-- Sin vitrinas de pasadas anteriores de la prueba de recorrido (todo se deshace al acabar).
delete from public.logros_destacados;

-- Elena (socia de Viento Sur) ve los números de su club: tantos como miembros activos sin simpatizantes.
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.logros_del_club('c0000000-0000-4000-8000-000000000001')),
  (select count(*)::int from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000001' and activo and rol <> 'simpatizante'),
  'la gente del club ve los logros de su club, sin simpatizantes');
select is((select orden_alta from public.logros_del_club('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000001'),
  1, 'el presidente fue el primero en entrar');
select ok((select ruta_max from public.logros_del_club('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000006') > 0,
  'la ruta más larga a la que fue sale de las salidas celebradas');
select is((select count(*)::int from public.logros_del_club('c0000000-0000-4000-8000-000000000002')), 0, 'los de otro club no se ven');

-- El simpatizante no ve nada.
select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*)::int from public.logros_del_club('c0000000-0000-4000-8000-000000000001')), 0, 'el simpatizante no ve los logros');

-- La vitrina: cada uno la suya, hasta 3.
select tests.como('10000000-0000-4000-8000-000000000006');
insert into public.logros_destacados (club_id, claves) values ('c0000000-0000-4000-8000-000000000001', '{primera-ruta,fundador}');
select is((select claves from public.logros_destacados where usuario_id = '10000000-0000-4000-8000-000000000006'), '{primera-ruta,fundador}'::text[], 'guarda su vitrina');
select is(tests.error_de($$update public.logros_destacados set claves = '{a,b,c,d}' where usuario_id = '10000000-0000-4000-8000-000000000006'$$), '23514',
  'no caben más de 3');
select is(tests.error_de($$insert into public.logros_destacados (club_id, usuario_id, claves) values ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', '{fundador}')$$), '42501',
  'no pone la vitrina de otro');
-- Otro socio del club la ve; el simpatizante, no.
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.logros_destacados where club_id = 'c0000000-0000-4000-8000-000000000001'), 1, 'la ve la gente del club');
select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*)::int from public.logros_destacados), 0, 'el simpatizante no la ve');
reset role;

select * from finish();
rollback;
