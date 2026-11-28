-- Pruebas de la migración 66: no invitar a quien ya está dentro y direcciones reservadas. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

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

-- La secretaria (02) de Viento Sur invita.
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.pista_de($$insert into public.invitaciones (club_id, nombre, rol, email) values ('c0000000-0000-4000-8000-000000000001', 'Elena', 'socio', 'SOCIO@demo.test')$$),
  'JAU036', 'no se invita a quien ya es del club');
select is(tests.pista_de($$insert into public.invitaciones (club_id, nombre, rol, email) values ('c0000000-0000-4000-8000-000000000001', 'Nueva', 'socio', 'nueva@fuera.test')$$),
  null, 'a alguien de fuera, sí');

reset role;
select is(tests.pista_de($$insert into public.clubes (slug, nombre) values ('admin', 'Club con mala dirección')$$), '23514', 'la dirección «admin» está reservada');

select * from finish();
rollback;
