-- Pruebas de la migración 129: aviso al pasar a socio. Al dejar de ser simpatizante, la base apunta cuándo, sale el
-- aviso «socio» en la campana, se va al marcarlo como visto, y la app no puede poner la fecha a mano.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Pepe (…12) es simpatizante en demo (c…01); Ramón (…01) es el presidente.
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001')
           where tipo = 'socio' and (select auth.uid()) is null), 0, 'sin sesión no hay avisos');

select tests.como('10000000-0000-4000-8000-000000000001');
update public.miembros set rol = 'socio'
 where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000012';
reset role;
select isnt((select pasa_a_socio_en from public.miembros
             where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000012'),
            null, 'al hacerle socio la base apunta cuándo');

select tests.como('10000000-0000-4000-8000-000000000012');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'socio'), 1,
  'le sale el aviso en la campana');
select lives_ok($$select public.marcar_visto('socio', 'c0000000-0000-4000-8000-000000000001')$$, 'lo marca como visto al abrir el inicio');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'socio'), 0,
  'y el aviso se va');
select throws_ok($$update public.miembros set pasa_a_socio_en = now()
                   where usuario_id = '10000000-0000-4000-8000-000000000012'$$, '42501', null,
  'la app no puede poner la fecha a mano');
reset role;

-- A Ramón, que no ha cambiado de papel, no le sale.
select tests.como('10000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.mis_avisos('c0000000-0000-4000-8000-000000000001') where tipo = 'socio'), 0,
  'a quien no ha cambiado no le sale');
reset role;

select * from finish();
rollback;
