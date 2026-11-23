-- Jauría · portada del club a su gusto y noticias con fotos.
--
-- Las imágenes van al almacén de Supabase, en un cubo público llamado «club». Cada fichero se guarda como
-- `<id del club>/<nombre al azar>.jpg`: el primer tramo dice de qué club es, y con eso se decide quién sube y borra.
-- Ojo: el cubo es público. Una foto se ve con su dirección aunque la noticia sea solo para socios; la dirección
-- es imposible de adivinar, pero quien la tenga la puede abrir. No subir ahí documentos reservados.
--
-- Errores nuevos (HINT):
--   JAU050  Las imágenes tienen que ser de este club.
--   JAU051  La dirección del club y su estado no se cambian desde el club.

-- ---------------------------------------------------------------------------------------------
-- Club: lo que personaliza su portada
-- ---------------------------------------------------------------------------------------------
alter table public.clubes
  add column logo_ruta text,
  add column portada_ruta text,
  add column enlace_instagram text check (enlace_instagram ~ '^https://[^\s]+$' and length(enlace_instagram) <= 300),
  add column enlace_facebook text check (enlace_facebook ~ '^https://[^\s]+$' and length(enlace_facebook) <= 300),
  add column enlace_web text check (enlace_web ~ '^https://[^\s]+$' and length(enlace_web) <= 300),
  add column email_contacto text check (email_contacto ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email_contacto) <= 200),
  add column telefono_contacto text check (length(telefono_contacto) <= 30),
  add constraint clubes_nombre_largo check (length(nombre) <= 80),
  add constraint clubes_lema_largo check (length(lema) <= 120),
  add constraint clubes_descripcion_larga check (length(descripcion) <= 3000),
  add constraint clubes_localidad_larga check (length(localidad) <= 80 and length(provincia) <= 80);

comment on column public.clubes.logo_ruta is 'Ruta del logo dentro del cubo «club» del almacén.';
comment on column public.clubes.portada_ruta is 'Ruta de la foto grande de la portada dentro del cubo «club».';

-- ¿Esa ruta del almacén es de ese club? («<id del club>/<fichero>», sin subcarpetas ni cosas raras)
create function private.ruta_es_del_club(p_ruta text, p_club uuid)
returns boolean language sql immutable set search_path = '' as $$
  select p_ruta ~ ('^' || p_club::text || '/[A-Za-z0-9._-]{1,80}$')
$$;

create function private.clubes_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Con sesión de usuario. Fuera de la app (alta de clubes, scripts) no hay esta limitación.
  if (select auth.uid()) is not null and (new.slug <> old.slug or new.activo <> old.activo) then
    raise exception 'La dirección del club y su estado no se cambian desde el club.' using hint = 'JAU051';
  end if;
  if (new.logo_ruta is not null and not private.ruta_es_del_club(new.logo_ruta, new.id))
     or (new.portada_ruta is not null and not private.ruta_es_del_club(new.portada_ruta, new.id)) then
    raise exception 'Las imágenes tienen que ser de este club.' using hint = 'JAU050';
  end if;
  return new;
end
$$;
create trigger a0_reglas before update on public.clubes for each row execute function private.clubes_reglas();

-- ---------------------------------------------------------------------------------------------
-- Noticias: fotos y «fijada arriba»
-- ---------------------------------------------------------------------------------------------
alter table public.noticias
  add column fotos text[] not null default '{}' check (cardinality(fotos) <= 6),
  add column fijada boolean not null default false;

comment on column public.noticias.fotos is 'Rutas de las fotos en el cubo «club», en el orden en que se enseñan. La primera hace de portada. Máximo 6.';
comment on column public.noticias.fijada is 'Sale la primera, por delante de las más recientes.';

create function private.noticias_fotos()
returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from unnest(new.fotos) f where f is null or not private.ruta_es_del_club(f, new.club_id)) then
    raise exception 'Las imágenes tienen que ser de este club.' using hint = 'JAU050';
  end if;
  return new;
end
$$;
create trigger b_fotos before insert or update on public.noticias for each row execute function private.noticias_fotos();

create index noticias_orden_idx on public.noticias (club_id, fijada desc, publicada_en desc);

-- ---------------------------------------------------------------------------------------------
-- Almacén: cubo «club» y quién sube y borra
-- ---------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club', 'club', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
                               allowed_mime_types = excluded.allowed_mime_types;

-- Club al que pertenece un fichero, por el primer tramo de su ruta. Nulo si no tiene esa forma.
create function private.club_de_fichero(p_nombre text)
returns uuid language sql immutable set search_path = '' as $$
  select case when p_nombre ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]{1,80}$'
              then split_part(p_nombre, '/', 1)::uuid end
$$;

-- Suben y borran imágenes quienes publican noticias o administran el club.
create function private.puede_con_imagenes(p_nombre text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.puede('noticias.publicar', private.club_de_fichero(p_nombre)), false)
      or coalesce(private.puede('club.administrar', private.club_de_fichero(p_nombre)), false)
$$;
grant execute on function private.club_de_fichero(text) to authenticated, service_role;
grant execute on function private.puede_con_imagenes(text) to authenticated, service_role;

create policy "club: subir imágenes" on storage.objects for insert to authenticated
  with check (bucket_id = 'club' and private.puede_con_imagenes(name));
create policy "club: ver sus imágenes" on storage.objects for select to authenticated
  using (bucket_id = 'club' and private.puede_con_imagenes(name));
create policy "club: borrar imágenes" on storage.objects for delete to authenticated
  using (bucket_id = 'club' and private.puede_con_imagenes(name));
