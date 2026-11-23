-- Jauría · administración de la app (solo para quien la lleva) y avisos de problemas.
--
-- Administración:
--   · Quién administra Jauría está en `private.administradores`. No se puede leer ni tocar desde la app:
--     se añade a mano en el editor SQL. Hoy, solo el dueño.
--   · Todo lo que hace la administración pasa por funciones `public.admin_*`, que primero comprueban que quien
--     llama administra Jauría (si no, JAU090). Después actúan «como sistema» (sin la sesión del usuario), igual
--     que el alta de datos o los scripts: así las reglas pensadas para los socios no le estorban.
--   · Una invitación puede nombrar presidente solo si la crea la administración (al crear un club).
--
-- Avisos de problemas (`incidencias`): cualquier usuario con sesión avisa de un fallo o pide ayuda;
--   ve los suyos y la respuesta. La administración los ve todos, responde y los cierra.
--
-- Errores nuevos:
--   JAU090  Solo la administración de Jauría puede hacer esto.
--   JAU091  Esa dirección ya la usa otro club.
--   JAU092  Demasiados avisos abiertos.
--   JAU093  Para borrar un club hay que escribir su dirección exacta.

-- ---------------------------------------------------------------------------------------------
-- Quién administra Jauría
-- ---------------------------------------------------------------------------------------------
create table private.administradores (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);
comment on table private.administradores is 'Quién administra Jauría entera. Se añade a mano en el editor SQL; la app no lo puede cambiar.';
revoke all on private.administradores from public, anon, authenticated;

create function private.es_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.administradores a where a.usuario_id = (select auth.uid()))
$$;
grant execute on function private.es_admin() to authenticated, service_role;

-- Para la interfaz: ¿enseño la administración?
create function public.soy_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.es_admin()
$$;
revoke execute on function public.soy_admin() from public, anon;
grant execute on function public.soy_admin() to authenticated;

-- Primera línea de toda función de administración: comprueba y pasa a actuar como sistema.
create function private.exigir_admin()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
begin
  if v_yo is null or not exists (select 1 from private.administradores a where a.usuario_id = v_yo) then
    raise exception 'Solo la administración de Jauría puede hacer esto.' using hint = 'JAU090';
  end if;
  -- El resto de la transacción, sin la sesión del usuario: las reglas de los socios no aplican al sistema.
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return v_yo;
end
$$;
grant execute on function private.exigir_admin() to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- Invitaciones de presidente (solo las crea la administración)
-- ---------------------------------------------------------------------------------------------
alter table public.invitaciones drop constraint if exists invitaciones_rol_check;

create or replace function private.invitaciones_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- Lo que no decide quien invita.
    new.token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    new.estado := 'pendiente';
    new.aceptada_por := null;
    new.aceptada_en := null;
    -- Desde la app, con sesión, nadie invita como presidente; la administración lo hace como sistema.
    if new.rol = 'presidente' and (select auth.uid()) is not null then
      raise exception 'Solo quien administra el club puede dar o quitar el cargo de presidente.' using hint = 'JAU030';
    end if;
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
  if new.rol = 'presidente' and old.rol <> 'presidente' and (select auth.uid()) is not null then
    raise exception 'Solo quien administra el club puede dar o quitar el cargo de presidente.' using hint = 'JAU030';
  end if;
  new.token := old.token;
  return new;
end
$$;

-- Al canjear una invitación (marca `jauria.canje`), entrar como presidente vale: esa invitación solo
-- la ha podido crear la administración.
create or replace function private.miembros_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_club uuid;
  v_toca_presidente boolean;
begin
  if tg_op = 'UPDATE' and (new.club_id <> old.club_id or new.usuario_id <> old.usuario_id) then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  if tg_op = 'INSERT' then
    v_club := new.club_id;
    v_toca_presidente := new.rol = 'presidente';
  elsif tg_op = 'DELETE' then
    v_club := old.club_id;
    v_toca_presidente := old.rol = 'presidente';
  else
    v_club := new.club_id;
    v_toca_presidente := (new.rol = 'presidente') <> (old.rol = 'presidente')
                         or (old.rol = 'presidente' and new.activo <> old.activo);
  end if;
  -- Con sesión de usuario; fuera de la app (seed, scripts, administración) no hay a quién preguntar.
  if v_toca_presidente and (select auth.uid()) is not null
     and coalesce(current_setting('jauria.canje', true), '') <> '1'
     and not private.puede('club.administrar', v_club) then
    raise exception 'Solo quien administra el club puede dar o quitar el cargo de presidente.' using hint = 'JAU030';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

-- La misma que antes, con la marca de canje puesta también al entrar en el club.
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
-- Avisos de problemas
-- ---------------------------------------------------------------------------------------------
create table public.incidencias (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  club_id uuid references public.clubes (id) on delete set null,
  texto text not null check (btrim(texto) <> '' and length(texto) <= 4000),
  pagina text check (length(pagina) <= 300),
  estado text not null default 'abierta' check (estado in ('abierta', 'resuelta')),
  respuesta text check (length(respuesta) <= 4000),
  creada_en timestamptz not null default now(),
  respondida_en timestamptz
);
comment on table public.incidencias is 'Avisos de problemas o dudas que mandan los usuarios a la administración de Jauría.';
create index incidencias_estado on public.incidencias (estado, creada_en desc);
create index incidencias_usuario on public.incidencias (usuario_id, creada_en desc);

create function private.incidencias_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Lo que no decide quien avisa.
  new.estado := 'abierta';
  new.respuesta := null;
  new.respondida_en := null;
  new.creada_en := now();
  if new.club_id is not null and not exists (
    select 1 from public.miembros m where m.club_id = new.club_id and m.usuario_id = new.usuario_id) then
    new.club_id := null;
  end if;
  if (select count(*) from public.incidencias i where i.usuario_id = new.usuario_id and i.estado = 'abierta') >= 10 then
    raise exception 'Tienes muchos avisos sin contestar. Espera a que respondamos los que ya mandaste.' using hint = 'JAU092';
  end if;
  return new;
end
$$;
create trigger a_reglas before insert on public.incidencias for each row execute function private.incidencias_reglas();

alter table public.incidencias enable row level security;
grant select, insert on public.incidencias to authenticated;
grant all on public.incidencias to service_role;
create policy "los míos" on public.incidencias for select to authenticated using (usuario_id = (select auth.uid()));
create policy "aviso" on public.incidencias for insert to authenticated with check (usuario_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Funciones de la administración
-- ---------------------------------------------------------------------------------------------

-- Todos los clubes, con lo justo para la lista.
create function public.admin_clubes()
returns table (id uuid, slug text, nombre text, localidad text, provincia text, color text, activo boolean, logo_ruta text,
               creado_en timestamptz, socios int, presidentes text, imagenes int, limite_imagenes int, avisos_abiertos int,
               ultima_salida timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select c.id, c.slug, c.nombre, c.localidad, c.provincia, c.color, c.activo, c.logo_ruta, c.creado_en,
         (select count(*)::int from public.miembros m where m.club_id = c.id and m.activo),
         (select string_agg(coalesce(nullif(btrim(p.mote), ''), p.nombre), ', ' order by p.nombre)
            from public.miembros m join public.perfiles p on p.id = m.usuario_id
           where m.club_id = c.id and m.activo and m.rol = 'presidente'),
         private.imagenes_de_club(c.id), c.limite_imagenes,
         (select count(*)::int from public.incidencias i where i.club_id = c.id and i.estado = 'abierta'),
         (select max(s.fecha) from public.salidas s where s.club_id = c.id)
  from public.clubes c
  order by c.nombre;
end
$$;

-- Crear un club y la invitación de su presidente. Devuelve el id del club y el secreto del enlace.
create function public.admin_crear_club(p_slug text, p_nombre text, p_localidad text, p_provincia text, p_color text, p_presidente text)
returns table (club_id uuid, token text)
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_club uuid;
  v_token text;
begin
  if exists (select 1 from public.clubes c where c.slug = lower(btrim(p_slug))) then
    raise exception 'Esa dirección ya la usa otro club. Elige otra.' using hint = 'JAU091';
  end if;
  insert into public.clubes (slug, nombre, localidad, provincia, color)
  values (lower(btrim(p_slug)), btrim(p_nombre), nullif(btrim(p_localidad), ''), nullif(btrim(p_provincia), ''),
          coalesce(nullif(btrim(p_color), ''), '#f97316'))
  returning id into v_club;
  insert into public.invitaciones (club_id, nombre, rol, cargo, creada_por)
  values (v_club, coalesce(nullif(btrim(p_presidente), ''), 'Presidente del club'), 'presidente', 'Presidente', v_yo)
  returning invitaciones.token into v_token;
  return query select v_club, v_token;
end
$$;

-- Otra invitación de presidente para un club que ya existe (por si se perdió el enlace o cambia la directiva).
create function public.admin_invitar_presidente(p_club uuid, p_nombre text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_token text;
begin
  insert into public.invitaciones (club_id, nombre, rol, cargo, creada_por)
  values (p_club, coalesce(nullif(btrim(p_nombre), ''), 'Presidente del club'), 'presidente', 'Presidente', v_yo)
  returning invitaciones.token into v_token;
  return v_token;
end
$$;

-- Cambiar lo que el club no puede cambiar por sí mismo: dirección, nombre, si está activo y su tope de imágenes.
create function public.admin_cambiar_club(p_club uuid, p_slug text, p_nombre text, p_activo boolean, p_limite int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  if exists (select 1 from public.clubes c where c.slug = lower(btrim(p_slug)) and c.id <> p_club) then
    raise exception 'Esa dirección ya la usa otro club. Elige otra.' using hint = 'JAU091';
  end if;
  update public.clubes
  set slug = lower(btrim(p_slug)), nombre = btrim(p_nombre), activo = p_activo, limite_imagenes = p_limite
  where id = p_club;
end
$$;

-- Borrar un club entero, con todo lo suyo. Hay que escribir su dirección para confirmarlo.
-- Las imágenes del almacén las quita la app después (desde aquí no se pueden borrar ficheros).
create function public.admin_borrar_club(p_club uuid, p_confirmacion text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_slug text;
begin
  perform private.exigir_admin();
  select c.slug into v_slug from public.clubes c where c.id = p_club;
  if v_slug is null then
    return;
  end if;
  if btrim(coalesce(p_confirmacion, '')) <> v_slug then
    raise exception 'Para borrar el club escribe exactamente su dirección: %.', v_slug using hint = 'JAU093';
  end if;
  delete from public.clubes where id = p_club;
end
$$;

-- Gente de un club, con su email y su último acceso.
create function public.admin_miembros(p_club uuid)
returns table (usuario_id uuid, nombre text, mote text, email text, rol public.rol_club, cargo text, activo boolean,
               alta_en timestamptz, ultimo_acceso timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select m.usuario_id, p.nombre, p.mote, u.email::text, m.rol, m.cargo, m.activo, m.alta_en, u.last_sign_in_at
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  join auth.users u on u.id = m.usuario_id
  where m.club_id = p_club
  order by m.activo desc, array_position(array['presidente','junta','jefe_ruta','socio','aspirante','simpatizante']::public.rol_club[], m.rol), p.nombre;
end
$$;

-- Cambiar el rol de alguien en un club (también presidente), o darle de baja / volver a darle de alta.
create function public.admin_cambiar_miembro(p_club uuid, p_usuario uuid, p_rol public.rol_club, p_activo boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  update public.miembros set rol = p_rol, activo = p_activo where club_id = p_club and usuario_id = p_usuario;
end
$$;

-- Buscar usuarios por email o nombre.
create function public.admin_usuarios(p_texto text)
returns table (id uuid, email text, nombre text, mote text, creado_en timestamptz, ultimo_acceso timestamptz, clubes text, es_admin boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_busca text := '%' || lower(btrim(coalesce(p_texto, ''))) || '%';
begin
  perform private.exigir_admin();
  return query
  select u.id, u.email::text, p.nombre, p.mote, u.created_at, u.last_sign_in_at,
         (select string_agg(c.nombre || ' (' || m.rol::text || case when m.activo then '' else ', de baja' end || ')', ' · ' order by c.nombre)
            from public.miembros m join public.clubes c on c.id = m.club_id where m.usuario_id = u.id),
         exists (select 1 from private.administradores a where a.usuario_id = u.id)
  from auth.users u
  left join public.perfiles p on p.id = u.id
  where lower(u.email) like v_busca or lower(coalesce(p.nombre, '')) like v_busca or lower(coalesce(p.mote, '')) like v_busca
  order by u.last_sign_in_at desc nulls last
  limit 50;
end
$$;

-- Todos los avisos, primero los abiertos.
create function public.admin_incidencias()
returns table (id uuid, texto text, pagina text, estado text, respuesta text, creada_en timestamptz, respondida_en timestamptz,
               usuario_id uuid, nombre text, email text, club text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select i.id, i.texto, i.pagina, i.estado, i.respuesta, i.creada_en, i.respondida_en,
         i.usuario_id, p.nombre, u.email::text, c.nombre
  from public.incidencias i
  join public.perfiles p on p.id = i.usuario_id
  join auth.users u on u.id = i.usuario_id
  left join public.clubes c on c.id = i.club_id
  order by (i.estado = 'abierta') desc, i.creada_en desc
  limit 200;
end
$$;

-- Contestar un aviso y, si se quiere, darlo por resuelto.
create function public.admin_responder_incidencia(p_id uuid, p_respuesta text, p_resuelta boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  update public.incidencias
  set respuesta = nullif(btrim(coalesce(p_respuesta, '')), ''),
      respondida_en = case when nullif(btrim(coalesce(p_respuesta, '')), '') is null then respondida_en else now() end,
      estado = case when p_resuelta then 'resuelta' else 'abierta' end
  where id = p_id;
end
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_clubes()', 'admin_crear_club(text, text, text, text, text, text)', 'admin_invitar_presidente(uuid, text)',
    'admin_cambiar_club(uuid, text, text, boolean, integer)', 'admin_borrar_club(uuid, text)', 'admin_miembros(uuid)',
    'admin_cambiar_miembro(uuid, uuid, public.rol_club, boolean)', 'admin_usuarios(text)', 'admin_incidencias()',
    'admin_responder_incidencia(uuid, text, boolean)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end
$$;
