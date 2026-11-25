-- Migración 44: documentos del club (estatutos, actas, seguro, normas de ruta…).
--
-- Los ficheros van al mismo almacén que las fotos (R2), con un nombre al azar que nunca sale del servidor: no hay
-- enlace público. Se descargan a través de la app (`/c/<club>/documentos/<id>`), que primero pregunta aquí si quien lo
-- pide puede verlo; si deja el club, deja de poder.
--
-- `documentos`: `visibilidad` 'socios' (quien ve lo privado del club) o 'junta' (quien gestiona socios). Los suben y
-- quitan quien gestiona socios y quien administra el club. La columna `ruta` (dónde está el fichero) no la lee nadie
-- desde fuera: el servidor la pide con `documento_ruta(id)`, que aplica las mismas reglas.
--
-- Errores nuevos:
--   JAU055  Como mucho 60 documentos por club.
--   JAU056  El fichero tiene que estar en la carpeta de este club.

create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  titulo text not null check (length(btrim(titulo)) between 1 and 120),
  categoria text not null default 'otro' check (categoria in ('estatutos', 'actas', 'seguro', 'normas', 'cuentas', 'otro')),
  visibilidad text not null default 'socios' check (visibilidad in ('socios', 'junta')),
  ruta text not null unique,
  nombre_fichero text not null check (length(nombre_fichero) between 1 and 160),
  tipo text not null check (tipo in (
    'application/pdf', 'image/jpeg', 'image/png',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.oasis.opendocument.text', 'application/vnd.oasis.opendocument.spreadsheet')),
  bytes integer not null check (bytes between 1 and 4194304),
  subido_por uuid references public.perfiles (id) on delete set null default auth.uid(),
  subido_en timestamptz not null default now()
);
comment on table public.documentos is 'Documentos del club. El fichero solo se descarga a través de la app, con permiso; su ruta no se lee desde fuera.';
create index documentos_club on public.documentos (club_id, subido_en desc);
create index documentos_subido_por on public.documentos (subido_por);

create function private.documentos_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    -- Del fichero no se cambia nada: se quita el documento y se sube otro.
    new.ruta := old.ruta;
    new.nombre_fichero := old.nombre_fichero;
    new.tipo := old.tipo;
    new.bytes := old.bytes;
    new.subido_por := old.subido_por;
    new.subido_en := old.subido_en;
    return new;
  end if;
  if new.ruta not like new.club_id::text || '/d.%' then
    raise exception 'El fichero tiene que estar en la carpeta de este club.' using hint = 'JAU056';
  end if;
  if (select count(*) from public.documentos d where d.club_id = new.club_id) >= 60 then
    raise exception 'Como mucho 60 documentos por club. Quita alguno antiguo.' using hint = 'JAU055';
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert or update on public.documentos
  for each row execute function private.documentos_reglas();

alter table public.documentos enable row level security;
-- Sin la ruta: dónde está el fichero solo lo sabe el servidor.
grant select (id, club_id, titulo, categoria, visibilidad, nombre_fichero, tipo, bytes, subido_por, subido_en) on public.documentos to authenticated;
grant insert, delete on public.documentos to authenticated;
grant update (titulo, categoria, visibilidad) on public.documentos to authenticated;

create policy "los ve el club, los de junta la junta" on public.documentos for select to authenticated
  using (
    club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
    or club_id = any ((select private.clubes_con('club.administrar'))::uuid[])
    or (visibilidad = 'socios' and club_id = any ((select private.clubes_con('privado.ver'))::uuid[]))
  );
create policy "los sube la junta" on public.documentos for insert to authenticated
  with check ((club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
               or club_id = any ((select private.clubes_con('club.administrar'))::uuid[]))
              and subido_por = (select auth.uid()));
create policy "los cambia la junta" on public.documentos for update to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
         or club_id = any ((select private.clubes_con('club.administrar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
              or club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "los quita la junta" on public.documentos for delete to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
         or club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));

-- Dónde está el fichero, solo si quien pregunta puede ver el documento (con sus mismas reglas: se lee con su sesión).
create function public.documento_ruta(p_documento uuid)
returns table (ruta text, nombre_fichero text, tipo text)
language sql stable security definer set search_path = '' as $$
  select d.ruta, d.nombre_fichero, d.tipo
  from public.documentos d
  where d.id = p_documento
    and (private.puede('socios.gestionar', d.club_id)
         or private.puede('club.administrar', d.club_id)
         or (d.visibilidad = 'socios' and private.puede('privado.ver', d.club_id)))
$$;
revoke execute on function public.documento_ruta(uuid) from public, anon;
grant execute on function public.documento_ruta(uuid) to authenticated;

-- Para quitar un documento: devuelve la ruta del que se ha borrado (el servidor borra después el fichero).
create function public.quitar_documento(p_documento uuid)
returns text
language plpgsql security invoker set search_path = '' as $$
declare
  v_club uuid;
  v_ruta text;
begin
  select d.club_id into v_club from public.documentos d where d.id = p_documento;
  if v_club is null or not (private.puede('socios.gestionar', v_club) or private.puede('club.administrar', v_club)) then
    return null;
  end if;
  -- La ruta se lee como sistema (el socio no tiene permiso sobre esa columna); el borrado, con sus reglas.
  select r.ruta into v_ruta from public.documento_ruta(p_documento) r;
  delete from public.documentos d where d.id = p_documento;
  return case when found then v_ruta end;
end
$$;
revoke execute on function public.quitar_documento(uuid) from public, anon;
grant execute on function public.quitar_documento(uuid) to authenticated;

-- En el ordenador y en las comprobaciones automáticas, el almacén es el cubo «club» del Supabase local, que solo
-- admitía fotos WebP de 1 MB. Ahora admite también los documentos (hasta 4 MB). En la nube los ficheros van a R2, y
-- en el almacén de Supabase ya no sube nadie desde la app (migración 38).
update storage.buckets
set file_size_limit = 4194304,
    allowed_mime_types = array[
      'image/webp', 'application/pdf', 'image/jpeg', 'image/png',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.oasis.opendocument.text', 'application/vnd.oasis.opendocument.spreadsheet']
where id = 'club';
