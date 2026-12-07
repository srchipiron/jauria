-- Pruebas de la migración 122: avisos de peligro en la carretera (caducan solos, «sigue ahí», «ya no está», topes,
-- reportes y la junta los retira).
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
-- Lo que hay de verdad (sin reglas de lectura).
create function tests.peligro(p_nota text) returns public.peligros language sql security definer as $$
  select * from public.peligros where nota = p_nota
$$;
grant execute on function tests.peligro(text) to authenticated;
create table tests.ids (nombre text primary key, id uuid);
grant all on tests.ids to authenticated;

-- Elena (…06, socia de demo) avisa de gravilla.
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok($$insert into public.peligros (club_id, tipo, nota, lat, lon, horas)
                  values ('c0000000-0000-4000-8000-000000000001', 'gravilla', '  Gravilla en la curva del km 12  ', 36.85, -2.95, 24)$$,
  'un socio pone un aviso de peligro');
insert into tests.ids select 'gravilla', id from public.peligros where nota = 'Gravilla en la curva del km 12';
select ok((select caduca_en between now() + interval '23 hours 59 minutes' and now() + interval '24 hours 1 minute'
           from tests.peligro('Gravilla en la curva del km 12')), 'caduca a las horas elegidas, desde ahora');
select throws_ok($$insert into public.peligros (club_id, tipo, lat, lon, horas)
                   values ('c0000000-0000-4000-8000-000000000001', 'obras', 36.8, -2.9, 12)$$,
  'P0001', null, 'solo 24, 48 o 72 horas');
select throws_ok($$insert into public.peligros (club_id, tipo, lat, lon) values ('c0000000-0000-4000-8000-000000000001', 'meteoritos', 36.8, -2.9)$$,
  'P0001', null, 'un tipo que no existe, no');
select throws_ok($$insert into public.peligros (club_id, tipo, lat, lon, foto)
                   values ('c0000000-0000-4000-8000-000000000001', 'bache', 36.8, -2.9,
                           'c0000000-0000-4000-8000-000000000001/g.10000000-0000-4000-8000-000000000007.0a1b2c3d-0000-4000-8000-000000000000.webp')$$,
  'P0001', 'La foto del aviso tiene que ser tuya y de este club.', 'la foto de otro, no');
select throws_ok($$insert into public.peligros (club_id, tipo, lat, lon) values ('c0000000-0000-4000-8000-000000000002', 'bache', 43.4, -3.8)$$,
  '42501', null, 'en un club que no es el suyo, no');
select throws_ok($$update public.peligros set caduca_en = now() + interval '30 days'$$,
  '42501', null, 'la fecha de caducidad no se cambia a mano');
reset role;

-- Los demás del club lo ven; el otro club y el simpatizante, no.
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.peligros), 1, 'lo ven los del club');
reset role;
select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*)::int from public.peligros), 0, 'otro club no lo ve');
reset role;
select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*)::int from public.peligros), 0, 'el simpatizante no lo ve');
reset role;

-- «Sigue ahí» lo alarga (una vez cada 12 horas por persona).
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select estado from public.peligro_votar((select id from tests.ids where nombre = 'gravilla'), true)), 'alargado', '«sigue ahí» lo alarga');
select ok((tests.peligro('Gravilla en la curva del km 12')).sigue_en is not null, 'y queda cuándo se confirmó');
select is((select estado from public.peligro_votar((select id from tests.ids where nombre = 'gravilla'), true)), 'ya', 'la misma persona no lo alarga otra vez enseguida');
-- «Ya no está»: con uno, se anota; con dos, se quita.
select is((select estado from public.peligro_votar((select id from tests.ids where nombre = 'gravilla'), false)), 'anotado', 'uno que dice «ya no está» lo anota');
reset role;
select tests.como('10000000-0000-4000-8000-000000000008');
select is((select estado from public.peligro_votar((select id from tests.ids where nombre = 'gravilla'), false)), 'quitado', 'con dos, se quita');
select throws_ok(format('select * from public.peligro_votar(%L, true)', (select id from tests.ids where nombre = 'gravilla')),
  'P0001', null, 'uno quitado ya no se vota');
reset role;

-- Tope: 10 al día por persona.
select tests.como('10000000-0000-4000-8000-000000000006');
insert into public.peligros (club_id, tipo, nota, lat, lon)
  select 'c0000000-0000-4000-8000-000000000001', 'bache', 'bache ' || n, 36.8, -2.9 from generate_series(1, 10) n;
select throws_ok($$insert into public.peligros (club_id, tipo, lat, lon) values ('c0000000-0000-4000-8000-000000000001', 'bache', 36.8, -2.9)$$,
  'P0001', 'Ya has puesto 10 avisos de peligro hoy. Espera un poco para poner más.', 'como mucho 10 en 24 horas');
select ok(public.mis_datos() -> 'peligros' @> '[{"nota": "bache 1"}]', 'se los lleva en sus datos');
reset role;

-- Javi lo reporta; otro socio no lo puede borrar; la junta, sí.
select tests.como('10000000-0000-4000-8000-000000000007');
select lives_ok(format($$insert into public.denuncias (club_id, tipo, ref, denunciado) values ('c0000000-0000-4000-8000-000000000001', 'peligro', %L, '10000000-0000-4000-8000-000000000006')$$,
                       (tests.peligro('bache 1')).id),
  'un aviso se reporta como lo demás');
delete from public.peligros where nota = 'bache 1';
select ok((tests.peligro('bache 1')).id is not null, 'otro socio no lo borra');
reset role;
select tests.como('10000000-0000-4000-8000-000000000002');
delete from public.peligros where nota = 'bache 1';
select ok((tests.peligro('bache 1')).id is null, 'la junta lo retira');
reset role;

-- Quien lo puso lo quita al momento con «ya no está».
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select estado from public.peligro_votar((tests.peligro('bache 2')).id, false)), 'quitado', 'quien lo puso lo quita al momento');
reset role;

select * from finish();
rollback;
