-- Pruebas de la migración 94: la junta retira la foto de cualquier moto de alguien. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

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

-- Javi (07), socio de Viento Sur, tiene otra moto con foto, además de la principal.
insert into public.motos (id, usuario_id, nombre, tipo, foto_ruta)
values ('a7000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', 'La de invierno', 'trail',
        'u/10000000-0000-4000-8000-000000000007/invierno.webp');
select is((select principal from public.motos where id = 'a7000000-0000-4000-8000-000000000001'), false, 'es una de sus otras motos');

-- Un compañero (08) no puede.
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.pista_de($$select public.moderar_foto_moto('a7000000-0000-4000-8000-000000000001')$$), 'JAU033',
  'un socio no retira la foto de la moto de otro');

-- La junta de otro club tampoco.
select tests.como((select m.usuario_id from public.miembros m join public.clubes c on c.id = m.club_id
                    where c.slug = 'ejemplo-norte' and m.rol = 'presidente' limit 1));
select is(tests.pista_de($$select public.moderar_foto_moto('a7000000-0000-4000-8000-000000000001')$$), 'JAU033',
  'la presidencia de otro club no puede');
select is(tests.pista_de($$select public.moderar_foto_moto('a7000000-0000-4000-8000-0000000000ff')$$), 'JAU033',
  'una moto que no existe da el mismo mensaje');

-- La junta de su club (Lucía, 02) sí: devuelve la ruta para borrar el fichero.
select tests.como('10000000-0000-4000-8000-000000000002');
select is(public.moderar_foto_moto('a7000000-0000-4000-8000-000000000001'),
  'u/10000000-0000-4000-8000-000000000007/invierno.webp', 'la junta la retira y devuelve la ruta');
reset role;
select is((select foto_ruta from public.motos where id = 'a7000000-0000-4000-8000-000000000001'), null, 'la moto se queda sin foto');
select is((select detalle from public.registro_moderacion
            where sobre = '10000000-0000-4000-8000-000000000007' order by id desc limit 1),
  'foto de la moto «La de invierno»', 'y queda anotado en el registro');

-- Una segunda vez no hace nada ni anota otra línea.
select tests.como('10000000-0000-4000-8000-000000000002');
select is(public.moderar_foto_moto('a7000000-0000-4000-8000-000000000001'), null, 'sin foto, no hay nada que retirar');

select * from finish();
rollback;
