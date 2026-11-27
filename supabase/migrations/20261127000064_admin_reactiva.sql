-- Jauría · ajuste de la migración 63: la administración (que tras `exigir_admin()` actúa como sistema, sin sesión) puede
-- volver a dar de alta a alguien desde /admin, crear salidas con fecha pasada y poner la caducidad de una invitación.
-- Las tres reglas de la 63 valen para quien usa la app con su sesión: papel `authenticated` Y con usuario.
-- Errores nuevos (HINT): ninguno.

create or replace function private.miembros_sin_volver()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not old.activo and new.activo
     and current_setting('role', true) = 'authenticated' and (select auth.uid()) is not null
     and coalesce(current_setting('jauria.canje', true), '') <> '1' and not private.es_admin() then
    raise exception 'Para volver al club hace falta una invitación nueva.' using hint = 'JAU034';
  end if;
  return new;
end
$$;

create or replace function private.salidas_sellos()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Sin sesión (tareas del sistema, la administración tras exigir_admin, datos de ejemplo): como siempre.
  if coalesce(current_setting('role', true), '') <> 'authenticated' or (select auth.uid()) is null or private.es_admin() then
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

create or replace function private.invitaciones_caducidad()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('role', true) = 'authenticated' and (select auth.uid()) is not null and not private.es_admin() then
    if tg_op = 'INSERT' then
      new.caduca_en := now() + interval '14 days';
    else
      new.caduca_en := old.caduca_en;
    end if;
  end if;
  return new;
end
$$;
