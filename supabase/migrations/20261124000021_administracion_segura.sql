-- Jauría · administración más segura, lectura pública justa e imágenes de quien organiza salidas.
--
--   1. Verificación en dos pasos: la administración solo funciona con la sesión verificada con un código del
--      móvil (nivel `aal2` de Supabase Auth). Con solo la contraseña, esa cuenta es una más.
--   2. Registro: cada cambio que hace la administración queda anotado (quién, qué y cuándo).
--   3. Sin sesión solo se leen las columnas públicas de clubes, noticias y salidas (no quién escribió o creó qué).
--   4. Quien organiza salidas sube y borra sus carteles (`cartel.…`) y retira fotos de la galería (`g.…`),
--      pero ya no borra el logo, la portada ni las fotos de las noticias.

-- ---------------------------------------------------------------------------------------------
-- 1. Verificación en dos pasos
-- ---------------------------------------------------------------------------------------------
create or replace function private.es_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.administradores a where a.usuario_id = (select auth.uid()))
     and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
$$;

-- Para la interfaz: null si no administra; 'falta_verificar' si administra pero la sesión no tiene el segundo paso; 'ok'.
create function public.estado_admin()
returns text language sql stable security definer set search_path = '' as $$
  select case
    when not exists (select 1 from private.administradores a where a.usuario_id = (select auth.uid())) then null
    when coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' then 'ok'
    else 'falta_verificar'
  end
$$;
revoke execute on function public.estado_admin() from public, anon;
grant execute on function public.estado_admin() to authenticated;

create or replace function private.exigir_admin()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
begin
  if v_yo is null or not private.es_admin() then
    raise exception 'Solo la administración de Jauría puede hacer esto.' using hint = 'JAU090';
  end if;
  -- El resto de la transacción, sin la sesión del usuario: las reglas de los socios no aplican al sistema.
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return v_yo;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Registro de lo que hace la administración
-- ---------------------------------------------------------------------------------------------
create table private.registro_admin (
  id bigint generated always as identity primary key,
  usuario_id uuid references auth.users (id) on delete set null,
  accion text not null,
  detalle jsonb not null default '{}',
  creado_en timestamptz not null default now()
);
comment on table private.registro_admin is 'Lo que ha hecho la administración de Jauría: quién, qué y cuándo. Solo se añade, no se cambia.';
revoke all on private.registro_admin from public, anon, authenticated;

create function private.anotar(p_usuario uuid, p_accion text, p_detalle jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into private.registro_admin (usuario_id, accion, detalle) values (p_usuario, p_accion, coalesce(p_detalle, '{}'))
$$;

-- Para lo que hace la app fuera de la base de datos (poner una contraseña temporal).
create function public.admin_anotar(p_accion text, p_detalle jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  perform private.anotar(v_yo, left(p_accion, 100), p_detalle);
end
$$;

-- Lo último que se ha hecho, para la portada de la administración.
create function public.admin_registro()
returns table (creado_en timestamptz, quien text, accion text, detalle jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select r.creado_en, coalesce(p.nombre, 'Cuenta borrada'), r.accion, r.detalle
  from private.registro_admin r left join public.perfiles p on p.id = r.usuario_id
  order by r.creado_en desc
  limit 50;
end
$$;

-- Las funciones que cambian algo, ahora con su anotación.
create or replace function public.admin_crear_club(p_slug text, p_nombre text, p_localidad text, p_provincia text, p_color text, p_presidente text)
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
  perform private.anotar(v_yo, 'Crear club', jsonb_build_object('club', btrim(p_nombre), 'direccion', lower(btrim(p_slug))));
  return query select v_club, v_token;
end
$$;

create or replace function public.admin_invitar_presidente(p_club uuid, p_nombre text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_token text;
begin
  insert into public.invitaciones (club_id, nombre, rol, cargo, creada_por)
  values (p_club, coalesce(nullif(btrim(p_nombre), ''), 'Presidente del club'), 'presidente', 'Presidente', v_yo)
  returning invitaciones.token into v_token;
  perform private.anotar(v_yo, 'Invitación de presidente',
    jsonb_build_object('club', (select c.nombre from public.clubes c where c.id = p_club), 'para', p_nombre));
  return v_token;
end
$$;

create or replace function public.admin_cambiar_club(p_club uuid, p_slug text, p_nombre text, p_activo boolean, p_limite int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  if exists (select 1 from public.clubes c where c.slug = lower(btrim(p_slug)) and c.id <> p_club) then
    raise exception 'Esa dirección ya la usa otro club. Elige otra.' using hint = 'JAU091';
  end if;
  update public.clubes
  set slug = lower(btrim(p_slug)), nombre = btrim(p_nombre), activo = p_activo, limite_imagenes = p_limite
  where id = p_club;
  perform private.anotar(v_yo, 'Cambiar datos del club',
    jsonb_build_object('club', btrim(p_nombre), 'direccion', lower(btrim(p_slug)), 'activo', p_activo, 'tope_de_imagenes', p_limite));
end
$$;

create or replace function public.admin_borrar_club(p_club uuid, p_confirmacion text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_club public.clubes;
begin
  select * into v_club from public.clubes c where c.id = p_club;
  if v_club.id is null then
    return;
  end if;
  if btrim(coalesce(p_confirmacion, '')) <> v_club.slug then
    raise exception 'Para borrar el club escribe exactamente su dirección: %.', v_club.slug using hint = 'JAU093';
  end if;
  delete from public.clubes where id = p_club;
  perform private.anotar(v_yo, 'Borrar club', jsonb_build_object('club', v_club.nombre, 'direccion', v_club.slug));
end
$$;

create or replace function public.admin_cambiar_miembro(p_club uuid, p_usuario uuid, p_rol public.rol_club, p_activo boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  update public.miembros set rol = p_rol, activo = p_activo where club_id = p_club and usuario_id = p_usuario;
  perform private.anotar(v_yo, 'Cambiar rol',
    jsonb_build_object('club', (select c.nombre from public.clubes c where c.id = p_club),
                       'persona', (select p.nombre from public.perfiles p where p.id = p_usuario),
                       'rol', p_rol, 'en_el_club', p_activo));
end
$$;

create or replace function public.admin_responder_incidencia(p_id uuid, p_respuesta text, p_resuelta boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  update public.incidencias
  set respuesta = nullif(btrim(coalesce(p_respuesta, '')), ''),
      respondida_en = case when nullif(btrim(coalesce(p_respuesta, '')), '') is null then respondida_en else now() end,
      estado = case when p_resuelta then 'resuelta' else 'abierta' end
  where id = p_id;
  perform private.anotar(v_yo, 'Contestar aviso', jsonb_build_object('resuelto', p_resuelta));
end
$$;

do $$
declare
  f text;
begin
  foreach f in array array['admin_anotar(text, jsonb)', 'admin_registro()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. Sin sesión, solo las columnas públicas
-- ---------------------------------------------------------------------------------------------
revoke select on public.clubes, public.noticias, public.salidas from anon;
do $$
declare
  v_tabla text;
  v_columnas text;
begin
  for v_tabla, v_columnas in
    select c.table_name, string_agg(quote_ident(c.column_name), ', ')
    from information_schema.columns c
    where c.table_schema = 'public' and c.table_name in ('clubes', 'noticias', 'salidas')
      and (c.table_name, c.column_name) not in (('clubes', 'limite_imagenes'), ('noticias', 'autor_id'),
                                                ('noticias', 'editada_por'), ('salidas', 'creado_por'))
    group by c.table_name
  loop
    execute format('grant select (%s) on public.%I to anon', v_columnas, v_tabla);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Imágenes de quien organiza salidas
-- ---------------------------------------------------------------------------------------------
-- Suben y borran imágenes del club quienes publican noticias o administran el club; quien organiza salidas,
-- solo carteles (ficheros que empiezan por «cartel.»).
create or replace function private.puede_con_imagenes(p_nombre text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.puede('noticias.publicar', private.club_de_fichero(p_nombre)), false)
      or coalesce(private.puede('club.administrar', private.club_de_fichero(p_nombre)), false)
      or (split_part(p_nombre, '/', 2) like 'cartel.%'
          and coalesce(private.puede('salidas.organizar', private.club_de_fichero(p_nombre)), false))
$$;

-- Y retira fotos de la galería (las que quita de una salida).
create policy "galería: quien organiza ve las fotos" on storage.objects for select to authenticated
  using (bucket_id = 'club' and split_part(name, '/', 2) like 'g.%'
         and coalesce(private.puede('salidas.organizar', private.club_de_fichero(name)), false));
create policy "galería: quien organiza retira fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'club' and split_part(name, '/', 2) like 'g.%'
         and coalesce(private.puede('salidas.organizar', private.club_de_fichero(name)), false));
