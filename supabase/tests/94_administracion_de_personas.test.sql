-- Pruebas de la migración 110: la ficha de cada persona en la administración.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.pista_de(p_sql text) returns text language plpgsql as $$
declare v_pista text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_pista = pg_exception_hint;
  return v_pista;
end
$$;
-- Cada llamada de la administración deja la transacción sin sesión: la ficha se pide entrando otra vez.
create function tests.ficha(p_usuario uuid) returns jsonb language plpgsql as $$
begin
  perform tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
  return public.admin_ficha(p_usuario);
end
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Un mensaje de Elena en el chat de Viento Sur, para borrarlo después.
insert into public.chat_mensajes (id, club_id, canal, autor_id, texto)
values ('e1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'general',
        '10000000-0000-4000-8000-000000000006', 'Mensaje que hay que borrar');

-- Alguien del club no puede ver ni tocar la ficha de nadie.
select tests.como('10000000-0000-4000-8000-000000000006');
select is(tests.pista_de($$select public.admin_ficha('10000000-0000-4000-8000-000000000007')$$), 'JAU090',
  'un socio no ve la ficha de otra persona');
select is(tests.pista_de($$select public.admin_apuntar('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000007')$$), 'JAU090',
  'un socio no apunta a otros');
reset role;
select ok(not has_function_privilege('anon', 'public.admin_ficha(uuid)', 'execute'), 'sin sesión no se llama');

-- La administración (con el código del móvil).
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.ficha('10000000-0000-4000-8000-000000000006') ->> 'email', 'socio@demo.test', 'la ficha trae su correo');
select ok(jsonb_array_length(tests.ficha('10000000-0000-4000-8000-000000000006') -> 'mensajes') >= 1, 'y lo que ha escrito');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_editar_perfil('10000000-0000-4000-8000-000000000006', '  Elena Vargas Ruiz ', 'La Vargas', '');
select is((tests.ficha('10000000-0000-4000-8000-000000000006') ->> 'nombre'), 'Elena Vargas Ruiz', 'le cambia el nombre');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_editar_reservado('10000000-0000-4000-8000-000000000006', '611 111 111', 'Paco', '622 222 222');
select is((tests.ficha('10000000-0000-4000-8000-000000000006') ->> 'emergencia_nombre'), 'Paco', 'le cambia el contacto de emergencia');

-- Salidas: apuntar, no en otro club, pasar de una a otra y quitar.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.pista_de($$select public.admin_apuntar('30000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000006')$$), 'JAU117',
  'no la apunta a una salida de un club que no es el suyo');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_apuntar('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006');
reset role;
select ok(exists (select 1 from public.asistencias where salida_id = '30000000-0000-4000-8000-000000000002' and usuario_id = '10000000-0000-4000-8000-000000000006'),
  'la apunta a una salida de su club');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_cambiar_de_salida('30000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006');
reset role;
select is((select array_agg(salida_id::text order by salida_id) from public.asistencias
            where usuario_id = '10000000-0000-4000-8000-000000000006' and salida_id in ('30000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002')),
  array['30000000-0000-4000-8000-000000000001'], 'la pasa de una salida a otra');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_quitar('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006');
reset role;
select ok(not exists (select 1 from public.asistencias where salida_id = '30000000-0000-4000-8000-000000000001' and usuario_id = '10000000-0000-4000-8000-000000000006'),
  'y la quita');

-- La mete en el otro club sin invitación.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_meter_en_club('c0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006', 'socio');
reset role;
select ok(exists (select 1 from public.miembros where club_id = 'c0000000-0000-4000-8000-000000000002' and usuario_id = '10000000-0000-4000-8000-000000000006' and activo),
  'la mete en otro club con su papel');

-- Borra su mensaje.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_borrar_mensaje('e1000000-0000-4000-8000-000000000001');
reset role;
select ok(not exists (select 1 from public.chat_mensajes where id = 'e1000000-0000-4000-8000-000000000001'), 'borra lo que ha escrito');

reset role;
select ok((select count(*) from private.registro_admin where accion in ('Datos de una persona', 'Teléfonos de una persona', 'Apuntar a una salida',
            'Cambiar de salida', 'Quitar de una salida', 'Meter en un club', 'Borrar un mensaje')) >= 7, 'todo queda en el registro');

select * from finish();
rollback;
