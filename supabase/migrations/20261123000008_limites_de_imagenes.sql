-- Jauría · que las imágenes no se coman el almacén.
--
-- Tres frenos, de fuera adentro:
--   1. La app reduce cada imagen en el servidor antes de guardarla (lib/fotos-servidor.ts): lado máximo y WebP.
--   2. El cubo «club» no admite ficheros de más de 1 MB ni nada que no sea WebP, aunque alguien se salte la app.
--   3. Cada club tiene un tope de imágenes (`clubes.limite_imagenes`), que solo cambia Jauría, no el club.

update storage.buckets
set file_size_limit = 1048576, allowed_mime_types = array['image/webp']
where id = 'club';

alter table public.clubes
  add column limite_imagenes int not null default 300 check (limite_imagenes between 0 and 5000);
comment on column public.clubes.limite_imagenes is 'Cuántas imágenes puede tener guardadas el club (logo, portada y fotos de noticias). Lo cambia Jauría, no el club.';

-- El tope no lo sube el propio club (se suma a lo que ya protegía JAU051).
create or replace function private.clubes_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Con sesión de usuario. Fuera de la app (alta de clubes, scripts) no hay esta limitación.
  if (select auth.uid()) is not null
     and (new.slug <> old.slug or new.activo <> old.activo or new.limite_imagenes <> old.limite_imagenes) then
    raise exception 'La dirección del club, su estado y sus límites no se cambian desde el club.' using hint = 'JAU051';
  end if;
  if (new.logo_ruta is not null and not private.ruta_es_del_club(new.logo_ruta, new.id))
     or (new.portada_ruta is not null and not private.ruta_es_del_club(new.portada_ruta, new.id)) then
    raise exception 'Las imágenes tienen que ser de este club.' using hint = 'JAU050';
  end if;
  return new;
end
$$;

-- Cuántas imágenes tiene guardadas un club.
create function private.imagenes_de_club(p_club uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from storage.objects o
  where o.bucket_id = 'club' and o.name like p_club::text || '/%'
$$;

-- ¿Le cabe una imagen más al club de ese fichero?
create function private.club_tiene_hueco(p_nombre text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select private.imagenes_de_club(c.id) < c.limite_imagenes
     from public.clubes c where c.id = private.club_de_fichero(p_nombre)),
    false)
$$;
grant execute on function private.imagenes_de_club(uuid) to authenticated, service_role;
grant execute on function private.club_tiene_hueco(text) to authenticated, service_role;

drop policy "club: subir imágenes" on storage.objects;
create policy "club: subir imágenes" on storage.objects for insert to authenticated
  with check (bucket_id = 'club' and private.puede_con_imagenes(name) and private.club_tiene_hueco(name));

-- Para la interfaz: cuántas imágenes lleva el club y cuál es su tope. Solo para quien puede subirlas.
create function public.uso_de_imagenes(p_club uuid)
returns table (usadas int, limite int)
language sql stable security definer set search_path = '' as $$
  select private.imagenes_de_club(c.id), c.limite_imagenes
  from public.clubes c
  where c.id = p_club
    and (private.puede('noticias.publicar', c.id) or private.puede('club.administrar', c.id))
$$;
revoke execute on function public.uso_de_imagenes(uuid) from public, anon;
grant execute on function public.uso_de_imagenes(uuid) to authenticated;
