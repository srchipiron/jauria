-- Jauría · lo que la administración cambia dentro de un club también queda anotado.
--
-- La administración tiene en todos los clubes activos todos los permisos menos apuntarse (migración 19) y entra
-- con las pantallas normales («Entrar en el club para arreglar»). Hasta ahora eso no dejaba rastro: solo se
-- anotaba lo que pasa por las funciones `admin_*`. Desde aquí, un disparador en las tablas de los clubes anota
-- en `private.registro_admin` cada alta, cambio o borrado que hace una cuenta de administración (con el segundo
-- paso) cuando **no** tendría ese poder como miembro de ese club. Lo que hace como socio normal (sus mensajes,
-- apuntarse, sus propias rutas) no se anota.
--
-- Las funciones `admin_*` vacían la sesión con `exigir_admin()`, así que lo suyo no se anota dos veces.

-- Los permisos de alguien por ser miembro del club (lo de `private.puede` sin la parte de la administración).
create function private.puede_como_miembro(p_permiso text, p_club uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  with yo as (
    select m.rol
    from public.miembros m join public.clubes c on c.id = m.club_id
    where m.usuario_id = (select auth.uid()) and m.club_id = p_club and m.activo and c.activo
  )
  select coalesce(
    (select pm.concedido from public.permisos_miembro pm, yo
     where pm.club_id = p_club and pm.usuario_id = (select auth.uid()) and pm.permiso = p_permiso),
    exists (
      select 1 from yo join public.permisos_rol pr
        on pr.club_id = p_club and pr.rol = yo.rol and pr.permiso = p_permiso
    ),
    false
  )
$$;
revoke execute on function private.puede_como_miembro(text, uuid) from public, anon, authenticated;

-- Disparador común. Argumentos: nombre de la tabla en llano y los permisos que darían ese poder a un miembro
-- (con tener uno basta para no anotarlo).
create function private.anotar_admin_en_club()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_fila jsonb;
  v_club uuid;
  v_permiso text;
  v_que text;
  v_detalle jsonb;
begin
  if v_yo is null or not private.es_admin() then
    return null;
  end if;

  v_fila := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_club := case when tg_table_name = 'clubes' then (v_fila ->> 'id')::uuid else (v_fila ->> 'club_id')::uuid end;
  if v_club is null then
    return null;
  end if;

  -- En un club donde además es miembro, lo suyo (su mensaje, su foto, su ruta, su inscripción…) no es «arreglar»
  -- el club. Donde no es miembro, todo lo que escribe es de administración y se anota.
  if exists (select 1 from public.miembros m where m.usuario_id = v_yo and m.club_id = v_club and m.activo)
     and (v_yo::text in (v_fila ->> 'autor_id', v_fila ->> 'creado_por', v_fila ->> 'creada_por', v_fila ->> 'denunciante')
          or (v_yo::text = v_fila ->> 'usuario_id' and tg_table_name not in ('miembros', 'permisos_miembro'))) then
    return null;
  end if;

  for i in 1 .. tg_nargs - 1 loop
    v_permiso := tg_argv[i];
    if private.puede_como_miembro(v_permiso, v_club) then
      return null;
    end if;
  end loop;

  v_que := case tg_op when 'INSERT' then 'Añadir' when 'UPDATE' then 'Cambiar' else 'Borrar' end;
  v_detalle := jsonb_strip_nulls(jsonb_build_object(
    'club', (select c.nombre from public.clubes c where c.id = v_club),
    'que', tg_argv[0],
    'titulo', left(coalesce(v_fila ->> 'titulo', v_fila ->> 'pregunta', v_fila ->> 'nombre', v_fila ->> 'concepto'), 80),
    'persona', (select p.nombre from public.perfiles p where p.id = (v_fila ->> 'usuario_id')::uuid),
    'id', coalesce(v_fila ->> 'id', v_fila ->> 'salida_id')
  ));
  perform private.anotar(v_yo, 'Dentro del club: ' || v_que || ' ' || tg_argv[0], v_detalle);
  return null;
end
$$;
revoke execute on function private.anotar_admin_en_club() from public, anon, authenticated;

-- Tabla · en llano · permisos que lo permiten a un miembro.
create trigger zz_registro_admin after update on public.clubes
  for each row execute function private.anotar_admin_en_club('datos del club', 'club.administrar');
create trigger zz_registro_admin after insert or update or delete on public.miembros
  for each row execute function private.anotar_admin_en_club('miembro', 'socios.gestionar');
create trigger zz_registro_admin after insert or update or delete on public.permisos_rol
  for each row execute function private.anotar_admin_en_club('permisos de un rol', 'club.administrar');
create trigger zz_registro_admin after insert or update or delete on public.permisos_miembro
  for each row execute function private.anotar_admin_en_club('permisos de una persona', 'club.administrar');
create trigger zz_registro_admin after insert or update or delete on public.noticias
  for each row execute function private.anotar_admin_en_club('noticia', 'noticias.publicar');
create trigger zz_registro_admin after insert or update or delete on public.salidas
  for each row execute function private.anotar_admin_en_club('salida', 'salidas.organizar');
create trigger zz_registro_admin after update or delete on public.asistencias
  for each row execute function private.anotar_admin_en_club('asistencia (lista)', 'salidas.organizar');
create trigger zz_registro_admin after insert or update or delete on public.invitaciones
  for each row execute function private.anotar_admin_en_club('invitación', 'socios.gestionar');
create trigger zz_registro_admin after update or delete on public.solicitudes
  for each row execute function private.anotar_admin_en_club('solicitud de entrada', 'socios.gestionar');
create trigger zz_registro_admin after update or delete on public.chat_mensajes
  for each row execute function private.anotar_admin_en_club('mensaje del chat', 'socios.gestionar');
create trigger zz_registro_admin after delete on public.salida_fotos
  for each row execute function private.anotar_admin_en_club('foto de galería', 'salidas.organizar');
create trigger zz_registro_admin after insert or update or delete on public.encuestas
  for each row execute function private.anotar_admin_en_club('encuesta', 'noticias.publicar', 'salidas.organizar');
create trigger zz_registro_admin after insert or update or delete on public.cuotas
  for each row execute function private.anotar_admin_en_club('cuota', 'socios.gestionar');
create trigger zz_registro_admin after insert or update or delete on public.cuota_pagos
  for each row execute function private.anotar_admin_en_club('pago de cuota', 'socios.gestionar');
create trigger zz_registro_admin after insert or update or delete on public.documentos
  for each row execute function private.anotar_admin_en_club('documento', 'socios.gestionar', 'club.administrar');
create trigger zz_registro_admin after insert or update or delete on public.comercios
  for each row execute function private.anotar_admin_en_club('comercio amigo', 'noticias.publicar', 'club.administrar');
create trigger zz_registro_admin after insert or update or delete on public.web_bloques
  for each row execute function private.anotar_admin_en_club('apartado de la web', 'club.administrar');
create trigger zz_registro_admin after insert or update or delete on public.enlaces_entrada
  for each row execute function private.anotar_admin_en_club('enlace de entrada', 'socios.gestionar');
create trigger zz_registro_admin after insert or update or delete on public.radio_del_club
  for each row execute function private.anotar_admin_en_club('radio del club', 'socios.gestionar', 'salidas.organizar');
create trigger zz_registro_admin after update or delete on public.denuncias
  for each row execute function private.anotar_admin_en_club('denuncia', 'socios.gestionar');
create trigger zz_registro_admin after insert or update or delete on public.inscripciones
  for each row execute function private.anotar_admin_en_club('inscripción', 'salidas.organizar', 'socios.gestionar');

-- La portada de la administración enseña más líneas: ahora entran también los arreglos dentro de los clubes.
create or replace function public.admin_registro()
returns table (creado_en timestamptz, quien text, accion text, detalle jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select r.creado_en, coalesce(p.nombre, 'Cuenta borrada'), r.accion, r.detalle
  from private.registro_admin r left join public.perfiles p on p.id = r.usuario_id
  order by r.creado_en desc
  limit 100;
end
$$;
