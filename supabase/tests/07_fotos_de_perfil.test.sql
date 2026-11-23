-- Pruebas de la foto del socio y la de su moto. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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

-- Usuarios del Motoclub Viento Sur: 02 junta · 06 y 07 socios. 22: socio del otro club.

-- ---------------------------------------------------------------------------------------------
-- Cada uno sube a su carpeta, y solo a la suya
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000006');

select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'u/10000000-0000-4000-8000-000000000006/yo.webp')$$),
          null, 'un socio sube una foto a su carpeta');
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'u/10000000-0000-4000-8000-000000000007/colada.webp')$$),
          '42501', 'pero no a la carpeta de otro');
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'c0000000-0000-4000-8000-000000000001/colada.webp')$$),
          '42501', 'ni a la del club (eso es de quien publica)');
select is(tests.error_de($$insert into storage.objects (bucket_id, name)
                           select 'club', 'u/10000000-0000-4000-8000-000000000006/extra-' || n || '.webp' from generate_series(1, 5) n$$),
          null, 'le caben 6 ficheros en total');
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'u/10000000-0000-4000-8000-000000000006/la-septima.webp')$$),
          '42501', 'y ni uno más');

-- ---------------------------------------------------------------------------------------------
-- El perfil solo apunta a fotos propias
-- ---------------------------------------------------------------------------------------------
select is(tests.error_de($$update public.perfiles
                           set foto_ruta = 'u/10000000-0000-4000-8000-000000000006/yo.webp',
                               moto_foto_ruta = 'u/10000000-0000-4000-8000-000000000006/extra-1.webp'
                           where id = '10000000-0000-4000-8000-000000000006'$$),
          null, 'el socio pone su foto y la de su moto');
select is(tests.error_de($$update public.perfiles set foto_ruta = 'u/10000000-0000-4000-8000-000000000007/ajena.webp'
                           where id = '10000000-0000-4000-8000-000000000006'$$),
          'JAU052', 'no puede poner como suya la foto de otro');
select is(tests.error_de($$update public.perfiles set moto_foto_ruta = 'c0000000-0000-4000-8000-000000000001/del-club.webp'
                           where id = '10000000-0000-4000-8000-000000000006'$$),
          'JAU052', 'ni una imagen del club');

-- ---------------------------------------------------------------------------------------------
-- Quién ve las fotos
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select foto_ruta || ' | ' || moto_foto_ruta
           from public.ficha_socio('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')),
          'u/10000000-0000-4000-8000-000000000006/yo.webp | u/10000000-0000-4000-8000-000000000006/extra-1.webp',
          'un compañero de club ve las dos fotos en la ficha');
select is((select foto_ruta from public.perfiles where id = '10000000-0000-4000-8000-000000000006'),
          'u/10000000-0000-4000-8000-000000000006/yo.webp', 'y en el directorio');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.perfiles where id = '10000000-0000-4000-8000-000000000006'), 0::bigint,
          'quien no comparte club no ve su perfil ni, por tanto, dónde están sus fotos');

select * from finish();
rollback;
