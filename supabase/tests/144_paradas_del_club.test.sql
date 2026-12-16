-- Pruebas de la migración 162: las paradas de siempre del club. Se apuntan solas al guardar las paradas de una salida,
-- sin contar dos veces la misma salida; las ve quien prepara salidas y las quita quien las organiza. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Viento Sur (…c1): la salida de los pueblos blancos (…301) con desayuno y repostaje.
update public.salidas set paradas = '[{"tipo":"desayuno","km":30,"minutos":45,"sitio":"Bar La Parada"},
  {"tipo":"repostaje","km":60,"minutos":15,"sitio":"Repsol de Berja"},{"tipo":"cafe","km":70,"minutos":20,"sitio":null}]'
where id = '30000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.paradas_del_club where club_id = 'c0000000-0000-4000-8000-000000000001'), 2,
  'los dos sitios escritos entran en la lista del club (el café sin sitio, no)');

-- Editarla con el mismo bar (escrito de otra forma) y una comida nueva: el bar no cuenta otra vez.
update public.salidas set paradas = '[{"tipo":"desayuno","km":25,"minutos":45,"sitio":"  bar la parada "},
  {"tipo":"comida","km":80,"minutos":90,"sitio":"Venta El Puerto"}]'
where id = '30000000-0000-4000-8000-000000000001';
select is((select veces from public.paradas_del_club where sitio = 'Bar La Parada'), 1, 'editar la misma salida no suma');
select is((select count(*)::int from public.paradas_del_club where club_id = 'c0000000-0000-4000-8000-000000000001'), 3,
  'la comida nueva entra; lo quitado de la salida sigue en la lista');

-- Otra salida del club con el mismo bar: suma una.
update public.salidas set paradas = '[{"tipo":"desayuno","km":20,"minutos":45,"sitio":"BAR LA PARADA"}]'
where id = '30000000-0000-4000-8000-000000000003';
select is((select veces from public.paradas_del_club where sitio = 'Bar La Parada'), 2, 'otra salida con el mismo bar suma una vez');
-- El mismo nombre con otro tipo es otra parada.
update public.salidas set paradas = '[{"tipo":"cafe","km":20,"minutos":20,"sitio":"Bar La Parada"}]'
where id = '30000000-0000-4000-8000-000000000002';
select is((select count(*)::int from public.paradas_del_club where club_id = 'c0000000-0000-4000-8000-000000000001'), 4,
  'el mismo sitio para un café es otra parada');

-- Quién las ve.
select tests.como('10000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.paradas_del_club), 4, 'el presidente ve las de su club');
reset role;
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.paradas_del_club), 4, 'un socio también las ve (propone salidas libres)');
delete from public.paradas_del_club;
reset role;
select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*)::int from public.paradas_del_club), 0, 'el simpatizante no las ve');
reset role;
select tests.como('10000000-0000-4000-8000-000000000021');
select is((select count(*)::int from public.paradas_del_club), 0, 'otro club no las ve');
reset role;

-- Nadie las escribe a mano.
select is((select count(*)::int from public.paradas_del_club where club_id = 'c0000000-0000-4000-8000-000000000001'), 4,
  'el socio no puede quitarlas (solo quien organiza salidas)');
select tests.como('10000000-0000-4000-8000-000000000001');
select throws_ok($$insert into public.paradas_del_club (club_id, tipo, sitio) values ('c0000000-0000-4000-8000-000000000001', 'cafe', 'Otro')$$,
  '42501', null, 'no se apuntan a mano');
select throws_ok($$update public.paradas_del_club set veces = 99$$, '42501', null, 'ni se cambian a mano');
-- Quien organiza salidas quita una.
delete from public.paradas_del_club where sitio = 'Venta El Puerto';
select is((select count(*)::int from public.paradas_del_club), 3, 'el presidente quita una de la lista');
reset role;
-- Otro club no puede quitarlas.
select tests.como('10000000-0000-4000-8000-000000000021');
delete from public.paradas_del_club;
reset role;
select is((select count(*)::int from public.paradas_del_club where club_id = 'c0000000-0000-4000-8000-000000000001'), 3,
  'otro club no quita nada');

-- Como mucho 100: con la lista llena, un sitio nuevo no entra, pero la salida se guarda igual.
insert into public.paradas_del_club (club_id, tipo, sitio)
select 'c0000000-0000-4000-8000-000000000001', 'cafe', 'Café ' || g from generate_series(1, 97) g;
select lives_ok($$update public.salidas set paradas = '[{"tipo":"comida","km":80,"minutos":90,"sitio":"Asador Nuevo"}]'
  where id = '30000000-0000-4000-8000-000000000003'$$, 'con la lista llena la salida se guarda');
select is((select count(*)::int from public.paradas_del_club where club_id = 'c0000000-0000-4000-8000-000000000001'), 100,
  'y el sitio nuevo no entra');

select * from finish();
rollback;
