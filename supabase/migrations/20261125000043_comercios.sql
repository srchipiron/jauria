-- Migración 43: comercios amigos del club (patrocinadores y descuentos para socios).
--
-- Talleres, tiendas, bares o gasolineras de la zona que colaboran con el club. Cada uno con su descuento para socios,
-- que se consigue enseñando el carné digital (el comercio puede escanear su QR para ver que está al día).
--
-- `comercios`: los ven los miembros del club que ven lo privado y, si están marcados como `publico`, cualquiera en la
-- web del club (así el descuento también anima a hacerse socio). Los llevan quien publica noticias y quien administra
-- el club (son los mismos que ya pueden subir imágenes al club, para el logo). No guarda datos de personas.
--
-- Errores nuevos:
--   JAU054  Como mucho 40 comercios por club.
--   (JAU050 de siempre: el logo tiene que ser una imagen de este club.)

create table public.comercios (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  categoria text not null default 'otro'
    check (categoria in ('taller', 'tienda', 'comer', 'gasolinera', 'seguro', 'alojamiento', 'otro')),
  descuento text check (descuento is null or length(descuento) <= 120),
  descripcion text check (descripcion is null or length(descripcion) <= 600),
  direccion text check (direccion is null or length(direccion) <= 160),
  telefono text check (telefono is null or length(telefono) <= 30),
  enlace text check (enlace is null or (enlace ~ '^https://' and length(enlace) <= 300)),
  logo_ruta text,
  publico boolean not null default true,
  creado_por uuid references public.perfiles (id) on delete set null default auth.uid(),
  creado_en timestamptz not null default now()
);
comment on table public.comercios is 'Comercios amigos del club: patrocinadores y descuentos para socios. Los públicos salen también en la web del club.';
create index comercios_club on public.comercios (club_id, nombre);
create index comercios_creado_por on public.comercios (creado_por);

create function private.comercios_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.club_id <> old.club_id then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  if new.logo_ruta is not null and split_part(new.logo_ruta, '/', 1) <> new.club_id::text then
    raise exception 'Las imágenes tienen que ser de este club.' using hint = 'JAU050';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.comercios c where c.club_id = new.club_id) >= 40 then
    raise exception 'Como mucho 40 comercios por club.' using hint = 'JAU054';
  end if;
  if tg_op = 'UPDATE' then
    new.creado_por := old.creado_por;
    new.creado_en := old.creado_en;
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert or update on public.comercios
  for each row execute function private.comercios_reglas();

alter table public.comercios enable row level security;
-- Desde la migración 20 las tablas nuevas nacen cerradas: cada uno, lo justo.
grant select (id, club_id, nombre, categoria, descuento, descripcion, direccion, telefono, enlace, logo_ruta, publico, creado_en)
  on public.comercios to anon;
grant select, insert, update, delete on public.comercios to authenticated;

create policy "públicos, sin sesión" on public.comercios for select to anon
  using (publico and exists (select 1 from public.clubes c where c.id = club_id and c.activo));
create policy "públicos y los de mis clubes" on public.comercios for select to authenticated
  using (
    (publico and exists (select 1 from public.clubes c where c.id = club_id and c.activo))
    or club_id = any ((select private.clubes_con('privado.ver'))::uuid[])
    or club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[])
  );
create policy "los lleva la junta: alta" on public.comercios for insert to authenticated
  with check (club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[])
              or club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "los lleva la junta: cambios" on public.comercios for update to authenticated
  using (club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[])
         or club_id = any ((select private.clubes_con('club.administrar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[])
              or club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "los lleva la junta: bajas" on public.comercios for delete to authenticated
  using (club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[])
         or club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
