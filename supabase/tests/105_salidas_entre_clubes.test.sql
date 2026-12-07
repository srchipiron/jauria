-- Pruebas de la migración 121: salidas entre clubes. Quién invita, quién contesta, quién se apunta, que cuenta en las
-- plazas y que no rompe las consultas de «la salida con su club».
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Viento Sur (c…01) organiza; Ramón (…01) preside y Elena (…06) es socia. Cabo Mayor (c…02): su presidente (…21),
-- su socio (…22) y otro socio (…23).
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, oficial, plazas)
values ('5a000000-0000-4000-8000-0000000000bb', 'c0000000-0000-4000-8000-000000000001', 'Ruta de las dos costas',
        now() + interval '10 days', 'Gasolinera del puerto', true, 2);

select tests.como('10000000-0000-4000-8000-000000000006');
select throws_ok($$select public.invitar_club('5a000000-0000-4000-8000-0000000000bb', 'c0000000-0000-4000-8000-000000000002')$$,
  'P0001', null, 'una socia no invita a otro club');
reset role;

select tests.como('10000000-0000-4000-8000-000000000001');
select throws_ok($$select public.invitar_club('5a000000-0000-4000-8000-0000000000bb', 'c0000000-0000-4000-8000-000000000001')$$,
  'P0001', null, 'no se invita al propio club');
select lives_ok($$select public.invitar_club('5a000000-0000-4000-8000-0000000000bb', 'c0000000-0000-4000-8000-000000000002')$$,
  'quien organiza invita a Cabo Mayor');
select is((select estado from public.clubes_para_invitar('5a000000-0000-4000-8000-0000000000bb', 'Cabo')), 'invitado',
  'y le sale como invitado al buscarlo');
select throws_ok($$select public.responder_invitacion('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000bb', true)$$,
  'P0001', null, 'quien invita no contesta por el otro');
reset role;

select tests.como('10000000-0000-4000-8000-000000000022');
select is(jsonb_array_length(public.salidas_conjuntas('c0000000-0000-4000-8000-000000000002')), 0,
  'sin contestar, la gente del club invitado no la ve');
select throws_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000bb', true)$$,
  'P0001', 'Esa salida no está abierta a tu club.', 'ni se apunta');
reset role;

select tests.como('10000000-0000-4000-8000-000000000021');
select is(public.invitaciones_sin_contestar('c0000000-0000-4000-8000-000000000002'), 1, 'a quien organiza en Cabo Mayor le espera una');
select lives_ok($$select public.responder_invitacion('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000bb', true)$$,
  'y dice que van');
reset role;

select tests.como('10000000-0000-4000-8000-000000000022');
select is(public.salidas_conjuntas('c0000000-0000-4000-8000-000000000002')->0->'anfitrion'->>'nombre', 'Motoclub Viento Sur',
  'su socio la ve con el club que la organiza');
select lives_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000bb', true)$$,
  'y se apunta');
reset role;

select tests.como('10000000-0000-4000-8000-000000000001');
select is((select vienen from public.invitados_de_salida('5a000000-0000-4000-8000-0000000000bb')), array['Iván Cobo'],
  'a quien organiza le sale quién viene de Cabo Mayor');
reset role;

-- Con 2 plazas: uno de visita y una socia del club la llenan.
insert into public.asistencias (salida_id, club_id, usuario_id)
values ('5a000000-0000-4000-8000-0000000000bb', 'c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006');
select tests.como('10000000-0000-4000-8000-000000000023');
select throws_ok($$select public.ir_de_visita('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000bb', true)$$,
  'P0001', 'No quedan plazas en esta salida.', 'los de visita cuentan en las plazas');
reset role;

select tests.como('10000000-0000-4000-8000-000000000021');
select public.responder_invitacion('c0000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-0000000000bb', false);
reset role;
select is((select count(*)::int from private.visitas), 0, 'si al final no van, su gente deja de ir');

-- Las tablas nuevas no están en public: «la salida con su club» sigue teniendo un solo camino.
select is((select count(*)::int from information_schema.tables where table_schema = 'public' and table_name in ('salida_clubes', 'visitas')), 0,
  'las invitaciones no se ven desde fuera');
select is((select count(*)::int from pg_constraint where conrelid = 'public.inscripciones'::regclass and contype = 'f'
           and confrelid = 'public.clubes'::regclass), 1, 'las inscripciones siguen con un solo enlace a su club');

select * from finish();
rollback;
