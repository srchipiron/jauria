-- Jauría · alta de socios por invitación.
--
-- La junta crea una invitación (nombre, rol y, si quiere, email) y le pasa a la persona un enlace secreto
-- (o se lo enseña como QR). Esa persona abre el enlace, se crea su cuenta y queda dentro del club con el
-- rol que se le dio. No hace falta correo: quien tiene el enlace es el invitado.
--
-- Errores nuevos (HINT):
--   JAU040  La invitación ya no es válida: está usada, anulada o caducada.
--   JAU041  Una invitación cerrada no se cambia, y solo la acepta la persona invitada.
--   JAU042  Ya perteneces a este club.

create table public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  -- Secreto del enlace: 64 caracteres al azar. Lo pone siempre la base de datos.
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  nombre text not null check (btrim(nombre) <> '' and length(nombre) <= 120),
  email text check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200),
  rol public.rol_club not null default 'socio' check (rol <> 'presidente'),
  cargo text check (length(cargo) <= 60),
  solicitud_id uuid references public.solicitudes (id) on delete set null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'anulada')),
  creada_por uuid default auth.uid() references public.perfiles (id) on delete set null,
  creada_en timestamptz not null default now(),
  caduca_en timestamptz not null default now() + interval '14 days',
  aceptada_por uuid references public.perfiles (id) on delete set null,
  aceptada_en timestamptz
);
comment on table public.invitaciones is 'Invitaciones para entrar en un club. El presidente no se nombra por invitación.';
comment on column public.invitaciones.solicitud_id is 'Si la invitación responde a un «quiero unirme» de la web, cuál.';
create index invitaciones_club_idx on public.invitaciones (club_id, creada_en desc);

-- ---------------------------------------------------------------------------------------------
-- Reglas
-- ---------------------------------------------------------------------------------------------
create function private.invitaciones_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- Lo que no decide quien invita.
    new.token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    new.estado := 'pendiente';
    new.aceptada_por := null;
    new.aceptada_en := null;
    if new.solicitud_id is not null
       and not exists (select 1 from public.solicitudes s where s.id = new.solicitud_id and s.club_id = new.club_id) then
      raise exception 'Esa solicitud es de otro club.' using hint = 'JAU010';
    end if;
    return new;
  end if;

  if new.club_id <> old.club_id then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  if old.estado <> 'pendiente' then
    -- Lo único que se deja pasar: que se borre la cuenta de quien invitó o de quien aceptó
    -- (la base de datos deja entonces ese dato vacío).
    if (to_jsonb(new) - 'creada_por' - 'aceptada_por') = (to_jsonb(old) - 'creada_por' - 'aceptada_por')
       and (new.creada_por is null or new.creada_por = old.creada_por)
       and (new.aceptada_por is null or new.aceptada_por = old.aceptada_por) then
      return new;
    end if;
    raise exception 'Esa invitación ya está cerrada y no se puede cambiar.' using hint = 'JAU041';
  end if;
  -- Solo `invitacion_aceptar` (que deja esta marca) puede darla por aceptada.
  if new.estado = 'aceptada' and coalesce(current_setting('jauria.canje', true), '') <> '1' then
    raise exception 'Una invitación solo la acepta la persona invitada.' using hint = 'JAU041';
  end if;
  new.token := old.token;
  return new;
end
$$;
create trigger a0_reglas before insert or update on public.invitaciones
  for each row execute function private.invitaciones_reglas();

-- Invitar a quien lo pidió por la web da su solicitud por atendida.
create function private.invitaciones_atiende_solicitud()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.solicitudes set estado = 'aceptada' where id = new.solicitud_id and club_id = new.club_id;
  return null;
end
$$;
create trigger z_atiende_solicitud after insert on public.invitaciones
  for each row when (new.solicitud_id is not null) execute function private.invitaciones_atiende_solicitud();

-- ---------------------------------------------------------------------------------------------
-- Para la persona invitada: ver la invitación con su enlace y aceptarla.
-- ---------------------------------------------------------------------------------------------

-- Lo justo para enseñar la pantalla de bienvenida. Sin sesión: el secreto es el propio enlace.
create function public.invitacion_ver(p_token text)
returns table (club_slug text, club_nombre text, club_color text, nombre text, email text, rol public.rol_club, valida boolean)
language sql stable security definer set search_path = '' as $$
  select c.slug, c.nombre, c.color, i.nombre, i.email, i.rol,
         (i.estado = 'pendiente' and i.caduca_en > now() and c.activo)
  from public.invitaciones i join public.clubes c on c.id = i.club_id
  where i.token = p_token
$$;
revoke execute on function public.invitacion_ver(text) from public;
grant execute on function public.invitacion_ver(text) to anon, authenticated;

-- Mete en el club a quien tiene la sesión abierta. Devuelve el slug del club.
create function public.invitacion_aceptar(p_token text)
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
  if exists (select 1 from public.miembros m where m.club_id = v_inv.club_id and m.usuario_id = v_yo and m.activo) then
    raise exception 'Ya perteneces a este club.' using hint = 'JAU042';
  end if;

  -- Si fue socio y se dio de baja, vuelve con el rol de la invitación.
  insert into public.miembros (club_id, usuario_id, rol, cargo)
  values (v_inv.club_id, v_yo, v_inv.rol, v_inv.cargo)
  on conflict (club_id, usuario_id)
  do update set rol = excluded.rol, cargo = excluded.cargo, activo = true, alta_en = now();

  perform set_config('jauria.canje', '1', true);
  update public.invitaciones set estado = 'aceptada', aceptada_por = v_yo, aceptada_en = now() where id = v_inv.id;
  perform set_config('jauria.canje', '', true);

  select c.slug into v_slug from public.clubes c where c.id = v_inv.club_id;
  return v_slug;
end
$$;
revoke execute on function public.invitacion_aceptar(text) from public, anon;
grant execute on function public.invitacion_aceptar(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- RLS: las invitaciones las lleva quien gestiona socios en el club. Sin sesión no se lee la tabla.
-- ---------------------------------------------------------------------------------------------
alter table public.invitaciones enable row level security;
revoke all on public.invitaciones from anon, authenticated;
grant select, insert, update on public.invitaciones to authenticated;

create policy "ver invitaciones" on public.invitaciones for select to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create policy "invitar" on public.invitaciones for insert to authenticated
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
              and creada_por = (select auth.uid()));
create policy "anular" on public.invitaciones for update to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
