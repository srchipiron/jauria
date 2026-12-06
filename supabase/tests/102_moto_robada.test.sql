-- Pruebas de la migración 118: ficha antirrobo y cartel de «moto robada».
-- Uso: npm run test:db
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
create function tests.moto_de(p_usuario uuid) returns uuid language sql security definer as $$
  select id from public.motos where usuario_id = p_usuario order by principal desc limit 1
$$;
create function tests.cartel_de(p_moto uuid) returns text language sql security definer as $$
  select cartel from public.motos_antirrobo where moto_id = p_moto
$$;
grant execute on function tests.moto_de(uuid), tests.cartel_de(uuid) to anon, authenticated;

-- Elena (…06) apunta la ficha de su moto.
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok(format($$insert into public.motos_antirrobo (moto_id, bastidor, color, senas)
                         values (%L, 'jyarm 06e0-5a123456', 'Azul', 'Pegatina del club en el colín')$$,
                       tests.moto_de('10000000-0000-4000-8000-000000000006')),
  'cada uno apunta la ficha de su moto');
select is((select bastidor from public.motos_antirrobo), 'JYARM06E05A123456', 'el bastidor se guarda limpio');
select throws_ok(format($$update public.motos_antirrobo set bastidor = 'OOOO1234567' where moto_id = %L$$,
                        tests.moto_de('10000000-0000-4000-8000-000000000006')),
  'P0001', null, 'un bastidor con O no vale');
select throws_ok(format($$insert into public.motos_antirrobo (moto_id, color) values (%L, 'Rojo')$$,
                        tests.moto_de('10000000-0000-4000-8000-000000000007')),
  'P0001', 'Esa moto no es tuya.', 'la de otro, no');
reset role;

select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.motos_antirrobo), 0, 'la ficha de otro no se ve');
reset role;

-- Sin robar, el cartel no enseña nada; robada, sí (sin cuenta); recuperada, nada otra vez.
set local role anon;
select is(public.moto_robada(tests.cartel_de(tests.moto_de('10000000-0000-4000-8000-000000000006'))), null, 'sin robo no hay cartel');
reset role;

select tests.como('10000000-0000-4000-8000-000000000006');
update public.motos_antirrobo set robada_en = '2026-12-05', robada_donde = 'Calle Real, Berja', contacto = '600111222';
reset role;
set local role anon;
select is(public.moto_robada(tests.cartel_de(tests.moto_de('10000000-0000-4000-8000-000000000006'))) ->> 'color', 'Azul', 'robada, el cartel se ve sin cuenta');
select is(public.moto_robada('00000000000000000000000000000000'), null, 'con un cartel inventado, nada');
reset role;

select tests.como('10000000-0000-4000-8000-000000000006');
update public.motos_antirrobo set robada_en = null;
select is((select robada_donde from public.motos_antirrobo), null, 'recuperada, se quita lo del robo');
select ok(public.mis_datos() -> 'antirrobo' @> '[{"color": "Azul"}]', 'y se la lleva en sus datos');
reset role;

select * from finish();
rollback;
