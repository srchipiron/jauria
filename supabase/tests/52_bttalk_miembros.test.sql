-- Pruebas de la migración 62: quién tiene BT Talk y sus teléfonos para quien lleva la radio. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Viento Sur (c…01): el socio 06 marca que tiene BT Talk; el 07 no. La secretaria 02 lleva la radio.
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok($$insert into public.perfiles_reservados (usuario_id, telefono, bttalk) values ('10000000-0000-4000-8000-000000000006', '600111222', true)
  on conflict (usuario_id) do update set telefono = excluded.telefono, bttalk = excluded.bttalk$$, 'cada uno marca que tiene BT Talk');
select is((select count(*)::int from public.radio_bttalk('c0000000-0000-4000-8000-000000000001')), 0, 'un socio no ve la lista');

select tests.como('10000000-0000-4000-8000-000000000007');
select lives_ok($$insert into public.perfiles_reservados (usuario_id, telefono, bttalk) values ('10000000-0000-4000-8000-000000000007', '600333444', false)
  on conflict (usuario_id) do update set telefono = excluded.telefono, bttalk = excluded.bttalk$$, 'otro sin BT Talk');

select tests.como('10000000-0000-4000-8000-000000000002');
select is((select telefono from public.radio_bttalk('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000006'),
  '600111222', 'quien lleva la radio ve el teléfono de quien tiene BT Talk');
select is((select telefono from public.radio_bttalk('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000007'),
  null, 'y no el de quien no la tiene');
select is((select count(*)::int from public.radio_bttalk('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000012'),
  0, 'los simpatizantes no salen');

select * from finish();
rollback;
