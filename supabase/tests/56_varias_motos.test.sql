-- Pruebas de la migración 67: varias motos por persona. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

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

-- Elena (06), socia de Viento Sur. Javi (07), compañero. Iván (norte), de otro club.
select is((select count(*)::int from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006' and principal), 1,
  'la moto que ya tenía en el perfil es su moto principal');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.pista_de($$insert into public.motos (nombre, tipo) values ('Vespa de los domingos', 'scooter')$$), null, 'añade otra moto');
select is((select principal from public.motos where nombre = 'Vespa de los domingos'), false, 'la nueva no es la principal');
select isnt((select moto from public.perfiles where id = '10000000-0000-4000-8000-000000000006'), 'Vespa de los domingos', 'y el perfil sigue con la de siempre');

-- La hace principal: el perfil cambia solo y la otra deja de serlo.
update public.motos set principal = true where nombre = 'Vespa de los domingos';
select is((select moto from public.perfiles where id = '10000000-0000-4000-8000-000000000006'), 'Vespa de los domingos', 'al hacerla principal, sale en el perfil');
select is((select moto_tipo::text from public.perfiles where id = '10000000-0000-4000-8000-000000000006'), 'scooter', 'con su tipo');
select is((select count(*)::int from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006' and principal), 1, 'solo hay una principal');

-- Cambiar la moto en el perfil (la pantalla de siempre) cambia la principal.
update public.perfiles set moto = 'Vespa GTS 300' where id = '10000000-0000-4000-8000-000000000006';
select is((select nombre from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006' and principal), 'Vespa GTS 300', 'lo que se cambia en el perfil va a la moto principal');

-- Quitar la principal: otra pasa a serlo.
delete from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006' and principal;
select is((select count(*)::int from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006' and principal), 1, 'al quitar la principal, otra pasa a serlo');
select isnt((select moto from public.perfiles where id = '10000000-0000-4000-8000-000000000006'), 'Vespa GTS 300', 'y el perfil enseña esa');

-- Tope y fotos ajenas.
select is(tests.pista_de($$insert into public.motos (nombre) select 'Moto ' || n from generate_series(1, 5) n$$), null, 'caben 6');
select is(tests.pista_de($$insert into public.motos (nombre) values ('La séptima')$$), 'JAU037', 'y ni una más');
select is(tests.pista_de($$update public.motos set foto_ruta = 'u/10000000-0000-4000-8000-000000000007/otra.webp' where nombre = 'Moto 1'$$), 'JAU052', 'la foto de una moto tiene que ser suya');

-- Quién las ve y quién las toca.
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006'), 6, 'un compañero del club ve sus motos');
update public.motos set nombre = 'Cambiada por otro' where usuario_id = '10000000-0000-4000-8000-000000000006';
select is((select count(*)::int from public.motos where nombre = 'Cambiada por otro'), 0, 'pero no las cambia');

select tests.como((select m.usuario_id from public.miembros m join public.clubes c on c.id = m.club_id where c.slug = 'ejemplo-norte' and m.rol = 'socio' limit 1));
select is((select count(*)::int from public.motos where usuario_id = '10000000-0000-4000-8000-000000000006'), 0, 'alguien de otro club no las ve');

select * from finish();
rollback;
