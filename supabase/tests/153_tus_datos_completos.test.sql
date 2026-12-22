-- Pruebas de la migración 171: «Llévate tus datos» lleva todo lo tuyo y nada de otro.
-- Uso: npm run test:db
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

-- Elena (…06): bloquea a Javi (…07), avisa de un problema, y Javi la reporta a ella.
insert into public.bloqueos (usuario_id, bloqueado_id) values ('10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000007') on conflict do nothing;
insert into public.incidencias (usuario_id, texto) values ('10000000-0000-4000-8000-000000000006', 'Problema de la prueba 153');
insert into public.denuncias (club_id, tipo, ref, denunciado, denunciante, motivo)
select m.club_id, 'perfil', '10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000007', 'Reporte de la prueba 153'
from public.miembros m where m.usuario_id = '10000000-0000-4000-8000-000000000007' limit 1;
insert into public.metricas (usuario_id, tipo, nombre) values ('10000000-0000-4000-8000-000000000006', 'accion', 'uso-de-elena');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(public.mis_datos() -> 'cuenta' ->> 'email', 'socio@demo.test', 'sigue saliendo lo de antes');
select ok(public.mis_datos() ? 'material', 'también lo último que se añadió');
select is(jsonb_array_length(public.mis_datos() -> 'bloqueados'), 1, 'a quién has bloqueado');
select ok(public.mis_datos() -> 'problemas_avisados' @> '[{"texto": "Problema de la prueba 153"}]', 'los problemas que avisaste');
select ok(public.mis_datos() -> 'uso_de_la_app' @> '[{"que": "uso-de-elena"}]', 'el uso de la app');
select ok(not (public.mis_datos()::text like '%Reporte de la prueba 153%'), 'un reporte contra ti no sale: diría quién fue');
select throws_ok($$select private.mis_datos_de_antes()$$, '42501', null, 'la de dentro no se llama desde fuera');
reset role;

select tests.como('10000000-0000-4000-8000-000000000007');
select ok(public.mis_datos() -> 'reportes_enviados' @> '[{"motivo": "Reporte de la prueba 153"}]', 'quien reporta se lleva su reporte');
select ok(not (public.mis_datos()::text like '%Problema de la prueba 153%') and not (public.mis_datos()::text like '%uso-de-elena%'), 'nada de Elena');
select is(jsonb_array_length(public.mis_datos() -> 'bloqueados'), 0, 'ni se entera de que le han bloqueado');
reset role;

set local role anon;
select throws_ok($$select public.mis_datos()$$, '42501', null, 'sin cuenta no se puede');
reset role;

select * from finish();
rollback;
