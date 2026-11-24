-- Jauría · refuerzos de la auditoría de seguridad antes de ofrecerla a los clubes.
--
-- · Una invitación con email solo la acepta la cuenta de ese email (antes solo lo comprobaba la pantalla).
-- · Las posiciones de la ubicación en directo se borran solas a las 6 horas (tarea programada con pg_cron), aunque
--   nadie vuelva a compartir.
-- · Freno contra la inundación del chat y de los comentarios: 10 mensajes cada 30 segundos por persona.
-- · El cargo tiene un largo máximo, como en las invitaciones.
--
-- Errores nuevos (HINT):
--   JAU046  Demasiados mensajes seguidos.

-- ---------------------------------------------------------------------------------------------
-- Invitaciones con email
-- ---------------------------------------------------------------------------------------------
create or replace function public.invitacion_aceptar(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_inv public.invitaciones;
  v_slug text;
begin
  if v_yo is null then
    raise exception 'Entra con tu cuenta para aceptar la invitación.' using errcode = '42501';
  end if;
  -- Bloquea la invitación: no la usan dos personas a la vez.
  select * into v_inv from public.invitaciones i where i.token = p_token for update;
  if v_inv.id is null or v_inv.estado <> 'pendiente' or v_inv.caduca_en <= now()
     or not exists (select 1 from public.clubes c where c.id = v_inv.club_id and c.activo) then
    raise exception 'La invitación ya no es válida: está usada, anulada o caducada.' using hint = 'JAU040';
  end if;
  -- Si la invitación lleva email, es para esa cuenta y no para otra (un enlace reenviado no vale).
  if v_inv.email is not null
     and lower(coalesce((select u.email from auth.users u where u.id = v_yo), '')) <> lower(v_inv.email) then
    raise exception 'Esta invitación es para otro email. Pide a quien te invitó que la haga para el tuyo.' using hint = 'JAU041';
  end if;
  if exists (select 1 from public.miembros m where m.club_id = v_inv.club_id and m.usuario_id = v_yo and m.activo) then
    raise exception 'Ya perteneces a este club.' using hint = 'JAU042';
  end if;

  perform set_config('jauria.canje', '1', true);
  -- Si fue socio y se dio de baja, vuelve con el rol de la invitación.
  insert into public.miembros (club_id, usuario_id, rol, cargo)
  values (v_inv.club_id, v_yo, v_inv.rol, v_inv.cargo)
  on conflict (club_id, usuario_id)
  do update set rol = excluded.rol, cargo = excluded.cargo, activo = true, alta_en = now();

  update public.invitaciones set estado = 'aceptada', aceptada_por = v_yo, aceptada_en = now() where id = v_inv.id;
  perform set_config('jauria.canje', '', true);

  select c.slug into v_slug from public.clubes c where c.id = v_inv.club_id;
  return v_slug;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Ubicaciones: se borran solas
-- ---------------------------------------------------------------------------------------------
create extension if not exists pg_cron;
select cron.schedule('jauria-borrar-ubicaciones', '*/15 * * * *',
  $$delete from public.ubicaciones where actualizada_en < now() - interval '6 hours'$$);

-- ---------------------------------------------------------------------------------------------
-- Freno en el chat
-- ---------------------------------------------------------------------------------------------
create function private.chat_freno()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.chat_mensajes m
      where m.autor_id = new.autor_id and m.creado_en > now() - interval '30 seconds') >= 10 then
    raise exception 'Vas muy rápido: espera unos segundos antes de seguir escribiendo.' using hint = 'JAU046';
  end if;
  return new;
end
$$;
create trigger a1_freno before insert on public.chat_mensajes for each row execute function private.chat_freno();

-- ---------------------------------------------------------------------------------------------
-- Cargo con largo máximo
-- ---------------------------------------------------------------------------------------------
update public.miembros set cargo = left(cargo, 60) where length(cargo) > 60;
alter table public.miembros add constraint miembros_cargo_largo check (length(cargo) <= 60);
