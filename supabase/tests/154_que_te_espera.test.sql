-- Pruebas de la migración 172: qué te espera dentro, cuántas veces se abre el enlace y clubes sin nadie al mando.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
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
grant execute on function tests.error_de(text) to anon, authenticated;
create table tests.guardado (clave text primary key, valor text);
grant all on tests.guardado to anon, authenticated;

-- El club de prueba: Viento Sur (c…01). La secretaria 02 lleva a la gente; el socio 06, no.
delete from public.salidas where club_id = 'c0000000-0000-4000-8000-000000000001' and fecha > now();
insert into public.salidas (club_id, titulo, fecha, punto_encuentro, estado) values
  ('c0000000-0000-4000-8000-000000000001', 'La cancelada', now() + interval '1 day', 'Sitio secreto', 'programada'),
  ('c0000000-0000-4000-8000-000000000001', 'La que toca', now() + interval '3 days', 'Sitio secreto', 'programada'),
  ('c0000000-0000-4000-8000-000000000001', 'La lejana', now() + interval '9 days', 'Sitio secreto', 'programada');
update public.salidas set estado = 'cancelada' where titulo = 'La cancelada';
select tests.como('10000000-0000-4000-8000-000000000002');
insert into tests.guardado values ('enlace', public.enlace_entrada_abrir('c0000000-0000-4000-8000-000000000001', true));

-- 1. Qué te espera
reset role; set local request.jwt.claims = '';
set local role anon;
select is((select salida from public.que_te_espera((select valor from tests.guardado where clave = 'enlace'))), 'La que toca',
  'sin sesión, con el enlace, se ve la próxima salida (ni la cancelada ni la lejana)');
select ok((select gente >= 3 from public.que_te_espera((select valor from tests.guardado where clave = 'enlace'))), 'y cuántos son');
select ok((select t::text not like '%Sitio secreto%' from public.que_te_espera((select valor from tests.guardado where clave = 'enlace')) t),
  'pero no el punto de encuentro');
select is((select count(*)::int from public.que_te_espera(repeat('a', 64))), 0, 'con un enlace inventado, nada');
select is((select count(*)::int from public.que_te_espera(null)), 0, 'ni sin enlace');

reset role; set local request.jwt.claims = '';
insert into public.invitaciones (club_id, nombre, rol) values ('c0000000-0000-4000-8000-000000000001', 'Prueba que espera', 'aspirante');
insert into tests.guardado select 'invitacion', token from public.invitaciones where nombre = 'Prueba que espera';
select is((select salida from public.que_te_espera((select valor from tests.guardado where clave = 'invitacion'))), 'La que toca',
  'con una invitación también');
update public.invitaciones set estado = 'anulada' where nombre = 'Prueba que espera';
select is((select count(*)::int from public.que_te_espera((select valor from tests.guardado where clave = 'invitacion'))), 0,
  'con la invitación anulada, nada');
update public.miembros set activo = false where club_id = 'c0000000-0000-4000-8000-000000000001'
  and usuario_id not in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002');
select is((select gente from public.que_te_espera((select valor from tests.guardado where clave = 'enlace'))), null,
  'siendo dos, no se dice cuántos');

-- 2. Cuántas veces se ha abierto
insert into public.metricas (club_id, usuario_id, tipo, nombre, creado_en) values
  ('c0000000-0000-4000-8000-000000000001', null, 'vista', '/c/:club/entra/:id', now() + interval '1 second'),
  ('c0000000-0000-4000-8000-000000000001', null, 'vista', '/c/:club/entra/:id', now() + interval '1 second'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'vista', '/c/:club/entra/:id', now() + interval '1 second'),
  ('c0000000-0000-4000-8000-000000000001', null, 'vista', '/c/:club', now() + interval '1 second'),
  ('c0000000-0000-4000-8000-000000000001', null, 'vista', '/c/:club/entra/:id', now() - interval '1 day'),
  ('c0000000-0000-4000-8000-000000000002', null, 'vista', '/c/:club/entra/:id', now() + interval '1 second');
select tests.como('10000000-0000-4000-8000-000000000002');
select is(public.enlace_entrada_aperturas('c0000000-0000-4000-8000-000000000001'), 2,
  'cuenta las aperturas sin cuenta de este enlace y de este club');
select is(tests.error_de($$select public.enlace_entrada_aperturas('c0000000-0000-4000-8000-000000000002')$$), 'JAU049',
  'las de otro club no se ven');
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.enlace_entrada_aperturas('c0000000-0000-4000-8000-000000000001')$$), 'JAU049',
  'ni las ve quien no lleva a la gente');
reset role; set local request.jwt.claims = '';
set local role anon;
select is(tests.error_de($$select public.enlace_entrada_aperturas('c0000000-0000-4000-8000-000000000001')$$), '42501', 'ni sin sesión');

-- 3. Clubes sin nadie al mando
reset role; set local request.jwt.claims = '';
insert into public.clubes (id, slug, nombre) values
  ('c0000000-0000-4000-8000-0000000000a1', 'prueba-caducada', 'Prueba caducada'),
  ('c0000000-0000-4000-8000-0000000000a2', 'prueba-al-dia', 'Prueba al día'),
  ('c0000000-0000-4000-8000-0000000000a3', 'prueba-sin-nada', 'Prueba sin nada');
insert into public.invitaciones (club_id, nombre, rol) values
  ('c0000000-0000-4000-8000-0000000000a1', 'Presi', 'presidente'), ('c0000000-0000-4000-8000-0000000000a2', 'Presi', 'presidente');
update public.invitaciones set caduca_en = now() - interval '1 day' where club_id = 'c0000000-0000-4000-8000-0000000000a1';
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$select * from public.admin_clubes_sin_nadie()$$), 'JAU090', 'un presidente no ve la lista de la administración');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
create temp table lista on commit drop as select * from public.admin_clubes_sin_nadie();
select ok(exists (select 1 from lista where nombre = 'Prueba caducada' and caduca_en < now()), 'sale el club con la invitación caducada');
select ok(exists (select 1 from lista where nombre = 'Prueba sin nada' and caduca_en is null), 'y el que no tiene ni invitación');
select ok(not exists (select 1 from lista where nombre = 'Prueba al día'), 'pero no el que la tiene en vigor');
select ok(not exists (select 1 from lista where club_id = 'c0000000-0000-4000-8000-000000000002'), 'ni el que ya tiene presidente');

-- 4. La app, despierta de día
reset role; set local request.jwt.claims = '';
delete from vault.secrets where name = 'avisos_url';
select is(private.despertar_app(), null, 'sin la dirección del sitio no llama a nadie');
select isnt(vault.create_secret('http://localhost:3002/api/avisos/empujar', 'avisos_url'), null, 'con la del ordenador puesta');
select is(private.despertar_app(), null, 'tampoco');
delete from vault.secrets where name = 'avisos_url';
do $$ begin perform vault.create_secret('https://sitio.invalid/api/avisos/empujar', 'avisos_url'); end $$;
select is(private.despertar_app(), 'https://sitio.invalid/entrar', 'con la del sitio pide «Entrar»');
select is((select schedule from cron.job where jobname = 'jauria-despertar-app' and active), '*/4 6-22 * * *', 'cada cuatro minutos, de día');

select * from finish();
rollback;
