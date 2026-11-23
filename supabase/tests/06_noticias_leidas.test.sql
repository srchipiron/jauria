-- Pruebas de «Lo he leído» en las noticias. Uso: npm run test:db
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

create function tests.sin_sesion() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'anon', true);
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

-- Noticias del Motoclub Viento Sur: 2000…01 pública · 2000…03 solo socios (la de la cuota).
-- Usuarios: 02 junta · 06 y 07 socios · 12 simpatizante (demo) · 22 socio del otro club.

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.noticias_leidas (noticia_id) values ('20000000-0000-4000-8000-000000000003')$$),
          null, 'un socio marca una noticia como leída');
select is(tests.error_de($$insert into public.noticias_leidas (noticia_id) values ('20000000-0000-4000-8000-000000000003')$$),
          '23505', 'marcarla dos veces no la cuenta dos veces');
select is(tests.error_de($$insert into public.noticias_leidas (noticia_id, usuario_id)
                           values ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000007')$$),
          '42501', 'nadie marca una noticia en nombre de otro');

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$insert into public.noticias_leidas (noticia_id) values ('20000000-0000-4000-8000-000000000003')$$),
          null, 'otro socio la marca también');
select is((select count(*) from public.noticias_leidas), 1::bigint, 'un socio solo ve su propia marca, no las de los demás');

select tests.como('10000000-0000-4000-8000-000000000012');
select is(tests.error_de($$insert into public.noticias_leidas (noticia_id) values ('20000000-0000-4000-8000-000000000001')$$),
          null, 'el simpatizante marca una noticia pública de su club');
select is(tests.error_de($$insert into public.noticias_leidas (noticia_id) values ('20000000-0000-4000-8000-000000000003')$$),
          'JAU060', 'pero no una de socios, que no puede ver');

select tests.como('10000000-0000-4000-8000-000000000022');
select is(tests.error_de($$insert into public.noticias_leidas (noticia_id) values ('20000000-0000-4000-8000-000000000001')$$),
          'JAU060', 'quien no es del club no marca sus noticias, ni las públicas');

select tests.como('10000000-0000-4000-8000-000000000002');
select is((select count(*) from public.noticias_leidas where noticia_id = '20000000-0000-4000-8000-000000000003'), 2::bigint,
          'la junta ve cuántos han leído la noticia');
select is((select string_agg(p.nombre, ', ' order by p.nombre)
           from public.noticias_leidas l join public.perfiles p on p.id = l.usuario_id
           where l.noticia_id = '20000000-0000-4000-8000-000000000003'),
          'Elena Vargas, Javi Molina', 'y quiénes');

select tests.sin_sesion();
select is(tests.error_de('select 1 from public.noticias_leidas'), '42501', 'sin sesión no se lee quién ha leído qué');

select * from finish();
rollback;
