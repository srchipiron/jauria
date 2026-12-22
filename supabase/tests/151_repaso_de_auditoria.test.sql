-- Pruebas de la migración 169: permisos iguales que antes, cuentas que se pueden borrar, plazas, cuentas y arreglos pequeños.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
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
grant execute on function tests.error_de(text) to anon, authenticated;

-- 1. Los permisos dicen lo mismo que las funciones de antes (copiadas aquí), para cada persona, permiso y club.
create function tests.antes_puede(p_permiso text, p_club uuid) returns boolean language sql stable security definer set search_path to '' as $$
  with yo as (
    select m.rol from public.miembros m join public.clubes c on c.id = m.club_id
    where m.usuario_id = (select auth.uid()) and m.club_id = p_club and m.activo and c.activo
  )
  select (p_permiso <> 'salidas.apuntarse' and private.es_admin() and exists (select 1 from public.clubes c where c.id = p_club))
    or coalesce(
      (select pm.concedido from public.permisos_miembro pm, yo
       where pm.club_id = p_club and pm.usuario_id = (select auth.uid()) and pm.permiso = p_permiso),
      exists (select 1 from yo join public.permisos_rol pr on pr.club_id = p_club and pr.rol = yo.rol and pr.permiso = p_permiso))
$$;
create function tests.antes_clubes_con(p_permiso text) returns uuid[] language sql stable security definer set search_path to '' as $$
  select case when (select (select auth.uid()) is not null
     and coalesce((select auth.jwt()) ->> 'aal', '') <> 'aal2' and not private.entro_con_google()
     and exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified')) then '{}'::uuid[] else (
    select coalesce(array_agg(distinct x.club_id), '{}') from (
      select m.club_id from public.miembros m where m.usuario_id = (select auth.uid()) and tests.antes_puede(p_permiso, m.club_id)
      union
      select c.id from public.clubes c where p_permiso <> 'salidas.apuntarse' and private.es_admin()
    ) x) end
$$;
create function tests.distintos() returns int language plpgsql as $$
declare
  v_u record; v_p record; v_c record; v_aal text; v_n int := 0;
begin
  for v_u in select id from auth.users union all select null loop
    foreach v_aal in array array['aal1', 'aal2'] loop
      perform set_config('request.jwt.claims', case when v_u.id is null then '' else json_build_object('sub', v_u.id, 'role', 'authenticated', 'aal', v_aal)::text end, true);
      for v_p in select distinct permiso from public.permisos_rol loop
        if (select coalesce(array_agg(x order by x), '{}') from unnest(private.clubes_con(v_p.permiso)) x)
           is distinct from (select coalesce(array_agg(x order by x), '{}') from unnest(tests.antes_clubes_con(v_p.permiso)) x) then
          v_n := v_n + 1;
        end if;
        for v_c in select id from public.clubes loop
          if private.puede(v_p.permiso, v_c.id) is distinct from tests.antes_puede(v_p.permiso, v_c.id) then
            v_n := v_n + 1;
          end if;
        end loop;
      end loop;
    end loop;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  return v_n;
end
$$;
select is(tests.distintos(), 0, 'mismos permisos que antes con los datos de ejemplo');
insert into public.permisos_miembro (club_id, usuario_id, permiso, concedido) values
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', 'socios.gestionar', true),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'socios.gestionar', false);
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values (gen_random_uuid(), '10000000-0000-4000-8000-000000000003', 'móvil', 'totp', 'verified', now(), now(), 'x');
update public.miembros set activo = false where club_id = 'c0000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000007';
select is(tests.distintos(), 0, 'y con permisos sueltos, código del móvil y gente de baja');
update public.clubes set activo = false where slug = 'ejemplo-norte';
select is(tests.distintos(), 0, 'y con un club desactivado');
update public.clubes set activo = true where slug = 'ejemplo-norte';
delete from auth.mfa_factors where user_id = '10000000-0000-4000-8000-000000000003';
delete from public.permisos_miembro where usuario_id in ('10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006');

-- 2. La tesorera de un día: sube de todo y borra su cuenta.
insert into auth.users (id, email, raw_user_meta_data) values
  ('5a000000-0000-4000-8000-000000000001', 'uno@auditoria.test', '{"nombre":"Uno de Prueba"}'),
  ('5a000000-0000-4000-8000-000000000002', 'dos@auditoria.test', '{"nombre":"Dos de Prueba"}'),
  ('5a000000-0000-4000-8000-000000000003', 'tres@auditoria.test', '{"nombre":"Tres de Prueba"}');
insert into public.miembros (club_id, usuario_id, rol) select 'c0000000-0000-4000-8000-000000000001', id, 'socio' from auth.users where email like '%@auditoria.test';
select set_config('request.jwt.claims', '{"sub":"5a000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
insert into public.imagenes (ruta, creada_por) values ('c0000000-0000-4000-8000-000000000001/auditoria.jpg', '5a000000-0000-4000-8000-000000000001');
insert into public.documentos (club_id, titulo, ruta, nombre_fichero, tipo, bytes, subido_por)
values ('c0000000-0000-4000-8000-000000000001', 'De la auditoría', 'c0000000-0000-4000-8000-000000000001/d.5b000000-0000-4000-8000-000000000001.pdf', 'a.pdf', 'application/pdf', 10, '5a000000-0000-4000-8000-000000000001');
insert into public.comercios (club_id, nombre, creado_por) values ('c0000000-0000-4000-8000-000000000001', 'Taller de la auditoría', '5a000000-0000-4000-8000-000000000001');
insert into public.movimientos (club_id, tipo, fecha, concepto, categoria, importe, origen) values ('c0000000-0000-4000-8000-000000000001', 'gasto', current_date, 'De la auditoría', 'otros', 5, 'a_mano');
insert into public.actas (club_id, organo, fecha, acuerdos, aprobada) values ('c0000000-0000-4000-8000-000000000001', 'junta_directiva', current_date, 'De la auditoría', true);
select set_config('request.jwt.claims', '', true);
select is(tests.error_de($$update public.imagenes set creada_por = null where ruta like '%/auditoria.jpg'$$), 'JAU053', 'con la cuenta viva, una imagen no se cambia');

-- 6. Las cuentas: tres pagan 30 €; uno borra su cuenta y otro paga después.
insert into public.cuotas (id, club_id, nombre, importe) values ('5c000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'De la auditoría', 30);
insert into public.cuota_pagos (cuota_id, usuario_id, club_id) select '5c000000-0000-4000-8000-000000000001', id, 'c0000000-0000-4000-8000-000000000001' from auth.users where email like '%@auditoria.test';
select is((select importe::int from public.movimientos where origen_id = '5c000000-0000-4000-8000-000000000001'), 90, 'tres pagos, 90 €');
select is(tests.error_de($$delete from auth.users where id = '5a000000-0000-4000-8000-000000000001'$$), null, 'quien subió cosas del club puede borrar su cuenta');
select ok((select creada_por is null from public.imagenes where ruta like '%/auditoria.jpg'), 'la imagen se queda, sin su nombre');
select ok((select subido_por is null from public.documentos where titulo = 'De la auditoría'), 'el documento, también');
select ok((select creado_por is null from public.comercios where nombre = 'Taller de la auditoría'), 'el comercio, también');
select ok((select anotado_por is null from public.movimientos where concepto = 'De la auditoría'), 'el apunte, también');
select ok((select creada_por is null and aprobada from public.actas where acuerdos = 'De la auditoría'), 'y el acta aprobada, que sigue aprobada');
insert into public.cuota_pagos (cuota_id, usuario_id, club_id) values ('5c000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001');
select is((select importe::int from public.movimientos where origen_id = '5c000000-0000-4000-8000-000000000001'), 120, 'otro pago suma a lo que ya había en la caja');
delete from public.cuota_pagos where cuota_id = '5c000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000006';
select is((select importe::int from public.movimientos where origen_id = '5c000000-0000-4000-8000-000000000001'), 90, 'y desmarcar uno quita solo ese');
delete from public.cuotas where id = '5c000000-0000-4000-8000-000000000001';
select is((select count(*)::int from private.pagos_sin_cuenta), 0, 'al borrar la cuota no queda nada guardado');

-- 3. El podio del año pasado, solo desde el 15 de enero.
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$select * from public.palmares_del_club('c0000000-0000-4000-8000-000000000001')$$), null, 'el palmarés se lee');
reset role;
select is(
  (select count(*)::int from public.palmares_temporadas t where t.club_id = 'c0000000-0000-4000-8000-000000000001'
     and now() < make_timestamptz(t.anio + 1, 1, 15, 0, 0, 0, 'Europe/Madrid') and t.cerrada_en >= now()),
  0, 'y no cierra un año antes de tiempo');

-- 4. Las plazas cuentan a los inscritos.
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, creado_por, plazas, abierta, inscripcion)
values ('5d000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'De la auditoría', now() + interval '5 days', 'La plaza', null, 2, true, true);
insert into public.inscripciones (salida_id, club_id, usuario_id, nombre, acompanantes)
values ('5d000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000002', 'Dos', 1);
select ok(private.salida_completa('5d000000-0000-4000-8000-000000000001'), 'dos inscritos llenan dos plazas');
select is(tests.error_de($$insert into public.asistencias (salida_id, club_id, usuario_id) values ('5d000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006')$$), 'JAU020', 'y nadie más entra con «Voy»');
select is(tests.error_de($$insert into public.asistencias (salida_id, club_id, usuario_id) values ('5d000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000002')$$), null, 'quien ya tiene su sitio, sí');

-- 8. Los teléfonos de la salida, con las reglas de la ficha.
insert into public.perfiles_reservados (usuario_id, telefono, telefono_visible) values ('5a000000-0000-4000-8000-000000000002', '600000002', false)
on conflict (usuario_id) do update set telefono = excluded.telefono, telefono_visible = false;
select tests.como('10000000-0000-4000-8000-000000000002');
select is((select telefono from public.telefonos_de_salida('5d000000-0000-4000-8000-000000000001') where usuario_id = '5a000000-0000-4000-8000-000000000002'), '600000002', 'la junta ve el teléfono de quien va');
reset role;
select tests.como('10000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.telefonos_de_salida('5d000000-0000-4000-8000-000000000001')), 0, 'un socio, solo los que se enseñan');
reset role;
set local role anon;
select is(tests.error_de($$select public.telefonos_de_salida('5d000000-0000-4000-8000-000000000001')$$), '42501', 'sin sesión, ninguno');
reset role;

-- 5. Quien sale del club deja sus permisos sueltos y su llave.
insert into public.permisos_miembro (club_id, usuario_id, permiso, concedido) values ('c0000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000003', 'socios.gestionar', true);
insert into public.sede_llaves (club_id, usuario_id) values ('c0000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000003');
update public.miembros set activo = false where usuario_id = '5a000000-0000-4000-8000-000000000003';
select is((select count(*)::int from public.permisos_miembro where usuario_id = '5a000000-0000-4000-8000-000000000003')
        + (select count(*)::int from public.sede_llaves where usuario_id = '5a000000-0000-4000-8000-000000000003'), 0, 'fuera del club, ni permisos sueltos ni llave');

-- Una solicitud solo cambia de estado.
select tests.como('10000000-0000-4000-8000-000000000002');
select is(tests.error_de($$update public.solicitudes set traido_por = '10000000-0000-4000-8000-000000000002'$$), '42501', 'la junta no cambia quién trajo a alguien');
reset role;
select set_config('request.jwt.claims', '', true);

-- 7. Un grupo que se llama como una página de Jauría.
insert into public.peticiones_alta (id, nombre_club, tipo, contacto_nombre, contacto_email, estado)
values ('5e000000-0000-4000-8000-000000000001', 'Rutas', 'grupo', 'Ana de Prueba', 'ana@auditoria.test', 'pendiente');
select is((select direccion from public.alta_desde_peticion('5e000000-0000-4000-8000-000000000001', 'rutas')), 'grupo-rutas', '«Rutas» se puede crear, con otra dirección');
select is((select count(*)::int from unnest(regexp_split_to_array((select pg_get_constraintdef(oid) from pg_constraint where conname = 'clubes_slug_no_reservado'), '''')) x
           where x ~ '^[a-z-]+$' and not private.direccion_reservada(x)), 0, 'la lista de direcciones es la misma que la de la regla');

-- Los avisos con la app cerrada, solo a los servicios de los navegadores.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.error_de($$select public.guardar_suscripcion_avisos('https://ejemplo.test/x', 'p', 'a')$$), 'JAU120', 'otra dirección no se guarda');
select is(tests.error_de($$select public.guardar_suscripcion_avisos('https://fcm.googleapis.com/fcm/send/x', 'p', 'a')$$), null, 'la de Chrome, sí');
select is(tests.error_de($$select public.guardar_suscripcion_avisos('https://web.push.apple.com/x', 'p', 'a')$$), null, 'y la del iPhone');
reset role;

select * from finish();
rollback;
