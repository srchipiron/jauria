-- Pruebas de la migración 43: comercios amigos del club. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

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
grant execute on function tests.error_de(text) to anon, authenticated;

-- Viento Sur (c…01): la secretaria 02 publica noticias; el socio 06 no. Cabo Mayor es c…02.
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$insert into public.comercios (id, club_id, nombre, categoria, descuento, publico) values
  ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Taller El Pistón', 'taller', '10 % en mano de obra', true),
  ('d0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Bar La Curva', 'comer', 'Café gratis', false)$$),
  null, 'la junta da de alta comercios');
select is(tests.error_de($$insert into public.comercios (club_id, nombre, logo_ruta) values
  ('c0000000-0000-4000-8000-000000000001', 'Con logo ajeno', 'c0000000-0000-4000-8000-000000000002/x.webp')$$),
  'JAU050', 'el logo tiene que ser de este club');
select is(tests.error_de($$insert into public.comercios (club_id, nombre) values ('c0000000-0000-4000-8000-000000000002', 'Ajeno')$$),
  '42501', 'no da de alta comercios en otro club');

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.comercios where club_id = 'c0000000-0000-4000-8000-000000000001'), 2,
  'un socio ve todos los de su club');
select is(tests.error_de($$insert into public.comercios (club_id, nombre) values ('c0000000-0000-4000-8000-000000000001', 'Mío')$$),
  '42501', 'un socio no da de alta comercios');
update public.comercios set nombre = 'Cambiado' where id = 'd0000000-0000-4000-8000-000000000001';
select is((select nombre from public.comercios where id = 'd0000000-0000-4000-8000-000000000001'), 'Taller El Pistón',
  'un socio no los cambia');

-- Alguien de otro club (Cabo Mayor) solo ve los públicos.
select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*)::int from public.comercios where club_id = 'c0000000-0000-4000-8000-000000000001'), 1,
  'de otro club solo se ven los públicos');

reset role;
set local role anon;
select is((select count(*)::int from public.comercios where club_id = 'c0000000-0000-4000-8000-000000000001'), 1,
  'sin sesión, solo los públicos');
select is(tests.error_de($$select creado_por from public.comercios$$), '42501', 'sin sesión no se ve quién lo dio de alta');

select * from finish();
