-- Pruebas del repaso general (migración 35): salidas que no se tocan por detrás, rutas libres, moderación, denuncias,
-- bloqueos, salir del club, junta y carné. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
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
  return coalesce(nullif(v_pista, ''), sqlstate);
end
$$;

-- Viento Sur (c…01): 01 presidente · 02 y 03 junta · 04 jefa de ruta · 07, 08 y 09 socios. 30…21: salida ya celebrada.

-- ---------------------------------------------------------------- Salidas
select tests.como('10000000-0000-4000-8000-000000000004');
select is(tests.error_de($$update public.salidas set estado = 'cancelada' where id = '30000000-0000-4000-8000-000000000021'$$),
          'JAU027', 'una salida que ya ha empezado no se cancela por detrás');
select is(tests.error_de($$delete from public.salidas where id = '30000000-0000-4000-8000-000000000021'$$),
          'JAU029', 'ni se borra');
select is(tests.error_de($$update public.salidas set ruta = '[[36.8,-2.4],[37.9,-2.4]]' where id = '30000000-0000-4000-8000-000000000001'$$),
          'JAU024', 'una ruta con un salto de más de 30 km no vale');
select is(tests.error_de($$update public.salidas set cartel_ruta = 'c0000000-0000-4000-8000-000000000001/logo.x.webp' where id = '30000000-0000-4000-8000-000000000001'$$),
          'JAU050', 'el cartel tiene que ser un cartel');

select tests.como('10000000-0000-4000-8000-000000000007');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro, abierta)
values ('3d000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Libre abierta', now() + interval '3 days', 'Aquí', true);
select is((select abierta from public.salidas where id = '3d000000-0000-4000-8000-000000000001'), false,
          'una ruta libre no sale en la web pública del club');

-- ---------------------------------------------------------------- Moderar un perfil
reset role;
update public.perfiles set foto_ruta = 'u/10000000-0000-4000-8000-000000000007/cara.webp', mote = 'Mote feo'
 where id = '10000000-0000-4000-8000-000000000007';
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$select * from public.moderar_perfil('10000000-0000-4000-8000-000000000007', true, false, true)$$),
          'JAU033', 'un socio no retira lo del perfil de otro');
select tests.como('10000000-0000-4000-8000-000000000002');
select is((select foto from public.moderar_perfil('10000000-0000-4000-8000-000000000007', true, false, true)),
          'u/10000000-0000-4000-8000-000000000007/cara.webp', 'la junta retira la foto y devuelve su ruta para borrarla');
reset role;
select is((select coalesce(foto_ruta, '') || '|' || coalesce(mote, '') from public.perfiles where id = '10000000-0000-4000-8000-000000000007'), '|',
          'la foto y los textos quedan quitados');
select is((select count(*) from public.registro_moderacion where sobre = '10000000-0000-4000-8000-000000000007'), 1::bigint, 'y queda anotado');

-- ---------------------------------------------------------------- Denuncias y bloqueos
select tests.como('10000000-0000-4000-8000-000000000008');
select is(tests.error_de($$insert into public.denuncias (club_id, tipo, ref, denunciado, motivo)
                           values ('c0000000-0000-4000-8000-000000000001', 'perfil', '10000000-0000-4000-8000-000000000007',
                                   '10000000-0000-4000-8000-000000000007', 'Foto que no toca')$$),
          null, 'un socio denuncia un perfil');
select tests.como('10000000-0000-4000-8000-000000000009');
select is((select count(*) from public.denuncias), 0::bigint, 'otro socio no ve las denuncias de los demás');
select tests.como('10000000-0000-4000-8000-000000000002');
select is((select count(*) from public.denuncias where estado = 'abierta'), 1::bigint, 'la junta las ve');
select is(tests.error_de($$update public.denuncias set estado = 'resuelta'$$), null, 'y las resuelve');

select tests.como('10000000-0000-4000-8000-000000000008');
insert into public.bloqueos (bloqueado_id) values ('10000000-0000-4000-8000-000000000007');
select tests.como('10000000-0000-4000-8000-000000000007');
select is((select count(*) from public.bloqueos), 0::bigint, 'quien está bloqueado no lo sabe');

-- ---------------------------------------------------------------- Personas
-- A alguien de la junta solo lo da de baja quien administra el club.
select tests.como('10000000-0000-4000-8000-000000000003');
select is(tests.error_de($$update public.miembros set activo = false where usuario_id = '10000000-0000-4000-8000-000000000002' and club_id = 'c0000000-0000-4000-8000-000000000001'$$),
          'JAU032', 'la junta no da de baja a otro de la junta');

-- Irse del club: fuera de las salidas que vienen y el carné cambia de enlace.
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.asistencias (salida_id, usuario_id) values ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009')
on conflict do nothing;
create table tests.carne as select carne_token from public.miembros where usuario_id = '10000000-0000-4000-8000-000000000009' and club_id = 'c0000000-0000-4000-8000-000000000001';
select tests.como('10000000-0000-4000-8000-000000000009');
select lives_ok($$select public.salir_del_club('c0000000-0000-4000-8000-000000000001')$$, 'un socio se va del club él mismo');
reset role;
select is((select count(*) from public.asistencias a join public.salidas s on s.id = a.salida_id
           where a.usuario_id = '10000000-0000-4000-8000-000000000009' and s.fecha > now()), 0::bigint,
          'y deja de estar apuntado a las salidas que vienen');
select isnt((select carne_token from public.miembros where usuario_id = '10000000-0000-4000-8000-000000000009' and club_id = 'c0000000-0000-4000-8000-000000000001'),
            (select carne_token from tests.carne), 'y su carné viejo deja de valer');

-- El único presidente no se puede ir sin dejar a otro.
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$select public.salir_del_club('c0000000-0000-4000-8000-000000000001')$$), 'JAU031',
          'el único presidente no se va sin dejar a otro');

-- El carné de quien ya no es del club no enseña su foto.
reset role;
update public.perfiles set foto_ruta = 'u/10000000-0000-4000-8000-000000000009/cara.webp' where id = '10000000-0000-4000-8000-000000000009';
select is((select foto_ruta from public.ver_carne((select carne_token from public.miembros where usuario_id = '10000000-0000-4000-8000-000000000009' and club_id = 'c0000000-0000-4000-8000-000000000001'))),
          null, 'el carné de quien se fue no enseña su foto');

select * from finish();
rollback;
