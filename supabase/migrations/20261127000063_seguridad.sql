-- Jauría · arreglos de la auditoría de seguridad del 27/11/2026 (primera tanda: lo grave y las reglas de la junta).
--
-- 1. Rutas de ficheros sin trucos («../»): un documento solo puede ser <club>/d.<uuid>.<ext>, y ninguna imagen puede
--    tener un trozo de ruta que empiece por punto. Antes, alguien de la junta podía apuntar un documento a un fichero
--    de otro club y borrarlo o descargarlo.
-- 2. Un mensaje de voz no puede reutilizar el audio de otro (al borrar el suyo se borraba el del otro).
-- 3. El laboratorio solo marca como «de prueba» cuentas @lab.jauria.test, y solo da puntos a esas.
-- 4. La junta no puede volver a meter a quien se fue (hace falta invitación), ni borrar filas de miembros (la baja es
--    `activo = false`), ni tocar el alta, el carné o el rango: solo rol, cargo y activo.
-- 5. Fechas que pone la base de datos: `salidas.creado_en`, `invitaciones.caduca_en`; y una salida nueva no puede
--    nacer en el pasado (trampa de puntos). `asistencias.fue` solo lo pone pasar_lista().
-- Las reglas de fechas y de volver solo valen para la app (papel `authenticated`): las tareas del sistema y la
-- administración siguen como siempre.
-- Errores nuevos (HINT): JAU034 (volver al club sin invitación), JAU035 (salida nueva en el pasado).

-- 1. Rutas ----------------------------------------------------------------------------------------
alter table public.documentos add constraint documentos_ruta_limpia
  check (ruta ~ ('^' || club_id::text || '/d\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{2,5}$')) not valid;
alter table public.imagenes add constraint imagenes_ruta_sin_puntos check (ruta !~ '/\.') not valid;

-- 2. Audio único ----------------------------------------------------------------------------------
create unique index chat_mensajes_audio_unico on public.chat_mensajes (audio_ruta) where audio_ruta is not null;

-- 3. Laboratorio ----------------------------------------------------------------------------------
create or replace function public.admin_lab_marcar(p_usuario uuid, p_notas text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  if not exists (select 1 from auth.users u where u.id = p_usuario and u.email like '%@lab.jauria.test') then
    raise exception 'Solo se marcan como de prueba las cuentas del laboratorio (@lab.jauria.test).' using hint = 'JAU095';
  end if;
  insert into private.laboratorio (usuario_id, notas, creado_por) values (p_usuario, left(nullif(btrim(p_notas), ''), 500), v_yo)
  on conflict (usuario_id) do update set notas = excluded.notas;
  perform private.anotar(v_yo, 'Usuario de laboratorio', jsonb_build_object('usuario', p_usuario));
end
$$;
-- Quien ya estuviera marcado sin ser del laboratorio deja de estarlo.
delete from private.laboratorio l
 where not exists (select 1 from auth.users u where u.id = l.usuario_id and u.email like '%@lab.jauria.test');

-- 4. Miembros -------------------------------------------------------------------------------------
revoke update, delete on public.miembros from authenticated;
grant update (rol, cargo, activo) on public.miembros to authenticated;

create function private.miembros_sin_volver()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not old.activo and new.activo and current_setting('role', true) = 'authenticated'
     and coalesce(current_setting('jauria.canje', true), '') <> '1' and not private.es_admin() then
    raise exception 'Para volver al club hace falta una invitación nueva.' using hint = 'JAU034';
  end if;
  return new;
end
$$;
create trigger a1_sin_volver before update of activo on public.miembros
  for each row execute function private.miembros_sin_volver();

-- 5. Fechas y lista -------------------------------------------------------------------------------
create function private.salidas_sellos()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Sin sesión (tareas del sistema, datos de ejemplo) o la administración: como siempre.
  if coalesce(current_setting('role', true), '') <> 'authenticated' or private.es_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.creado_en := now();
    if new.fecha < now() - interval '5 minutes' then
      raise exception 'Una salida nueva no puede ser en el pasado.' using hint = 'JAU035';
    end if;
  else
    new.creado_en := old.creado_en;
  end if;
  return new;
end
$$;
create trigger a00_sellos before insert or update on public.salidas
  for each row execute function private.salidas_sellos();

create function private.invitaciones_caducidad()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('role', true) = 'authenticated' and not private.es_admin() then
    if tg_op = 'INSERT' then
      new.caduca_en := now() + interval '14 days';
    else
      new.caduca_en := old.caduca_en;
    end if;
  end if;
  return new;
end
$$;
create trigger a00_caducidad before insert or update on public.invitaciones
  for each row execute function private.invitaciones_caducidad();

revoke insert on public.asistencias from authenticated;
grant insert (salida_id, usuario_id, club_id) on public.asistencias to authenticated;
