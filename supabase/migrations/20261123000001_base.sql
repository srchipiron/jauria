-- Jauría · base: clubes, perfiles, pertenencia, roles y permisos por club, noticias, salidas y asistencias.
--
-- Una sola base de datos para todos los clubes: cada tabla lleva `club_id` y la RLS (migración 2) separa
-- un club de otro. Las reglas de negocio viven aquí (disparadores); la interfaz solo las replica.
-- Errores de negocio: `raise exception '<mensaje en español>' using hint = 'JAUxxx'`.
--
-- Catálogo de errores (HINT):
--   JAU010  Un registro no puede pasar a otro club.
--   JAU020  No quedan plazas en la salida.
--   JAU021  La salida está cancelada.
--   JAU022  La salida ya ha pasado.
--   JAU023  Las plazas no pueden quedar por debajo de los apuntados.
--   JAU030  Solo quien administra el club puede dar o quitar el cargo de presidente.
--   JAU031  El club no puede quedarse sin presidente.

create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

create type public.rol_club as enum ('presidente', 'junta', 'jefe_ruta', 'socio', 'aspirante', 'simpatizante');

-- ---------------------------------------------------------------------------------------------
-- Clubes
-- ---------------------------------------------------------------------------------------------
create table public.clubes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 2 and 40),
  nombre text not null check (btrim(nombre) <> ''),
  lema text,
  descripcion text,
  localidad text,
  provincia text,
  fundado_en int check (fundado_en between 1900 and 2100),
  color text not null default '#f97316' check (color ~ '^#[0-9a-fA-F]{6}$'),
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
comment on table public.clubes is 'Motoclubs. `slug` es el nombre en la dirección (/c/<slug>; más adelante <slug>.jauria.club).';

-- ---------------------------------------------------------------------------------------------
-- Perfiles: una fila por usuario de auth, creada sola al darlo de alta.
-- ---------------------------------------------------------------------------------------------
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null check (btrim(nombre) <> ''),
  moto text,
  creado_en timestamptz not null default now()
);
comment on table public.perfiles is 'Datos de la persona, comunes a todos sus clubes. Sin email: ese vive en auth.users.';

create function private.perfil_al_alta()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (id, nombre, moto)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nombre'), ''), split_part(new.email, '@', 1)),
    nullif(btrim(new.raw_user_meta_data ->> 'moto'), '')
  );
  return new;
end
$$;
create trigger perfil_al_alta after insert on auth.users for each row execute function private.perfil_al_alta();

-- ---------------------------------------------------------------------------------------------
-- Pertenencia: un rol por persona y club.
-- ---------------------------------------------------------------------------------------------
create table public.miembros (
  club_id uuid not null references public.clubes (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  rol public.rol_club not null default 'aspirante',
  cargo text,
  activo boolean not null default true,
  alta_en timestamptz not null default now(),
  primary key (club_id, usuario_id)
);
comment on table public.miembros is 'Quién pertenece a qué club y con qué rol. `cargo` es un texto libre (Secretaria, Tesorero…).';
create index miembros_usuario_idx on public.miembros (usuario_id);

-- ---------------------------------------------------------------------------------------------
-- Permisos: catálogo común, reparto por rol en cada club y ajustes por persona.
-- ---------------------------------------------------------------------------------------------
create table public.permisos (
  codigo text primary key check (codigo ~ '^[a-z]+\.[a-z_]+$'),
  descripcion text not null,
  orden int not null default 0
);

insert into public.permisos (codigo, descripcion, orden) values
  ('club.administrar', 'Ajustes del club, roles y permisos', 10),
  ('socios.gestionar', 'Altas, bajas y solicitudes de la web', 20),
  ('noticias.publicar', 'Redactar y publicar noticias', 30),
  ('salidas.organizar', 'Crear y editar salidas', 40),
  ('privado.ver', 'Ver lo que es solo para socios', 50),
  ('salidas.apuntarse', 'Apuntarse a las salidas', 60);

create table public.permisos_rol (
  club_id uuid not null references public.clubes (id) on delete cascade,
  rol public.rol_club not null,
  permiso text not null references public.permisos (codigo) on delete cascade,
  primary key (club_id, rol, permiso)
);
comment on table public.permisos_rol is 'Qué puede hacer cada rol en cada club. Se rellena con el reparto por defecto al crear el club.';

create table public.permisos_miembro (
  club_id uuid not null,
  usuario_id uuid not null,
  permiso text not null references public.permisos (codigo) on delete cascade,
  concedido boolean not null,
  primary key (club_id, usuario_id, permiso),
  foreign key (club_id, usuario_id) references public.miembros (club_id, usuario_id) on delete cascade
);
comment on table public.permisos_miembro is 'Ajuste por persona: concede o retira un permiso por encima de lo que diga su rol.';

-- Reparto por defecto (docs/PLAN.md, «Roles»). El simpatizante no tiene permisos: ve lo mismo que la web pública.
create function private.permisos_por_defecto()
returns table (rol public.rol_club, permiso text) language sql immutable set search_path = '' as $$
  values
    ('presidente'::public.rol_club, 'club.administrar'),
    ('presidente', 'socios.gestionar'), ('presidente', 'noticias.publicar'), ('presidente', 'salidas.organizar'),
    ('presidente', 'privado.ver'), ('presidente', 'salidas.apuntarse'),
    ('junta', 'socios.gestionar'), ('junta', 'noticias.publicar'), ('junta', 'salidas.organizar'),
    ('junta', 'privado.ver'), ('junta', 'salidas.apuntarse'),
    ('jefe_ruta', 'salidas.organizar'), ('jefe_ruta', 'privado.ver'), ('jefe_ruta', 'salidas.apuntarse'),
    ('socio', 'privado.ver'), ('socio', 'salidas.apuntarse'),
    ('aspirante', 'privado.ver'), ('aspirante', 'salidas.apuntarse')
$$;

create function private.club_permisos_iniciales()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.permisos_rol (club_id, rol, permiso)
  select new.id, d.rol, d.permiso from private.permisos_por_defecto() d;
  return new;
end
$$;
create trigger permisos_iniciales after insert on public.clubes for each row execute function private.club_permisos_iniciales();

-- ---------------------------------------------------------------------------------------------
-- Funciones de pertenencia y permisos (las usa la RLS). `security definer` para no depender de la
-- RLS de las tablas que consultan; siempre miran al usuario de la sesión (auth.uid()).
-- ---------------------------------------------------------------------------------------------
create function private.puede(p_permiso text, p_club uuid)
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
    )
  )
$$;

-- Clubes en los que el usuario tiene un permiso. En la RLS: `club_id = any ((select private.clubes_con('x'))::uuid[])`
-- (el `select` hace que se calcule una vez por consulta, no por fila).
create function private.clubes_con(p_permiso text)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.club_id), '{}')
  from public.miembros m
  where m.usuario_id = (select auth.uid()) and private.puede(p_permiso, m.club_id)
$$;

create function private.mis_clubes()
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.club_id), '{}')
  from public.miembros m join public.clubes c on c.id = m.club_id
  where m.usuario_id = (select auth.uid()) and m.activo and c.activo
$$;

-- ¿Esa persona está en algún club donde yo veo lo privado? (para enseñar su perfil)
create function private.comparte_club(p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.miembros m
    where m.usuario_id = p_usuario and m.club_id = any (private.clubes_con('privado.ver'))
  )
$$;

grant execute on function private.puede(text, uuid) to authenticated, service_role;
grant execute on function private.clubes_con(text) to authenticated, service_role;
grant execute on function private.mis_clubes() to authenticated, service_role;
grant execute on function private.comparte_club(uuid) to authenticated, service_role;

-- Para la interfaz: mis clubes, con mi rol y lo que puedo hacer en cada uno.
create function public.mis_clubes()
returns table (club_id uuid, slug text, nombre text, color text, rol public.rol_club, cargo text, permisos text[])
language sql stable security definer set search_path = '' as $$
  select c.id, c.slug, c.nombre, c.color, m.rol, m.cargo,
         coalesce((select array_agg(p.codigo order by p.orden) from public.permisos p where private.puede(p.codigo, c.id)), '{}')
  from public.miembros m join public.clubes c on c.id = m.club_id
  where m.usuario_id = (select auth.uid()) and m.activo and c.activo
  order by c.nombre
$$;
revoke execute on function public.mis_clubes() from public, anon;
grant execute on function public.mis_clubes() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Reglas de la pertenencia
-- ---------------------------------------------------------------------------------------------
create function private.miembros_reglas()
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
  -- Con sesión de usuario; fuera de la app (seed, scripts) no hay a quién preguntar.
  if v_toca_presidente and (select auth.uid()) is not null and not private.puede('club.administrar', v_club) then
    raise exception 'Solo quien administra el club puede dar o quitar el cargo de presidente.' using hint = 'JAU030';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert or update or delete on public.miembros
  for each row execute function private.miembros_reglas();

create function private.miembros_queda_presidente()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Si el club ya no existe (borrado en cascada) no hay nada que proteger.
  if exists (select 1 from public.clubes c where c.id = old.club_id)
     and not exists (select 1 from public.miembros m
                     where m.club_id = old.club_id and m.rol = 'presidente' and m.activo) then
    raise exception 'El club no puede quedarse sin presidente.' using hint = 'JAU031';
  end if;
  return null;
end
$$;
create trigger z_queda_presidente after update or delete on public.miembros
  for each row when (old.rol = 'presidente') execute function private.miembros_queda_presidente();

-- ---------------------------------------------------------------------------------------------
-- Noticias
-- ---------------------------------------------------------------------------------------------
create table public.noticias (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  titulo text not null check (btrim(titulo) <> '' and length(titulo) <= 140),
  cuerpo text not null check (btrim(cuerpo) <> '' and length(cuerpo) <= 10000),
  visibilidad text not null default 'socios' check (visibilidad in ('publica', 'socios')),
  autor_id uuid default auth.uid() references public.perfiles (id) on delete set null,
  publicada_en timestamptz not null default now()
);
comment on column public.noticias.visibilidad is '`publica`: sale en la web del club, sin sesión. `socios`: solo quien ve lo privado del club.';
create index noticias_club_idx on public.noticias (club_id, publicada_en desc);

-- ---------------------------------------------------------------------------------------------
-- Salidas
-- ---------------------------------------------------------------------------------------------
create table public.salidas (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  titulo text not null check (btrim(titulo) <> '' and length(titulo) <= 140),
  descripcion text check (length(descripcion) <= 10000),
  fecha timestamptz not null,
  punto_encuentro text not null check (btrim(punto_encuentro) <> '' and length(punto_encuentro) <= 200),
  plazas int check (plazas > 0),
  apuntados int not null default 0 check (apuntados >= 0),
  abierta boolean not null default false,
  estado text not null default 'programada' check (estado in ('programada', 'cancelada')),
  creado_por uuid default auth.uid() references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now()
);
comment on column public.salidas.plazas is 'Tope de apuntados. Vacío: sin límite.';
comment on column public.salidas.apuntados is 'Cuántos van. Lo mantiene la base de datos (disparador de asistencias); no se escribe a mano.';
comment on column public.salidas.abierta is 'Abierta: sale en la web pública del club. Si no, solo la ven los socios.';
create index salidas_club_idx on public.salidas (club_id, fecha);

-- El club de un registro no cambia.
create function private.club_fijo()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.club_id <> old.club_id then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  return new;
end
$$;
create trigger a0_club before update on public.noticias for each row execute function private.club_fijo();
create trigger a0_club before update on public.salidas for each row execute function private.club_fijo();

create function private.salidas_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.apuntados := 0;
    return new;
  end if;
  -- `apuntados` solo lo mueve el disparador de asistencias (que llega aquí anidado).
  if pg_trigger_depth() < 2 then
    new.apuntados := old.apuntados;
  end if;
  if new.plazas is not null and new.plazas < new.apuntados then
    raise exception 'Ya hay % apuntados: las plazas no pueden quedar por debajo.', new.apuntados using hint = 'JAU023';
  end if;
  return new;
end
$$;
create trigger b_reglas before insert or update on public.salidas for each row execute function private.salidas_reglas();

-- ---------------------------------------------------------------------------------------------
-- Asistencias («me apunto»)
-- ---------------------------------------------------------------------------------------------
create table public.asistencias (
  salida_id uuid not null references public.salidas (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  apuntado_en timestamptz not null default now(),
  primary key (salida_id, usuario_id)
);
comment on column public.asistencias.club_id is 'El club de la salida. Lo pone la base de datos.';
create index asistencias_usuario_idx on public.asistencias (usuario_id);
create index asistencias_club_idx on public.asistencias (club_id);

create function private.asistencias_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  if tg_op = 'UPDATE' then
    if new.salida_id <> old.salida_id or new.usuario_id <> old.usuario_id or new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    select * into v_salida from public.salidas s where s.id = old.salida_id for update;
    -- Sin salida: se está borrando la salida entera (cascada).
    if v_salida.id is not null and v_salida.fecha < now() and (select auth.uid()) is not null then
      raise exception 'La salida ya ha pasado: la lista no se toca.' using hint = 'JAU022';
    end if;
    return old;
  end if;

  -- Bloquea la salida: dos personas no se llevan a la vez la última plaza.
  select * into v_salida from public.salidas s where s.id = new.salida_id for update;
  if v_salida.id is null then
    return new;  -- ya protestará la clave ajena
  end if;
  new.club_id := v_salida.club_id;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha < now() then
    raise exception 'La salida ya ha pasado.' using hint = 'JAU022';
  end if;
  if v_salida.plazas is not null and v_salida.apuntados >= v_salida.plazas then
    raise exception 'No quedan plazas en esta salida.' using hint = 'JAU020';
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert or update or delete on public.asistencias
  for each row execute function private.asistencias_reglas();

create function private.asistencias_contar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.salidas set apuntados = apuntados + 1 where id = new.salida_id;
  else
    update public.salidas set apuntados = apuntados - 1 where id = old.salida_id;
  end if;
  return null;
end
$$;
create trigger z_contar after insert or delete on public.asistencias
  for each row execute function private.asistencias_contar();

-- ---------------------------------------------------------------------------------------------
-- Solicitudes de la web («quiero unirme»)
-- ---------------------------------------------------------------------------------------------
create table public.solicitudes (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  nombre text not null check (btrim(nombre) <> '' and length(nombre) <= 120),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200),
  telefono text check (length(telefono) <= 30),
  moto text check (length(moto) <= 120),
  mensaje text check (length(mensaje) <= 2000),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada')),
  creado_en timestamptz not null default now()
);
create index solicitudes_club_idx on public.solicitudes (club_id, creado_en desc);
