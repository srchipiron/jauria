-- Pruebas de la migración 140: «Crea tu club o grupo» da de alta al momento. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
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

-- Ni sin cuenta ni con cuenta se puede llamar: solo el servidor.
set local role anon;
select is(tests.error_de($$select public.alta_desde_peticion(gen_random_uuid(), 'x')$$), '42501', 'sin cuenta no se da de alta nada');
reset role;
set local role authenticated;
select is(tests.error_de($$select public.alta_desde_peticion(gen_random_uuid(), 'x')$$), '42501', 'con cuenta tampoco');
reset role;

-- Dos peticiones con el mismo nombre que un club que ya existe («demo»): cada una se lleva una dirección libre.
insert into public.peticiones_alta (id, tipo, nombre_club, localidad, provincia, contacto_nombre, contacto_email, padrino)
values ('4a140000-0000-4000-8000-000000000001', 'grupo', 'Demo', 'Garrucha', 'Almería', 'Quique', 'quique@ejemplo.test', 'demo'),
       ('4a140000-0000-4000-8000-000000000002', 'club', 'Demo', null, null, 'Rosa', 'rosa@ejemplo.test', null);

set local role service_role;
create temp table altas as
  select 1 as n, * from public.alta_desde_peticion('4a140000-0000-4000-8000-000000000001', 'demo')
  union all
  select 2, * from public.alta_desde_peticion('4a140000-0000-4000-8000-000000000002', 'demo');
reset role;

select is((select direccion from altas where n = 1), 'demo-2', 'si la dirección está cogida, se busca otra');
select is((select direccion from altas where n = 2), 'demo-3', 'y la siguiente, otra más');
select is((select tipo || ' · ' || localidad from public.clubes where slug = 'demo-2'), 'grupo · Garrucha', 'el grupo nace con su tipo y su sitio');
select is((select rol || ' · ' || nombre || ' · ' || estado from public.invitaciones i join altas a on a.token = i.token where a.n = 1),
          'presidente · Quique · pendiente', 'con su invitación de quien lo lleva');
select is((select estado from public.peticiones_alta where id = '4a140000-0000-4000-8000-000000000001'), 'hecha', 'la petición queda hecha');
select is((select p.slug from public.suscripciones s join public.clubes c on c.id = s.club_id join public.clubes p on p.id = s.padrino_id
           where c.slug = 'demo-2'), 'demo', 'y con su padrino, si venía de parte de otro club');

set local role service_role;
select is(tests.error_de($$select public.alta_desde_peticion('4a140000-0000-4000-8000-000000000001', 'demo')$$), 'JAU140',
          'una petición ya hecha no da otro club');
reset role;

-- Por email, como mucho 3 al día (con el alta al momento ninguna queda pendiente).
insert into public.peticiones_alta (nombre_club, contacto_nombre, contacto_email) values ('Otro', 'Quique', 'QUIQUE@ejemplo.test');
insert into public.peticiones_alta (nombre_club, contacto_nombre, contacto_email) values ('Otro más', 'Quique', 'quique@ejemplo.test');
select is(tests.error_de($$insert into public.peticiones_alta (nombre_club, contacto_nombre, contacto_email)
                           values ('Y otro', 'Quique', 'quique@ejemplo.test')$$), 'JAU045', 'la cuarta del mismo email, no');
select is(tests.error_de($$insert into public.peticiones_alta (nombre_club, contacto_nombre, contacto_email)
                           values ('Uno más', 'Ana', 'ana@ejemplo.test')$$), null, 'otra persona, sí');

select * from finish();
rollback;
