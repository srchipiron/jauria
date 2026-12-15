-- Votar en una encuesta de una en una (migración 157): la función espera su turno por persona y encuesta, y votar otra
-- vez sigue cambiando el voto en vez de sumarlo. (Lo de muchos votos a la vez lo prueba e2e/ataques/votos-a-la-vez.)
begin;
select plan(4);

create schema if not exists tests;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

select ok(
  pg_get_functiondef('public.votar_encuesta(uuid, int[])'::regprocedure) like '%pg_advisory_xact_lock%',
  'votar espera su turno por persona y encuesta'
);

insert into public.encuestas (id, club_id, pregunta, opciones, varias)
select '14000000-0000-4000-8000-000000000001', id, 'Prueba 140', '{a,b,c}', false from public.clubes where slug = 'demo';

-- Elena (socio@demo.test).
select tests.como('10000000-0000-4000-8000-000000000006');
select lives_ok($$ select public.votar_encuesta('14000000-0000-4000-8000-000000000001', '{1}') $$, 'vota');
select lives_ok($$ select public.votar_encuesta('14000000-0000-4000-8000-000000000001', '{3}') $$, 'cambia el voto');
reset role;
select results_eq(
  $$ select opcion from public.encuesta_votos where encuesta_id = '14000000-0000-4000-8000-000000000001' $$,
  $$ values (3) $$,
  'le queda un solo voto, el último'
);

select * from finish();
rollback;
