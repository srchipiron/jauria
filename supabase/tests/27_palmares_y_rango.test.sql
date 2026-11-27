-- Pruebas de la migración 37: palmarés que no cambia al cerrar la temporada y rango más alto que no baja.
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

-- Viento Sur (c…01). Una salida oficial del año pasado a la que fueron 06 y 07 (como sistema, sin sesión).
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, ruta_km, oficial, creado_por)
values ('3e000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Salida del año pasado',
        date_trunc('year', now()) - interval '40 days', 'Aquí', 50, true, '10000000-0000-4000-8000-000000000004');
select set_config('jauria.lista', 'si', true);
insert into public.asistencias (salida_id, usuario_id, fue)
values ('3e000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', true),
       ('3e000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', true);

-- ---------------------------------------------------------------------------------------------- Palmarés
select tests.como('10000000-0000-4000-8000-000000000008');
select ok((select count(*) from public.palmares_del_club('c0000000-0000-4000-8000-000000000001')
           where anio = extract(year from now() at time zone 'Europe/Madrid')::int - 1 and puesto between 1 and 3) >= 2,
          'la temporada del año pasado tiene su podio');
select tests.como('10000000-0000-4000-8000-000000000008');
select set_config('tests.antes', (select max(puntos) from public.palmares_del_club('c0000000-0000-4000-8000-000000000001')
                                  where anio = extract(year from now() at time zone 'Europe/Madrid')::int - 1)::text, true);

-- La administración multiplica lo que vale una salida: el palmarés ya cerrado no cambia.
reset role;
update public.ajustes_manada set puntos = jsonb_set(puntos, '{salida}', '1000') where id = 1;
select tests.como('10000000-0000-4000-8000-000000000008');
select is((select max(puntos) from public.palmares_del_club('c0000000-0000-4000-8000-000000000001')
           where anio = extract(year from now() at time zone 'Europe/Madrid')::int - 1)::text, current_setting('tests.antes'),
          'cambiar los puntos no cambia una temporada ya cerrada');

select tests.como('10000000-0000-4000-8000-000000000021');
select is((select count(*) from public.palmares_del_club('c0000000-0000-4000-8000-000000000001')), 0::bigint,
          'quien no es del club no lo ve');
select tests.como('10000000-0000-4000-8000-000000000008');
select throws_ok($$select * from public.palmares$$, '42501', null, 'la tabla no se lee por detrás');

-- ---------------------------------------------------------------------------------------------- Rango más alto
-- Con la salida a 1000 puntos, 06 llega muy arriba; se guarda.
select tests.como('10000000-0000-4000-8000-000000000008');
select ok((select rango_max from public.manada_con_rango('c0000000-0000-4000-8000-000000000001')
           where usuario_id = '10000000-0000-4000-8000-000000000006') >= 3, 'el rango alcanzado se guarda');

-- Se vuelve a lo normal y se suben los rangos: 06 sigue con el rango que llegó a tener.
reset role;
update public.ajustes_manada set puntos = jsonb_set(puntos, '{salida}', '100'),
  rangos = (select jsonb_agg(jsonb_set(r, '{desde}', to_jsonb(((r->>'desde')::int) * 100)) order by o)
            from jsonb_array_elements(rangos) with ordinality x(r, o))
 where id = 1;
select tests.como('10000000-0000-4000-8000-000000000008');
select ok((select rango_max from public.manada_con_rango('c0000000-0000-4000-8000-000000000001')
           where usuario_id = '10000000-0000-4000-8000-000000000006') >= 3, 'nadie baja de rango si cambian los puntos');

-- Nadie se sube el rango a mano (ni la junta).
reset role;
select set_config('tests.rango', (select rango_max from public.miembros where usuario_id = '10000000-0000-4000-8000-000000000009' and club_id = 'c0000000-0000-4000-8000-000000000001')::text, true);
select tests.como('10000000-0000-4000-8000-000000000002');
do $$ begin
  update public.miembros set rango_max = 7 where usuario_id = '10000000-0000-4000-8000-000000000009' and club_id = 'c0000000-0000-4000-8000-000000000001';
exception when insufficient_privilege then null;
end $$;
reset role;
select is((select rango_max from public.miembros where usuario_id = '10000000-0000-4000-8000-000000000009' and club_id = 'c0000000-0000-4000-8000-000000000001')::text,
          current_setting('tests.rango'), 'el rango no se cambia a mano');

select * from finish();
rollback;
