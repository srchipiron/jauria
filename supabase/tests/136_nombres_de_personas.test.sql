-- Pruebas de la migración 153: el filtro de nombres feos, también para las personas. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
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
grant execute on function tests.error_de(text) to anon, authenticated, service_role;

-- El filtro de personas frena lo feo (con los mismos trucos) y deja pasar nombres y apellidos de verdad.
select ok(private.nombre_feo('Gilipollas Pérez', true) and private.nombre_feo('p.u.t.a Lopez', true)
          and private.nombre_feo('Hijo de puta', true) and private.nombre_feo('Hitler', true) and private.nombre_feo('Mierda', true),
  'frena palabrotas, también con puntos');
select ok(not (private.nombre_feo('Javi Álvarez', true) or private.nombre_feo('Nazario Pollán', true) or private.nombre_feo('María Pena', true)
               or private.nombre_feo('Mariano Serrano', true) or private.nombre_feo('Ignazio Pollo', true) or private.nombre_feo('Lucía Martín', true)
               or private.nombre_feo('El Pollo', true)),
  'deja pasar nombres y apellidos de verdad («Nazario», «Pollán»…)');
select ok(private.nombre_feo('Los Polla Gorda') and not private.nombre_feo('Repollo Racing'), 'el de clubes sigue como estaba');

-- Cambiar el nombre o el mote desde la app.
select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$update public.perfiles set nombre = 'Gilipollas Pérez' where id = '10000000-0000-4000-8000-000000000004'$$), 'JAU156', 'no se pone un nombre feo');
select is(tests.error_de($$update public.perfiles set mote = 'p.u.t.a' where id = '10000000-0000-4000-8000-000000000004'$$), 'JAU156', 'ni un mote feo');
select is(tests.error_de($$update public.perfiles set nombre = 'Marta Salinas Ruiz', mote = 'La Zorro' where id = '10000000-0000-4000-8000-000000000004'$$), null, 'un nombre y un mote normales pasan');
reset role;

-- Al dar de alta la cuenta no se rompe nada: el nombre feo queda en «Sin nombre» y el mote feo se quita.
insert into auth.users (id, email, raw_user_meta_data)
values ('10000000-0000-4000-8000-0000000000f1', 'troll@ejemplo.test', '{"nombre":"Hijo de puta"}'::jsonb);
select is((select nombre from public.perfiles where id = '10000000-0000-4000-8000-0000000000f1'), 'Sin nombre', 'el alta con nombre feo queda en «Sin nombre»');
insert into auth.users (id, email, raw_user_meta_data)
values ('10000000-0000-4000-8000-0000000000f2', 'bien@ejemplo.test', '{"nombre":"Nazario Pollán"}'::jsonb);
select is((select nombre from public.perfiles where id = '10000000-0000-4000-8000-0000000000f2'), 'Nazario Pollán', 'y el normal se guarda como viene');

select * from finish();
rollback;
