-- Pruebas de la migración 142: «Crea tu club» a prueba de trolls. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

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

-- Nombres feos (y que los de verdad pasen).
select ok(private.nombre_feo('Los Polla Gorda') and private.nombre_feo('L0s P0ll4 G0rd4') and private.nombre_feo('Hijo-de-puta riders'),
  'palabrotas, también con números y guiones');
select ok(not (private.nombre_feo('Ruteros Sabinal') or private.nombre_feo('Pá onde vamos?') or private.nombre_feo('Repollo Racing')
               or private.nombre_feo('Canal Moto') or private.nombre_feo('Motoclub Viento Sur')),
  'los nombres normales pasan');

-- Solo el servidor confirma.
set local role anon;
select is(tests.error_de($$select public.confirmar_alta('x', 'x')$$), '42501', 'sin cuenta no se confirma');
reset role;

-- Pedirlo no crea nada: guarda una clave.
insert into public.peticiones_alta (id, tipo, nombre_club, contacto_nombre, contacto_email)
values ('4a142000-0000-4000-8000-000000000001', 'grupo', 'Los del Faro', 'Quique', 'quique@ejemplo.test'),
       ('4a142000-0000-4000-8000-000000000002', 'club', 'Los Polla Gorda', 'Troll', 'troll@ejemplo.test'),
       ('4a142000-0000-4000-8000-000000000003', 'club', 'Club Viejo', 'Vieja', 'vieja@ejemplo.test');
update public.peticiones_alta set ip_huella = repeat('ab', 16) where id = '4a142000-0000-4000-8000-000000000001';
select ok((select clave ~ '^[0-9a-f]{48}$' and estado = 'pendiente' and club_id is null from public.peticiones_alta where id = '4a142000-0000-4000-8000-000000000001'),
  'la petición guarda su clave y no crea club');
select is((select count(*)::int from public.clubes where nombre = 'Los del Faro'), 0, 'sin confirmar no hay club');

-- Confirmar crea el club privado y sin revisar.
set local role service_role;
create temp table r1 as select * from public.confirmar_alta((select clave from public.peticiones_alta where id = '4a142000-0000-4000-8000-000000000001'), 'los-del-faro');
grant select on r1 to public;
reset role;
select is((select estado || ' ' || direccion from r1), 'creado los-del-faro', 'al confirmar se crea');
select ok((select privado and not revisado from public.clubes where slug = 'los-del-faro'), 'nace privado y sin revisar');
select is((select club_id from public.peticiones_alta where id = '4a142000-0000-4000-8000-000000000001'), (select club_id from r1), 'la petición apunta su club');

-- Otro toque al enlace: lleva a la misma invitación, sin crear otro.
set local role service_role;
select is((select estado || ' ' || (token = (select token from r1))::text from public.confirmar_alta((select clave from public.peticiones_alta where id = '4a142000-0000-4000-8000-000000000001'), 'los-del-faro')),
  'ya true', 'otro toque lleva a la misma invitación');
reset role;
select is((select count(*)::int from public.clubes where nombre = 'Los del Faro'), 1, 'y no se crea otro');

-- Nombre feo: no se crea, queda para la administración.
set local role service_role;
select is((select estado from public.confirmar_alta((select clave from public.peticiones_alta where id = '4a142000-0000-4000-8000-000000000002'), 'los-polla-gorda')),
  'revisar', 'con nombre feo queda para revisar');
reset role;
select ok((select estado = 'pendiente' and confirmada_en is not null from public.peticiones_alta where id = '4a142000-0000-4000-8000-000000000002')
          and not exists (select 1 from public.clubes where nombre = 'Los Polla Gorda'), 'y no se crea el club');

-- Caducado a las 48 horas.
update public.peticiones_alta set creada_en = now() - interval '3 days' where id = '4a142000-0000-4000-8000-000000000003';
set local role service_role;
select is(tests.error_de(format('select public.confirmar_alta(%L, %L)', (select clave from public.peticiones_alta where id = '4a142000-0000-4000-8000-000000000003'), 'club-viejo')),
  'JAU141', 'un enlace caducado no vale');
reset role;

-- Quien lo lleva no lo hace público ni lo da por revisado, ni le pone un nombre feo. La persona 12 hace de presidente.
insert into public.miembros (club_id, usuario_id, rol) values ((select club_id from r1), '10000000-0000-4000-8000-000000000012', 'presidente');
select tests.como('10000000-0000-4000-8000-000000000012');
update public.clubes set privado = false, lema = 'Rodamos' where id = (select club_id from r1);
select is(tests.error_de(format('update public.clubes set revisado = true where id = %L', (select club_id from r1))), 'JAU051', 'darlo por revisado es cosa de la administración');
reset role;
select ok((select privado and lema = 'Rodamos' from public.clubes where id = (select club_id from r1)), 'sin revisar se queda privado (lo demás se guarda)');
select tests.como('10000000-0000-4000-8000-000000000012');
select is(tests.error_de(format('update public.clubes set nombre = %L where id = %L', 'Los Pichas Locas', (select club_id from r1))), 'JAU141', 'ni se le pone un nombre feo');
reset role;

-- «Es de broma»: desactiva y veta; el correo ya no pide más.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_revisar_club((select club_id from r1), false);
reset role;
select set_config('request.jwt.claims', '', true);
select ok(not exists (select 1 from public.clubes where id = (select club_id from r1))
          and exists (select 1 from private.vetados where email = 'quique@ejemplo.test'), 'se borra y se veta su correo');
select ok((select hasta > now() + interval '6 days' from private.conexiones_vetadas where huella = repeat('ab', 16)), 'y su conexión, una semana');
select is(tests.error_de($$insert into public.peticiones_alta (tipo, nombre_club, contacto_nombre, contacto_email, ip_huella) values ('club', 'Otro', 'Otro', 'otro@ejemplo.test', repeat('ab', 16))$$),
  'JAU045', 'desde esa conexión no se pide otro aunque cambie de correo');
select is(tests.error_de($$insert into public.peticiones_alta (tipo, nombre_club, contacto_nombre, contacto_email) values ('club', 'Otro', 'Quique', 'Quique@Ejemplo.test')$$),
  'JAU045', 'el correo vetado no puede pedir otro');

-- Por conexión, como mucho 3 al día.
insert into public.peticiones_alta (tipo, nombre_club, contacto_nombre, contacto_email, ip_huella)
select 'club', 'Prueba ' || g, 'Prueba', 'p' || g || '@ejemplo.test', repeat('cd', 16) from generate_series(1, 3) g;
select is(tests.error_de($$insert into public.peticiones_alta (tipo, nombre_club, contacto_nombre, contacto_email, ip_huella) values ('club', 'Cuarta', 'Prueba', 'p4@ejemplo.test', repeat('cd', 16))$$),
  'JAU045', 'la cuarta del día desde la misma conexión, no');

select * from finish();
rollback;
