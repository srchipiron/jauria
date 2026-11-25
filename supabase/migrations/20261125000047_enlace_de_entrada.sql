-- Jauría · entrada abierta con un enlace (pedido por el dueño el 25/11/2026).
--
-- Un club o grupo puede estar cerrado (solo se entra con una invitación personal, como hasta ahora) o abierto: quien
-- lleva a la gente saca un enlace único y lo pasa por WhatsApp o como QR. Quien lo abre se crea la cuenta y entra.
-- Un enlace por club; se puede cerrar (deja de valer) o cambiar por otro (el viejo deja de valer).
--   · En un grupo de amigos se entra como miembro (rol `socio`).
--   · En un club se entra como aspirante: la junta lo pasa a socio cuando quiera.
-- Quien ya estuvo y se fue (o le dieron de baja) no vuelve por el enlace: necesita una invitación personal.
--
-- Errores nuevos (HINT):
--   JAU039  Ya estuviste en este club o grupo: para volver hace falta una invitación personal.
--   JAU048  Demasiadas entradas seguidas por el enlace (30 en una hora).
--   JAU049  Solo quien lleva a la gente abre, cambia o cierra el enlace.

create table public.enlaces_entrada (
  club_id uuid primary key references public.clubes (id) on delete cascade,
  -- Secreto del enlace: 64 caracteres al azar. Lo pone siempre la base de datos.
  token text not null unique,
  activo boolean not null default true,
  rol public.rol_club not null check (rol in ('socio', 'aspirante')),
  usos integer not null default 0 check (usos >= 0),
  creado_por uuid references public.perfiles (id) on delete set null,
  cambiado_en timestamptz not null default now()
);
comment on table public.enlaces_entrada is 'Enlace único para entrar en un club o grupo abierto. Solo se cambia con las funciones enlace_entrada_*.';
create index enlaces_entrada_creado_por_idx on public.enlaces_entrada (creado_por);

alter table public.enlaces_entrada enable row level security;
revoke all on public.enlaces_entrada from anon, authenticated;
grant select on public.enlaces_entrada to authenticated;
create policy "ver el enlace de entrada" on public.enlaces_entrada for select to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));

-- ---------------------------------------------------------------------------------------------
-- Abrir (o cambiar) y cerrar: quien gestiona a la gente del club.
-- ---------------------------------------------------------------------------------------------
create function public.enlace_entrada_abrir(p_club uuid, p_nuevo boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_rol public.rol_club;
  v_token text;
begin
  if (select auth.uid()) is null or not private.puede('socios.gestionar', p_club) then
    raise exception 'Solo quien lleva a la gente abre, cambia o cierra el enlace de entrada.' using hint = 'JAU049';
  end if;
  select case when c.tipo = 'grupo' then 'socio' else 'aspirante' end::public.rol_club into v_rol
  from public.clubes c where c.id = p_club and c.activo;
  if v_rol is null then
    raise exception 'Este club no está activo.' using hint = 'JAU040';
  end if;

  insert into public.enlaces_entrada (club_id, token, rol, creado_por)
  values (p_club, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), v_rol, (select auth.uid()))
  on conflict (club_id) do update set
    activo = true,
    rol = excluded.rol,
    token = case when p_nuevo then excluded.token else public.enlaces_entrada.token end,
    usos = case when p_nuevo then 0 else public.enlaces_entrada.usos end,
    creado_por = case when p_nuevo then excluded.creado_por else public.enlaces_entrada.creado_por end,
    cambiado_en = now()
  returning token into v_token;
  return v_token;
end
$$;
revoke execute on function public.enlace_entrada_abrir(uuid, boolean) from public, anon;
grant execute on function public.enlace_entrada_abrir(uuid, boolean) to authenticated;

create function public.enlace_entrada_cerrar(p_club uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not private.puede('socios.gestionar', p_club) then
    raise exception 'Solo quien lleva a la gente abre, cambia o cierra el enlace de entrada.' using hint = 'JAU049';
  end if;
  update public.enlaces_entrada set activo = false, cambiado_en = now() where club_id = p_club;
end
$$;
revoke execute on function public.enlace_entrada_cerrar(uuid) from public, anon;
grant execute on function public.enlace_entrada_cerrar(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Para quien llega con el enlace: verlo (sin sesión: el secreto es el propio enlace) y entrar.
-- ---------------------------------------------------------------------------------------------
create function public.enlace_entrada_ver(p_token text)
returns table (club_slug text, club_nombre text, club_color text, club_tipo text, rol public.rol_club, valida boolean)
language sql stable security definer set search_path = '' as $$
  select c.slug, c.nombre, c.color, c.tipo, e.rol, e.activo and c.activo
  from public.enlaces_entrada e join public.clubes c on c.id = e.club_id
  where length(p_token) = 64 and e.token = p_token
$$;
revoke execute on function public.enlace_entrada_ver(text) from public;
grant execute on function public.enlace_entrada_ver(text) to anon, authenticated;

-- Mete en el club a quien tiene la sesión abierta. Devuelve el slug del club.
create function public.enlace_entrada_aceptar(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_e public.enlaces_entrada;
  v_slug text;
begin
  if v_yo is null then
    raise exception 'Entra con tu cuenta para unirte.' using errcode = '42501';
  end if;
  -- Bloquea el enlace mientras se entra: el freno de ritmo cuenta bien aunque entren dos a la vez.
  select * into v_e from public.enlaces_entrada e where length(p_token) = 64 and e.token = p_token for update;
  if v_e.club_id is null or not v_e.activo
     or not exists (select 1 from public.clubes c where c.id = v_e.club_id and c.activo) then
    raise exception 'Este enlace ya no sirve: lo han cerrado o cambiado por otro. Pide el nuevo a quien te lo pasó.' using hint = 'JAU040';
  end if;
  if exists (select 1 from public.miembros m where m.club_id = v_e.club_id and m.usuario_id = v_yo and m.activo) then
    raise exception 'Ya perteneces a este club.' using hint = 'JAU042';
  end if;
  -- Quien se fue o fue dado de baja no vuelve por la puerta abierta: tiene que invitarle alguien.
  if exists (select 1 from public.miembros m where m.club_id = v_e.club_id and m.usuario_id = v_yo) then
    raise exception 'Ya estuviste aquí. Para volver, pide que te manden una invitación personal.' using hint = 'JAU039';
  end if;
  if (select count(*) from public.miembros m where m.club_id = v_e.club_id and m.alta_en > now() - interval '1 hour') >= 30 then
    raise exception 'Han entrado muchas personas seguidas con este enlace. Prueba dentro de un rato.' using hint = 'JAU048';
  end if;

  perform set_config('jauria.canje', '1', true);
  insert into public.miembros (club_id, usuario_id, rol) values (v_e.club_id, v_yo, v_e.rol);
  perform set_config('jauria.canje', '', true);
  update public.enlaces_entrada set usos = usos + 1 where club_id = v_e.club_id;

  select c.slug into v_slug from public.clubes c where c.id = v_e.club_id;
  return v_slug;
end
$$;
revoke execute on function public.enlace_entrada_aceptar(text) from public, anon;
grant execute on function public.enlace_entrada_aceptar(text) to authenticated;
