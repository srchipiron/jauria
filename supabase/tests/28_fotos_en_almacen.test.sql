-- Pruebas de la migración 38: las fotos se registran en `imagenes` (los ficheros van a R2) con las reglas de siempre.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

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
  return coalesce(nullif(v_pista, ''), sqlstate);
end
$$;

-- 06 es socio de Viento Sur: sube su foto de perfil.
select tests.como('10000000-0000-4000-8000-000000000006');
insert into public.imagenes (ruta, creada_por) values ('u/10000000-0000-4000-8000-000000000006/cara.webp', '10000000-0000-4000-8000-000000000001');
reset role;
select is((select creada_por from public.imagenes where ruta = 'u/10000000-0000-4000-8000-000000000006/cara.webp'),
          '10000000-0000-4000-8000-000000000006'::uuid, 'la foto queda a nombre de quien la sube, diga lo que diga');

select tests.como('10000000-0000-4000-8000-000000000006');
select throws_ok($$update public.imagenes set ruta = 'u/10000000-0000-4000-8000-000000000006/otra.webp'
                    where ruta = 'u/10000000-0000-4000-8000-000000000006/cara.webp'$$,
                 '42501', null, 'una foto registrada no se cambia');
reset role;
select is(tests.error_de($$update public.imagenes set ruta = 'u/10000000-0000-4000-8000-000000000006/otra.webp'
                           where ruta = 'u/10000000-0000-4000-8000-000000000006/cara.webp'$$),
          'JAU053', 'ni siquiera por detrás');

-- En el almacén de Supabase ya no sube nadie.
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'c0000000-0000-4000-8000-000000000001/a-escondidas.webp')$$),
          '42501', 'al almacén de Supabase ya no se sube');

-- Al borrar un club se van sus fotos (como sistema, sin sesión).
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.imagenes (ruta) values ('c0000000-0000-4000-8000-000000000002/logo.webp');
delete from public.clubes where id = 'c0000000-0000-4000-8000-000000000002';
select is((select count(*) from public.imagenes where ruta like 'c0000000-0000-4000-8000-000000000002/%'), 0::bigint,
          'al borrar un club se van sus fotos');

select * from finish();
rollback;
