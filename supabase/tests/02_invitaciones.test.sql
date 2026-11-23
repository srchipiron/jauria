-- Pruebas del alta de socios por invitación. Se apoyan en los datos de ejemplo (supabase/seed.sql).
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

-- ---------------------------------------------------------------------------------------------
-- Ayudas (las mismas que en 01_rls.test.sql)
-- ---------------------------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

create function tests.sin_sesion() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'anon', true);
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

create function tests.filas(p_sql text) returns int language plpgsql as $$
declare
  v_filas int;
begin
  execute p_sql;
  get diagnostics v_filas = row_count;
  return v_filas;
end
$$;

-- Para pasar el enlace secreto de una sesión a otra, como haría la junta por WhatsApp.
create table tests.enlaces (nombre text primary key, token text not null);
grant all on tests.enlaces to anon, authenticated;

-- Clubes:   demo = c0000000-0000-4000-8000-000000000001     norte = c0000000-0000-4000-8000-000000000002
-- Usuarios: 1000…02 junta (demo) · 06 socio (demo) · 21 presidenta (norte) · 22 socio (norte)

-- ---------------------------------------------------------------------------------------------
-- Un socio raso ni ve ni crea invitaciones
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$insert into public.invitaciones (club_id, nombre)
                           values ('c0000000-0000-4000-8000-000000000001', 'Colada')$$),
          '42501', 'un socio no invita');

-- ---------------------------------------------------------------------------------------------
-- La junta invita
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000002');

select is(tests.error_de($$insert into public.invitaciones (club_id, nombre, rol, token, estado)
                           values ('c0000000-0000-4000-8000-000000000001', 'Invitada Uno', 'socio', 'elegido-a-mano', 'aceptada')$$),
          null, 'la junta crea una invitación');
select is((select estado from public.invitaciones where nombre = 'Invitada Uno'), 'pendiente',
          'la invitación nace pendiente aunque se pida otra cosa');
select is((select length(token) from public.invitaciones where nombre = 'Invitada Uno'), 64,
          'el enlace secreto lo pone la base de datos, no quien invita');
select is(tests.error_de($$insert into public.invitaciones (club_id, nombre, rol)
                           values ('c0000000-0000-4000-8000-000000000001', 'Quiere Mandar', 'presidente')$$),
          'JAU030', 'desde un club no se invita a nadie como presidente');
select is(tests.error_de($$insert into public.invitaciones (club_id, nombre)
                           values ('c0000000-0000-4000-8000-000000000002', 'En Casa Ajena')$$),
          '42501', 'la junta no invita a otro club');
select is(tests.error_de($$update public.invitaciones set estado = 'aceptada' where nombre = 'Invitada Uno'$$),
          'JAU041', 'la junta no puede dar una invitación por aceptada');

-- Invitar a quien lo pidió por la web da la solicitud por atendida.
select is(tests.error_de($$insert into public.invitaciones (club_id, nombre, email, solicitud_id)
                           select club_id, nombre, email, id from public.solicitudes where email = 'rosa.candidata@correo.test'$$),
          null, 'la junta invita a quien lo pidió por la web');
select is((select estado from public.solicitudes where email = 'rosa.candidata@correo.test'), 'aceptada',
          'y la solicitud queda atendida');

insert into tests.enlaces select nombre, token from public.invitaciones where nombre = 'Invitada Uno';

-- ---------------------------------------------------------------------------------------------
-- Sin sesión: con el enlace se ve la invitación, y nada más
-- ---------------------------------------------------------------------------------------------
select tests.sin_sesion();

select is((select valida from public.invitacion_ver((select token from tests.enlaces where nombre = 'Invitada Uno'))), true,
          'con el enlace se ve la invitación sin haber entrado');
select is((select club_slug from public.invitacion_ver((select token from tests.enlaces where nombre = 'Invitada Uno'))), 'demo',
          'y dice a qué club es');
select is((select count(*) from public.invitacion_ver('enlace-inventado')), 0::bigint, 'un enlace inventado no enseña nada');
select is(tests.error_de('select 1 from public.invitaciones'), '42501', 'sin sesión no se lee la tabla de invitaciones');
select is(tests.error_de(format('select public.invitacion_aceptar(%L)', (select token from tests.enlaces where nombre = 'Invitada Uno'))),
          '42501', 'sin sesión no se acepta una invitación');

-- ---------------------------------------------------------------------------------------------
-- La persona invitada (aquí, alguien con cuenta en otro club) acepta
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000022');

select is((select count(*) from public.noticias where club_id = 'c0000000-0000-4000-8000-000000000001' and visibilidad = 'socios'),
          0::bigint, 'antes de aceptar no ve las noticias internas del club');
select is(public.invitacion_aceptar((select token from tests.enlaces where nombre = 'Invitada Uno')), 'demo',
          'acepta la invitación');
select is((select rol::text from public.miembros
           where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000022'),
          'socio', 'queda en el club con el rol de la invitación');
select is((select count(*) from public.noticias where club_id = 'c0000000-0000-4000-8000-000000000001' and visibilidad = 'socios'),
          2::bigint, 'y ya ve las noticias internas');
select is((select array_agg(slug order by slug) from public.mis_clubes()), array['demo', 'ejemplo-norte'],
          'pertenece a los dos clubes');
select is(tests.error_de(format('select public.invitacion_aceptar(%L)', (select token from tests.enlaces where nombre = 'Invitada Uno'))),
          'JAU040', 'una invitación no se usa dos veces');

-- ---------------------------------------------------------------------------------------------
-- Quien ya es del club, invitación anulada e invitación caducada
-- ---------------------------------------------------------------------------------------------
select tests.como('10000000-0000-4000-8000-000000000002');
select is((select estado from public.invitaciones where nombre = 'Invitada Uno'), 'aceptada', 'la junta ve que se aceptó');
select is((select aceptada_por::text from public.invitaciones where nombre = 'Invitada Uno'), '10000000-0000-4000-8000-000000000022',
          'y quién la aceptó');
insert into public.invitaciones (club_id, nombre) values
  ('c0000000-0000-4000-8000-000000000001', 'Invitada Dos'),
  ('c0000000-0000-4000-8000-000000000001', 'Invitada Tres');
insert into tests.enlaces select nombre, token from public.invitaciones where nombre in ('Invitada Dos', 'Invitada Tres');

select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de(format('select public.invitacion_aceptar(%L)', (select token from tests.enlaces where nombre = 'Invitada Dos'))),
          'JAU042', 'quien ya es del club no gasta una invitación');

select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.filas($$update public.invitaciones set estado = 'anulada' where nombre = 'Invitada Dos'$$), 1,
          'la junta anula una invitación');
select is(tests.error_de($$update public.invitaciones set estado = 'pendiente' where nombre = 'Invitada Dos'$$),
          'JAU041', 'una invitación anulada no se reabre');

reset role;
update public.invitaciones set caduca_en = now() - interval '1 day' where nombre = 'Invitada Tres';

select tests.como('10000000-0000-4000-8000-000000000021');
select is(tests.error_de(format('select public.invitacion_aceptar(%L)', (select token from tests.enlaces where nombre = 'Invitada Dos'))),
          'JAU040', 'una invitación anulada no sirve');
select is((select valida from public.invitacion_ver((select token from tests.enlaces where nombre = 'Invitada Dos'))), false,
          'y al abrir el enlace se ve que no es válida');
select is(tests.error_de(format('select public.invitacion_aceptar(%L)', (select token from tests.enlaces where nombre = 'Invitada Tres'))),
          'JAU040', 'una invitación caducada no sirve');
select is((select count(*) from public.miembros
           where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000021'),
          0::bigint, 'y quien lo intentó no ha entrado en el club');

-- ---------------------------------------------------------------------------------------------
-- Si se borra la cuenta de quien aceptó, la invitación se queda (cerrada) y no lo impide
-- ---------------------------------------------------------------------------------------------
reset role;
select lives_ok($$delete from auth.users where id = '10000000-0000-4000-8000-000000000022'$$,
                'se puede borrar la cuenta de quien aceptó una invitación');
select is((select estado || ' / ' || coalesce(aceptada_por::text, 'sin cuenta') from public.invitaciones where nombre = 'Invitada Uno'),
          'aceptada / sin cuenta', 'la invitación sigue aceptada, ya sin cuenta asociada');

select * from finish();
rollback;
