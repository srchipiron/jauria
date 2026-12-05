-- La ficha de cada persona en la administración: todo lo que te pueden pedir arreglar, en una pantalla.
-- Cambiar sus datos y su teléfono, meterla en un club con su papel, apuntarla, quitarla o pasarla de una salida a otra
-- y ver (y borrar) lo que ha escrito. Todo con `private.exigir_admin()` y apuntado en el registro de la administración.
-- El correo (cambiarlo o darlo por confirmado) va por el servidor con la clave de servicio, no por aquí.

-- -------------------------------------------------------------------------------------------- La ficha
create function public.admin_ficha(p_usuario uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_ficha jsonb;
begin
  perform private.exigir_admin();
  select jsonb_build_object(
    'id', u.id,
    'email', u.email,
    'creado_en', u.created_at,
    'ultimo_acceso', u.last_sign_in_at,
    'suspendida', coalesce(u.banned_until > now(), false),
    'es_admin', exists (select 1 from private.administradores a where a.usuario_id = u.id),
    -- Sin fila en correo_verificado es una cuenta de antes: se da por bueno.
    'correo_confirmado', coalesce((select cv.verificado_en is not null from public.correo_verificado cv where cv.usuario_id = u.id), true),
    'nombre', p.nombre, 'mote', p.mote, 'localidad', p.localidad, 'moto', p.moto, 'foto_ruta', p.foto_ruta,
    'telefono', r.telefono, 'emergencia_nombre', r.emergencia_nombre, 'emergencia_telefono', r.emergencia_telefono,
    'clubes', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'slug', c.slug, 'tipo', c.tipo, 'rol', m.rol,
                                          'activo', m.activo, 'alta_en', m.alta_en)
                       order by m.activo desc, c.nombre)
      from public.miembros m join public.clubes c on c.id = m.club_id where m.usuario_id = u.id), '[]'::jsonb),
    -- Las salidas que vienen y las diez últimas.
    'salidas', coalesce((
      select jsonb_agg(x.s order by x.fecha desc) from (
        select jsonb_build_object('id', s.id, 'titulo', s.titulo, 'fecha', s.fecha, 'club', c.nombre, 'club_id', c.id,
                                  'cancelada', s.estado = 'cancelada') as s, s.fecha
        from public.asistencias a join public.salidas s on s.id = a.salida_id join public.clubes c on c.id = s.club_id
        where a.usuario_id = u.id and (s.fecha >= now() or s.id in (
          select a2.salida_id from public.asistencias a2 join public.salidas s2 on s2.id = a2.salida_id
          where a2.usuario_id = u.id and s2.fecha < now() order by s2.fecha desc limit 10))
      ) x), '[]'::jsonb),
    -- Lo último que ha escrito en chats y comentarios.
    'mensajes', coalesce((
      select jsonb_agg(x.m order by x.creado_en desc) from (
        select jsonb_build_object('id', cm.id, 'texto', cm.texto, 'audio', cm.audio_ruta is not null, 'creado_en', cm.creado_en,
                                  'club', c.nombre, 'canal', cm.canal,
                                  'donde', coalesce(s.titulo, n.titulo)) as m, cm.creado_en
        from public.chat_mensajes cm join public.clubes c on c.id = cm.club_id
        left join public.salidas s on s.id = cm.salida_id left join public.noticias n on n.id = cm.noticia_id
        where cm.autor_id = u.id order by cm.creado_en desc limit 30
      ) x), '[]'::jsonb)
  ) into v_ficha
  from auth.users u
  left join public.perfiles p on p.id = u.id
  left join public.perfiles_reservados r on r.usuario_id = u.id
  where u.id = p_usuario;
  return v_ficha;
end $$;

-- Las salidas que vienen en los clubes de la persona, para apuntarla o pasarla a otra.
create function public.admin_salidas_para(p_usuario uuid)
returns table (id uuid, titulo text, fecha timestamptz, club text, apuntada boolean, llena boolean)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select s.id, s.titulo, s.fecha, c.nombre,
         exists (select 1 from public.asistencias a where a.salida_id = s.id and a.usuario_id = p_usuario),
         s.plazas is not null and s.apuntados >= s.plazas
  from public.salidas s
  join public.clubes c on c.id = s.club_id
  join public.miembros m on m.club_id = s.club_id and m.usuario_id = p_usuario and m.activo
  where s.fecha >= now() and s.estado <> 'cancelada'
  order by s.fecha
  limit 60;
end $$;

-- -------------------------------------------------------------------------------------------- Sus datos
create function public.admin_editar_perfil(p_usuario uuid, p_nombre text, p_mote text, p_localidad text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := private.exigir_admin();
begin
  update public.perfiles
     set nombre = btrim(p_nombre), mote = nullif(btrim(p_mote), ''), localidad = nullif(btrim(p_localidad), '')
   where id = p_usuario;
  perform private.anotar(v_yo, 'Datos de una persona', jsonb_build_object('persona', btrim(p_nombre)));
end $$;

create function public.admin_editar_reservado(p_usuario uuid, p_telefono text, p_emergencia_nombre text, p_emergencia_telefono text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := private.exigir_admin();
begin
  insert into public.perfiles_reservados (usuario_id, telefono, emergencia_nombre, emergencia_telefono)
  values (p_usuario, nullif(btrim(p_telefono), ''), nullif(btrim(p_emergencia_nombre), ''), nullif(btrim(p_emergencia_telefono), ''))
  on conflict (usuario_id) do update
    set telefono = excluded.telefono, emergencia_nombre = excluded.emergencia_nombre, emergencia_telefono = excluded.emergencia_telefono;
  -- En el registro, sin los números: solo que se cambiaron.
  perform private.anotar(v_yo, 'Teléfonos de una persona', jsonb_build_object('persona', (select p.nombre from public.perfiles p where p.id = p_usuario)));
end $$;

-- -------------------------------------------------------------------------------------------- Clubes
-- Meter a alguien en un club sin invitación (o devolverlo si estaba de baja) con el papel que digas.
create function public.admin_meter_en_club(p_club uuid, p_usuario uuid, p_rol public.rol_club)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := private.exigir_admin();
begin
  insert into public.miembros (club_id, usuario_id, rol, activo)
  values (p_club, p_usuario, p_rol, true)
  on conflict (club_id, usuario_id) do update set rol = excluded.rol, activo = true;
  perform private.anotar(v_yo, 'Meter en un club', jsonb_build_object(
    'club', (select c.nombre from public.clubes c where c.id = p_club),
    'persona', (select p.nombre from public.perfiles p where p.id = p_usuario), 'rol', p_rol));
end $$;

-- -------------------------------------------------------------------------------------------- Salidas
create function private.exigir_del_club_de(p_salida uuid, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.salidas s join public.miembros m on m.club_id = s.club_id
                 where s.id = p_salida and m.usuario_id = p_usuario and m.activo) then
    raise exception 'Esa persona no está en el club de esa salida.' using hint = 'JAU117';
  end if;
end $$;

-- Las reglas de apuntarse siguen valiendo (cancelada, ya pasada, sin plazas); solo se salta lo del tipo de moto.
create function public.admin_apuntar(p_salida uuid, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := private.exigir_admin();
begin
  perform private.exigir_del_club_de(p_salida, p_usuario);
  insert into public.asistencias (salida_id, usuario_id) values (p_salida, p_usuario) on conflict do nothing;
  perform private.anotar(v_yo, 'Apuntar a una salida', jsonb_build_object(
    'salida', (select s.titulo from public.salidas s where s.id = p_salida),
    'persona', (select p.nombre from public.perfiles p where p.id = p_usuario)));
end $$;

create function public.admin_quitar(p_salida uuid, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := private.exigir_admin();
begin
  delete from public.asistencias where salida_id = p_salida and usuario_id = p_usuario;
  perform private.anotar(v_yo, 'Quitar de una salida', jsonb_build_object(
    'salida', (select s.titulo from public.salidas s where s.id = p_salida),
    'persona', (select p.nombre from public.perfiles p where p.id = p_usuario)));
end $$;

-- De una salida a otra de una vez: si la nueva no la admite (llena, pasada…), se queda en la que estaba.
create function public.admin_cambiar_de_salida(p_de uuid, p_a uuid, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := private.exigir_admin();
begin
  perform private.exigir_del_club_de(p_a, p_usuario);
  delete from public.asistencias where salida_id = p_de and usuario_id = p_usuario;
  insert into public.asistencias (salida_id, usuario_id) values (p_a, p_usuario) on conflict do nothing;
  perform private.anotar(v_yo, 'Cambiar de salida', jsonb_build_object(
    'de', (select s.titulo from public.salidas s where s.id = p_de),
    'a', (select s.titulo from public.salidas s where s.id = p_a),
    'persona', (select p.nombre from public.perfiles p where p.id = p_usuario)));
end $$;

-- -------------------------------------------------------------------------------------------- Lo que escribe
create function public.admin_borrar_mensaje(p_mensaje uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_m public.chat_mensajes;
begin
  delete from public.chat_mensajes where id = p_mensaje returning * into v_m;
  if v_m.id is not null then
    perform private.anotar(v_yo, 'Borrar un mensaje', jsonb_build_object(
      'club', (select c.nombre from public.clubes c where c.id = v_m.club_id),
      'persona', (select p.nombre from public.perfiles p where p.id = v_m.autor_id),
      'texto', left(coalesce(v_m.texto, '(audio)'), 80)));
  end if;
end $$;

-- -------------------------------------------------------------------------------------------- Permisos
revoke all on function public.admin_ficha(uuid), public.admin_salidas_para(uuid),
  public.admin_editar_perfil(uuid, text, text, text), public.admin_editar_reservado(uuid, text, text, text),
  public.admin_meter_en_club(uuid, uuid, public.rol_club), public.admin_apuntar(uuid, uuid), public.admin_quitar(uuid, uuid),
  public.admin_cambiar_de_salida(uuid, uuid, uuid), public.admin_borrar_mensaje(uuid) from public, anon;
grant execute on function public.admin_ficha(uuid), public.admin_salidas_para(uuid),
  public.admin_editar_perfil(uuid, text, text, text), public.admin_editar_reservado(uuid, text, text, text),
  public.admin_meter_en_club(uuid, uuid, public.rol_club), public.admin_apuntar(uuid, uuid), public.admin_quitar(uuid, uuid),
  public.admin_cambiar_de_salida(uuid, uuid, uuid), public.admin_borrar_mensaje(uuid) to authenticated;
revoke all on function private.exigir_del_club_de(uuid, uuid) from public, anon, authenticated;
