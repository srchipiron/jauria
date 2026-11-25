-- Jauría · las fotos, en un almacén aparte (25/11/2026).
--
-- Los ficheros pasan a Cloudflare R2 (en el ordenador, al almacén S3 del Supabase local): guardar 10 GB es gratis y
-- servirlas no cuesta nada, sin límite de tráfico. La base de datos sigue decidiendo quién sube y borra qué, con las
-- mismas reglas de antes, pero sobre la tabla `imagenes` (una fila por foto: su ruta) en vez de sobre el almacén de
-- Supabase. La app registra la foto como la persona que la sube (si no puede, la base de datos se niega) y solo
-- entonces guarda el fichero (en dos tamaños: el grande y uno pequeño para las listas, `….p.webp`).
--
-- En el almacén de Supabase ya no sube nadie: se quitan sus reglas (el cubo se queda para el ordenador de pruebas).
--
-- Error nuevo (HINT): JAU053  Una imagen guardada no se cambia: se borra y se sube otra.

create table public.imagenes (
  ruta text primary key
    check (ruta ~ '^(u/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/[A-Za-z0-9._-]{1,120}$'),
  creada_por uuid default auth.uid() references auth.users (id) on delete set null,
  creada_en timestamptz not null default now()
);
comment on table public.imagenes is 'Una fila por foto guardada en el almacén (R2). Las reglas de quién sube y borra van aquí.';
create index imagenes_creada_por_idx on public.imagenes (creada_por);

-- Las que ya había en el almacén de Supabase, para no perder la cuenta (los ficheros los copia un guion aparte).
insert into public.imagenes (ruta, creada_por, creada_en)
select o.name, o.owner, o.created_at
from storage.objects o
where o.bucket_id = 'club'
  and o.name ~ '^(u/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/[A-Za-z0-9._-]{1,120}$'
  and o.name not like '%.p.webp'
  and (o.owner is null or exists (select 1 from auth.users u where u.id = o.owner))
on conflict do nothing;

-- Quién la sube no se cambia ni se finge.
create function private.imagenes_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'Una imagen guardada no se cambia: se borra y se sube otra.' using hint = 'JAU053';
  end if;
  if (select auth.uid()) is not null then
    new.creada_por := (select auth.uid());
  end if;
  new.creada_en := now();
  return new;
end
$$;
create trigger a_reglas before insert or update on public.imagenes
  for each row execute function private.imagenes_reglas();

-- Al borrar un club se van también sus filas (los ficheros los borra la app con la lista que sacó antes).
create function private.clubes_borrar_imagenes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.imagenes where ruta like old.id::text || '/%';
  return old;
end
$$;
create trigger z_borrar_imagenes after delete on public.clubes
  for each row execute function private.clubes_borrar_imagenes();

-- ---------------------------------------------------------------------------------------------- Cuentas y topes
create or replace function private.imagenes_de_club(p_club uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.imagenes i where i.ruta like p_club::text || '/%'
$$;

create or replace function private.me_cabe_otra_foto()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.imagenes i where i.ruta like 'u/' || (select auth.uid())::text || '/%') < 6
$$;

create or replace function private.me_caben_fotos_de_galeria(p_nombre text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.imagenes i
          where i.ruta like split_part(p_nombre, '/', 1) || '/g.' || (select auth.uid())::text || '.%') < 40
$$;

-- ---------------------------------------------------------------------------------------------- Reglas (las de antes)
alter table public.imagenes enable row level security;
grant select, insert, delete on public.imagenes to authenticated;

create policy "ver las que puedo tocar" on public.imagenes for select to authenticated
  using (private.puede_con_imagenes(ruta) or private.es_mi_fichero(ruta) or private.es_mi_foto_de_galeria(ruta)
         or (split_part(ruta, '/', 2) like 'g.%' and coalesce(private.puede('salidas.organizar', private.club_de_fichero(ruta)), false)));

create policy "subir" on public.imagenes for insert to authenticated
  with check (
    (private.puede_con_imagenes(ruta) and private.club_tiene_hueco(ruta))
    or (private.es_mi_fichero(ruta) and private.me_cabe_otra_foto())
    or (private.es_mi_foto_de_galeria(ruta) and private.club_tiene_hueco(ruta) and private.me_caben_fotos_de_galeria(ruta))
  );

create policy "borrar" on public.imagenes for delete to authenticated
  using (private.puede_con_imagenes(ruta) or private.es_mi_fichero(ruta) or private.es_mi_foto_de_galeria(ruta)
         or (split_part(ruta, '/', 2) like 'g.%' and coalesce(private.puede('salidas.organizar', private.club_de_fichero(ruta)), false)));

-- ---------------------------------------------------------------------------------------------- Fuera del almacén de Supabase
drop policy if exists "club: subir imágenes" on storage.objects;
drop policy if exists "club: ver sus imágenes" on storage.objects;
drop policy if exists "club: borrar imágenes" on storage.objects;
drop policy if exists "socio: subir sus fotos" on storage.objects;
drop policy if exists "socio: ver sus fotos" on storage.objects;
drop policy if exists "socio: borrar sus fotos" on storage.objects;
drop policy if exists "galería: subir mis fotos" on storage.objects;
drop policy if exists "galería: ver mis fotos" on storage.objects;
drop policy if exists "galería: borrar mis fotos" on storage.objects;
drop policy if exists "galería: quien organiza ve las fotos" on storage.objects;
drop policy if exists "galería: quien organiza retira fotos" on storage.objects;

-- La foto de una galería tiene que estar registrada (antes: tenía que existir en el almacén de Supabase).
create or replace function private.salida_fotos_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null then
    return new;
  end if;
  new.club_id := v_salida.club_id;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha > now() then
    raise exception 'Las fotos se suben cuando la salida ya ha empezado.' using hint = 'JAU070';
  end if;
  if not private.es_foto_de_galeria(new.ruta, new.club_id, new.autor_id) then
    raise exception 'La foto tiene que ser tuya y de este club.' using hint = 'JAU072';
  end if;
  -- Con sesión: dentro de las dos semanas, subida de verdad y de alguien que fue (o de quien organiza salidas). Quien no
  -- ve lo privado del club ya lo rechaza la regla de la tabla.
  if (select auth.uid()) is not null and private.puede('privado.ver', new.club_id) then
    new.creada_en := now();
    if v_salida.fecha < now() - interval '14 days' then
      raise exception 'Las fotos de una salida se suben en las dos semanas siguientes.' using hint = 'JAU078';
    end if;
    if not exists (select 1 from public.imagenes i where i.ruta = new.ruta) then
      raise exception 'No se encuentra la foto: súbela otra vez.' using hint = 'JAU072';
    end if;
    if not exists (select 1 from public.asistencias a where a.salida_id = new.salida_id and a.usuario_id = new.autor_id and a.fue is not false)
       and not private.puede('salidas.organizar', new.club_id) then
      raise exception 'Las fotos de la galería las suben quienes fueron a la salida.' using hint = 'JAU072';
    end if;
  end if;
  if (select count(*) from public.salida_fotos f where f.salida_id = new.salida_id and f.autor_id = new.autor_id) >= 12 then
    raise exception 'Ya has subido 12 fotos de esta salida. Borra alguna para subir otra.' using hint = 'JAU071';
  end if;
  return new;
end
$$;
