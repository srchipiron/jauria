-- Migración 50: la web del club, a su gusto.
--
-- La página pública de cada club (`/c/<club>`) pasa a ser su web de verdad. Quien administra el club decide:
--   · qué apartados salen y en qué orden (`clubes.web_secciones`);
--   · el texto del botón grande de la portada (`clubes.web_boton`);
--   · una galería de hasta 12 fotos (`clubes.web_galeria`);
--   · dónde está la sede o el sitio donde quedan, con su punto en el mapa (`clubes.sede_*`);
--   · apartados propios con título, texto y foto (`web_bloques`, hasta 10 por club).
-- Todo es público (es la web del club): no guarda datos de personas.
--
-- Errores nuevos:
--   JAU058  Como mucho 10 apartados propios por club.
--   (JAU050 de siempre: las fotos tienen que ser imágenes de este club.)

-- ---------------------------------------------------------------------------------------------
-- 1. Club: orden de los apartados, botón, galería y sede
-- ---------------------------------------------------------------------------------------------

-- Los apartados que puede tener la web, sin repetir.
create function private.secciones_web_validas(p_secciones text[])
returns boolean language sql immutable set search_path = '' as $$
  select p_secciones is null or (
    cardinality(p_secciones) <= 9
    and not exists (
      select 1 from unnest(p_secciones) s
      where s is null or s not in ('salidas', 'noticias', 'quienes', 'bloques', 'galeria', 'sede', 'contacto', 'unirme', 'comercios')
    )
    and cardinality(p_secciones) = (select count(distinct s) from unnest(p_secciones) s)
  )
$$;

alter table public.clubes
  add column web_secciones text[] check (private.secciones_web_validas(web_secciones)),
  add column web_boton text check (web_boton is null or length(btrim(web_boton)) between 1 and 40),
  add column web_galeria text[] not null default '{}' check (cardinality(web_galeria) <= 12 and array_position(web_galeria, null) is null),
  add column sede_nombre text check (sede_nombre is null or length(sede_nombre) <= 120),
  add column sede_lat double precision check (sede_lat between -90 and 90),
  add column sede_lon double precision check (sede_lon between -180 and 180),
  add constraint clubes_sede_junta check ((sede_lat is null) = (sede_lon is null));

comment on column public.clubes.web_secciones is 'Apartados de la web pública que se enseñan, en su orden. Nulo: el orden de siempre.';
comment on column public.clubes.web_boton is 'Texto del botón grande de la portada. Nulo: «Quiero unirme».';
comment on column public.clubes.web_galeria is 'Rutas de las fotos de la galería de la web (imágenes del club, 12 como mucho).';
comment on column public.clubes.sede_nombre is 'Sede o sitio donde queda el club (nombre o dirección).';

-- Quien no ha entrado también ve la web entera (desde la migración 21, por columnas).
grant select (web_secciones, web_boton, web_galeria, sede_nombre, sede_lat, sede_lon) on public.clubes to anon;

-- La regla de siempre (migración 8), con la galería: también tienen que ser imágenes de este club.
create or replace function private.clubes_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Con sesión de usuario. Fuera de la app (alta de clubes, scripts) no hay esta limitación.
  if (select auth.uid()) is not null
     and (new.slug <> old.slug or new.activo <> old.activo or new.limite_imagenes <> old.limite_imagenes) then
    raise exception 'La dirección del club, su estado y sus límites no se cambian desde el club.' using hint = 'JAU051';
  end if;
  if (new.logo_ruta is not null and not private.ruta_es_del_club(new.logo_ruta, new.id))
     or (new.portada_ruta is not null and not private.ruta_es_del_club(new.portada_ruta, new.id))
     or exists (select 1 from unnest(new.web_galeria) f where not private.ruta_es_del_club(f, new.id)) then
    raise exception 'Las imágenes tienen que ser de este club.' using hint = 'JAU050';
  end if;
  return new;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Apartados propios de la web
-- ---------------------------------------------------------------------------------------------
create table public.web_bloques (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  titulo text not null check (length(btrim(titulo)) between 1 and 80),
  texto text check (texto is null or length(texto) <= 4000),
  foto_ruta text,
  orden int not null default 0,
  creado_en timestamptz not null default now()
);
comment on table public.web_bloques is 'Apartados propios de la web pública del club: título, texto y una foto. Los pone quien administra el club.';
create index web_bloques_club on public.web_bloques (club_id, orden);

create function private.web_bloques_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.club_id <> old.club_id then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  if new.foto_ruta is not null and not private.ruta_es_del_club(new.foto_ruta, new.club_id) then
    raise exception 'Las imágenes tienen que ser de este club.' using hint = 'JAU050';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.web_bloques b where b.club_id = new.club_id) >= 10 then
    raise exception 'Como mucho 10 apartados propios en la web.' using hint = 'JAU058';
  end if;
  if tg_op = 'UPDATE' then
    new.creado_en := old.creado_en;
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert or update on public.web_bloques
  for each row execute function private.web_bloques_reglas();

alter table public.web_bloques enable row level security;
-- Desde la migración 20 las tablas nuevas nacen cerradas: cada uno, lo justo.
grant select (id, club_id, titulo, texto, foto_ruta, orden, creado_en) on public.web_bloques to anon;
grant select, insert, update, delete on public.web_bloques to authenticated;

create policy "a la vista de todos, si el club está activo" on public.web_bloques for select to anon, authenticated
  using (exists (select 1 from public.clubes c where c.id = club_id and c.activo));
create policy "los de mis clubes" on public.web_bloques for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[])
         or club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "los lleva quien administra: alta" on public.web_bloques for insert to authenticated
  with check (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "los lleva quien administra: cambios" on public.web_bloques for update to authenticated
  using (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "los lleva quien administra: bajas" on public.web_bloques for delete to authenticated
  using (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
