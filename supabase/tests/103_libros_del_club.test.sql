-- Pruebas de la migración 119: libro de socios (altas y bajas solas) y libro de actas (borrador y aprobada).
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Libro de socios: los del seed ya están, con número; los simpatizantes no.
select ok((select count(*) from public.libro_socios where club_id = 'c0000000-0000-4000-8000-000000000001' and baja is null) >= 9,
  'los socios del club ya están en el libro');
select is((select count(*)::int from public.libro_socios where usuario_id = '10000000-0000-4000-8000-000000000012'), 0,
  'el simpatizante no es asociado');

-- Si Toni (…09) se va, causa baja; si vuelve, abre otra fila con otro número.
update public.miembros set activo = false where usuario_id = '10000000-0000-4000-8000-000000000009' and club_id = 'c0000000-0000-4000-8000-000000000001';
select isnt((select baja from public.libro_socios where usuario_id = '10000000-0000-4000-8000-000000000009'), null, 'al irse, causa baja');
update public.miembros set activo = true where usuario_id = '10000000-0000-4000-8000-000000000009' and club_id = 'c0000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.libro_socios where usuario_id = '10000000-0000-4000-8000-000000000009'), 2, 'al volver, otra alta');

-- Un aspirante que pasa a socio entra en el libro.
select is((select count(*)::int from public.libro_socios l join public.miembros m on m.usuario_id = l.usuario_id and m.club_id = l.club_id
           where m.rol = 'aspirante'), 0, 'los aspirantes aún no');
update public.miembros set rol = 'socio'
where usuario_id = (select usuario_id from public.miembros where rol = 'aspirante' and club_id = 'c0000000-0000-4000-8000-000000000001' order by usuario_id limit 1)
  and club_id = 'c0000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.libro_socios where rol = 'socio' and baja is null and club_id = 'c0000000-0000-4000-8000-000000000001'
           and usuario_id in (select usuario_id from public.miembros where rol = 'socio')), 
          (select count(*)::int from public.miembros where rol = 'socio' and activo and club_id = 'c0000000-0000-4000-8000-000000000001'),
  'al pasar a socio, entra');

-- La socia Elena (…06) no ve el libro de socios.
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.libro_socios), 0, 'el libro de socios lo ve la junta');
reset role;

-- Actas: la junta escribe un borrador con número; la socia no lo ve hasta que se aprueba.
select tests.como('10000000-0000-4000-8000-000000000001');
insert into public.actas (club_id, organo, fecha, lugar, acuerdos)
values ('c0000000-0000-4000-8000-000000000001', 'asamblea_ordinaria', '2026-12-01', 'Bar El Cruce', 'Se aprueban las cuentas de 2026.');
select is((select numero from public.actas where acuerdos like 'Se aprueban las cuentas%'), 1, 'el acta lleva número');
reset role;

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.actas), 0, 'el borrador no lo ven los socios');
select throws_ok($$insert into public.actas (club_id, organo, fecha, acuerdos) values ('c0000000-0000-4000-8000-000000000001', 'junta_directiva', '2026-12-01', 'x')$$,
  '42501', null, 'ni escriben actas');
reset role;

select tests.como('10000000-0000-4000-8000-000000000001');
update public.actas set aprobada = true where numero = 1 and club_id = 'c0000000-0000-4000-8000-000000000001';
select throws_ok($$update public.actas set acuerdos = 'Otra cosa' where numero = 1$$, 'P0001', null, 'aprobada, no se cambia');
select throws_ok($$delete from public.actas where numero = 1$$, 'P0001', null, 'ni se borra');
reset role;

select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.actas), 1, 'aprobada, la ven los socios');
reset role;

select tests.como('10000000-0000-4000-8000-000000000021');
select is((select count(*)::int from public.actas), 0, 'otro club no la ve');
reset role;

select * from finish();
rollback;
