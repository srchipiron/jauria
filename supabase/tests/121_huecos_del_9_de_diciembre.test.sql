-- Pruebas de la migración 137: los dos huecos que vio Toni el 9/12. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- 1. Un club privado: quien no es de él no sabe si tiene plan; su gente sí.
update public.clubes set privado = true where id = 'c0000000-0000-4000-8000-000000000001';
set local role anon;
select is(public.web_completa('c0000000-0000-4000-8000-000000000001'), null, 'de un club privado, sin ser de él, no se contesta');
reset role;
select tests.como('10000000-0000-4000-8000-000000000006');
select isnt(public.web_completa('c0000000-0000-4000-8000-000000000001'), null, 'a su gente sí');
reset role;
update public.clubes set privado = false where id = 'c0000000-0000-4000-8000-000000000001';

-- 2. Padrino: Ramón (presidente de «demo») monta otro club con el enlace de «demo». Su primer pago no le rebaja nada a «demo».
insert into public.clubes (id, slug, nombre, tipo) values ('c0000000-0000-4000-8000-0000000000f1', 'otro-de-ramon', 'Otro de Ramón', 'club');
set local session_replication_role = replica;
insert into public.miembros (club_id, usuario_id, rol) values ('c0000000-0000-4000-8000-0000000000f1', '10000000-0000-4000-8000-000000000001', 'presidente');
set local session_replication_role = origin;
update public.suscripciones set padrino_id = 'c0000000-0000-4000-8000-000000000001' where club_id = 'c0000000-0000-4000-8000-0000000000f1';
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select ok(public.admin_apuntar_pago('c0000000-0000-4000-8000-0000000000f1', 99, 'bizum', date '2026-12-01') is not null, 'se apunta el pago del club nuevo');
reset role;
select is((select descuento_padrino from public.suscripciones where club_id = 'c0000000-0000-4000-8000-000000000001'), null,
  'y el padrino, que lleva la misma persona, no gana descuento');

select * from finish();
rollback;
