-- Pruebas de la migración 21: verificación en dos pasos y registro de la administración, lectura pública justa
-- e imágenes de quien organiza salidas. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

create schema tests;
grant usage on schema tests to anon, authenticated;

-- `p_aal`: nivel de la sesión. aal1 = solo contraseña; aal2 = también el código del móvil.
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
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

-- 99: administración de Jauría. 04: jefa de ruta del Motoclub Viento Sur (c000…01).

-- ---------------------------------------------------------------------------------------------
-- Verificación en dos pasos
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000099', 'aal1');
select is((select public.estado_admin()), 'falta_verificar', 'con solo la contraseña, a la administración le falta el segundo paso');
select is((select public.soy_admin()), false, 'y todavía no administra');
select is(tests.error_de($$select * from public.admin_clubes()$$), 'JAU090', 'ni puede usar la administración');
select is((select count(*) from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000002'), 0::bigint,
          'ni entra en los clubes ajenos');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is((select public.estado_admin()), 'ok', 'con el código del móvil, sí');

select tests.como('10000000-0000-4000-8000-000000000004', 'aal2');
select is((select public.estado_admin()), null, 'a quien no administra no se le ofrece');

-- ---------------------------------------------------------------------------------------------
-- Registro
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select lives_ok($$select public.admin_cambiar_club('c0000000-0000-4000-8000-000000000002', 'ejemplo-norte', 'Moto Club Cabo Mayor', true, 300)$$,
                'la administración cambia algo');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is((select accion from public.admin_registro() limit 1), 'Cambiar datos del club', 'y queda anotado');

-- ---------------------------------------------------------------------------------------------
-- Sin sesión, solo lo público
-- ---------------------------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select is(tests.error_de($$select autor_id from public.noticias$$), '42501', 'sin sesión no se sabe quién escribió una noticia');
select is(tests.error_de($$select id, titulo from public.noticias$$), null, 'pero la noticia sí se lee');
reset role;

-- ---------------------------------------------------------------------------------------------
-- Quien organiza salidas: solo carteles
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$insert into storage.objects (bucket_id, name) values ('club', 'c0000000-0000-4000-8000-000000000001/foto-cualquiera.webp')$$),
          '42501', 'quien organiza salidas no sube otras imágenes del club (y por lo mismo no las borra)');

select * from finish();
rollback;
