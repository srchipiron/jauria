-- Pruebas de «Estoy aquí», traer a alguien, meta del club y Liga de clubes. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.anonimo() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end
$$;

-- Viento Sur (c000…01): 07 socio, 08 socio. 22: otro club. Una salida dentro de 30 minutos con punto de encuentro en
-- Berja (36.846, -2.948), a la que va 07 (08 no).
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, encuentro_lat, encuentro_lon)
values ('3b000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Prueba de llegada', now() + interval '30 minutes',
        'Gasolinera', '10000000-0000-4000-8000-000000000004', 36.846, -2.948);
insert into public.asistencias (salida_id, usuario_id) values ('3b000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007');

select tests.como('10000000-0000-4000-8000-000000000007');
select throws_ok($$ select public.estoy_aqui('3b000000-0000-4000-8000-000000000001', 36.86, -2.948) $$, 'P0001', null,
                 'lejos del punto de encuentro no vale (JAU082)');
select ok(public.estoy_aqui('3b000000-0000-4000-8000-000000000001', 36.8462, -2.9482) <= 300, 'en el punto de encuentro, sí');
select is((select count(*) from public.llegadas where salida_id = '3b000000-0000-4000-8000-000000000001'), 1::bigint, 'la llegada queda marcada una vez');
select lives_ok($$ select public.estoy_aqui('3b000000-0000-4000-8000-000000000001', 36.8462, -2.9482) $$, 'marcarla otra vez no rompe nada');

select tests.como('10000000-0000-4000-8000-000000000008');
select throws_ok($$ select public.estoy_aqui('3b000000-0000-4000-8000-000000000001', 36.846, -2.948) $$, 'P0001', null,
                 'quien no va no marca llegada (JAU084)');
select is((select count(*) from public.llegadas where salida_id = '3b000000-0000-4000-8000-000000000001'), 1::bigint, 'los del club ven quién ha llegado');

select tests.como('10000000-0000-4000-8000-000000000022');
select is((select count(*) from public.llegadas where salida_id = '3b000000-0000-4000-8000-000000000001'), 0::bigint, 'desde otro club no');

-- Traer a alguien: desde fuera se puede decir quién te trajo, pero solo cuenta si es del club.
reset role;
select set_config('request.jwt.claims', '', true);
set local role service_role;
insert into public.solicitudes (club_id, nombre, email, traido_por)
values ('c0000000-0000-4000-8000-000000000001', 'Amigo de Javi', 'amigo@demo.test', '10000000-0000-4000-8000-000000000007'),
       ('c0000000-0000-4000-8000-000000000001', 'Amigo de fuera', 'otro@demo.test', '10000000-0000-4000-8000-000000000022');
reset role;
select is((select traido_por from public.solicitudes where email = 'amigo@demo.test'), '10000000-0000-4000-8000-000000000007'::uuid,
          'si te trae alguien del club, queda apuntado');
select is((select traido_por from public.solicitudes where email = 'otro@demo.test'), null, 'si no es del club, se borra');

-- Liga de clubes: la ve cualquiera y solo tiene datos de clubes.
select tests.anonimo();
select lives_ok($$ select * from public.liga_clubes() $$, 'la Liga de clubes se ve sin entrar');
reset role;
select is((select count(*) from information_schema.parameters p
           where p.specific_schema = 'public' and p.specific_name like 'liga_clubes%' and p.parameter_mode = 'OUT'
             and p.parameter_name in ('usuario_id', 'email', 'telefono')), 0::bigint,
          'la Liga de clubes no da datos de personas');

-- Km del club: desde otro club sale a cero.
select tests.como('10000000-0000-4000-8000-000000000022');
select is((select km from public.km_del_club('c0000000-0000-4000-8000-000000000001', 2026)), 0::bigint, 'los km del club no se ven desde otro');

-- Puntos limpios: ni llevar una salida al pasado ni quedarse con la de otro.
select tests.como('10000000-0000-4000-8000-000000000004');
select throws_ok($$ update public.salidas set fecha = now() - interval '1 day' where id = '3b000000-0000-4000-8000-000000000001' $$,
                 'P0001', null, 'una salida no se pone en el pasado (JAU027)');
select tests.como('10000000-0000-4000-8000-000000000002');
select throws_ok($$ update public.salidas set creado_por = '10000000-0000-4000-8000-000000000002' where id = '3b000000-0000-4000-8000-000000000001' $$,
                 'P0001', null, 'quién organiza no se cambia (JAU026)');
select lives_ok($$ update public.salidas set titulo = 'Prueba de llegada (cambiada)' where id = '3b000000-0000-4000-8000-000000000001' $$,
                'lo demás de la salida sí se puede editar');

select * from finish();
rollback;
