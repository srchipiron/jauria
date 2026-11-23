-- Jauría · galería de fotos de cada salida y «la moto del día».
--
-- Galería: cualquier miembro del club con acceso a lo privado sube fotos de una salida que ya ha empezado.
--   Los ficheros van al cubo «club», en la carpeta del club, con nombre «g.<id del socio>.<al azar>.webp»:
--   así cada uno solo sube y borra los suyos, y cuentan para el tope de imágenes del club.
-- Moto del día: quienes fueron a la salida votan la moto de otro de los que fueron. Un voto por persona y salida,
--   que se puede cambiar.
--
-- Errores nuevos:
--   JAU070  Fotos y votos, solo cuando la salida ya ha empezado.
--   JAU071  Demasiadas fotos tuyas en esta salida.
--   JAU072  La foto de la galería tiene que ser tuya y de este club.
--   JAU073  La moto del día se vota entre quienes fueron, y no vale votarse a uno mismo.

-- ---------------------------------------------------------------------------------------------
-- Galería
-- ---------------------------------------------------------------------------------------------
create table public.salida_fotos (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  salida_id uuid not null references public.salidas (id) on delete cascade,
  autor_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  ruta text not null unique,
  creada_en timestamptz not null default now()
);
comment on table public.salida_fotos is 'Fotos que los socios suben de cada salida (la galería de la salida).';
create index salida_fotos_salida on public.salida_fotos (salida_id, creada_en);
create index salida_fotos_autor on public.salida_fotos (autor_id);

-- ¿Es una foto de galería de ese socio en ese club? «<club>/g.<socio>.<al azar>.webp»
create function private.es_foto_de_galeria(p_ruta text, p_club uuid, p_usuario uuid)
returns boolean language sql immutable set search_path = '' as $$
  select p_club is not null and p_usuario is not null
     and p_ruta ~ ('^' || p_club::text || '/g\.' || p_usuario::text || '\.[0-9a-f-]{8,36}\.webp$')
$$;

create function private.salida_fotos_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null then
    return new;  -- ya protestará la clave ajena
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
  if (select count(*) from public.salida_fotos f where f.salida_id = new.salida_id and f.autor_id = new.autor_id) >= 12 then
    raise exception 'Ya has subido 12 fotos de esta salida. Borra alguna para subir otra.' using hint = 'JAU071';
  end if;
  return new;
end
$$;
create trigger a_reglas before insert on public.salida_fotos for each row execute function private.salida_fotos_reglas();

alter table public.salida_fotos enable row level security;
grant select, insert, delete on public.salida_fotos to authenticated;
grant all on public.salida_fotos to service_role;

create policy "las de mis clubes" on public.salida_fotos for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "subo las mías" on public.salida_fotos for insert to authenticated
  with check (autor_id = (select auth.uid())
              and (select s.club_id from public.salidas s where s.id = salida_id) = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "borro las mías, y quien organiza, cualquiera" on public.salida_fotos for delete to authenticated
  using (autor_id = (select auth.uid()) or club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[]));

-- Almacén: cada socio sube, ve y borra sus ficheros de galería en la carpeta de su club.
create function private.es_mi_foto_de_galeria(p_nombre text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.es_foto_de_galeria(p_nombre, private.club_de_fichero(p_nombre), (select auth.uid()))
     and coalesce(private.puede('privado.ver', private.club_de_fichero(p_nombre)), false)
$$;

-- Para que nadie llene el almacén del club: como mucho 200 fotos de galería por socio y club.
create function private.me_caben_fotos_de_galeria(p_nombre text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from storage.objects o
          where o.bucket_id = 'club'
            and o.name like split_part(p_nombre, '/', 1) || '/g.' || (select auth.uid())::text || '.%') < 200
$$;
grant execute on function private.es_foto_de_galeria(text, uuid, uuid) to authenticated, service_role;
grant execute on function private.es_mi_foto_de_galeria(text) to authenticated, service_role;
grant execute on function private.me_caben_fotos_de_galeria(text) to authenticated, service_role;

create policy "galería: subir mis fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'club' and private.es_mi_foto_de_galeria(name) and private.club_tiene_hueco(name)
              and private.me_caben_fotos_de_galeria(name));
create policy "galería: ver mis fotos" on storage.objects for select to authenticated
  using (bucket_id = 'club' and private.es_mi_foto_de_galeria(name));
create policy "galería: borrar mis fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'club' and private.es_mi_foto_de_galeria(name));

-- El uso de imágenes del club lo consulta ahora cualquiera que pueda subir alguna (también los socios, por la galería).
create or replace function public.uso_de_imagenes(p_club uuid)
returns table (usadas int, limite int)
language sql stable security definer set search_path = '' as $$
  select private.imagenes_de_club(c.id), c.limite_imagenes
  from public.clubes c
  where c.id = p_club
    and (private.puede('noticias.publicar', c.id) or private.puede('club.administrar', c.id)
         or private.puede('salidas.organizar', c.id) or private.puede('privado.ver', c.id))
$$;

-- ---------------------------------------------------------------------------------------------
-- La moto del día
-- ---------------------------------------------------------------------------------------------
create table public.votos_moto_del_dia (
  salida_id uuid not null references public.salidas (id) on delete cascade,
  votante_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  elegido_id uuid not null references public.perfiles (id) on delete cascade,
  votado_en timestamptz not null default now(),
  primary key (salida_id, votante_id)
);
comment on table public.votos_moto_del_dia is 'Voto de cada asistente a «la moto del día» de una salida. Uno por persona y salida.';
create index votos_moto_del_dia_elegido on public.votos_moto_del_dia (elegido_id);

create function private.votos_moto_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null then
    return new;  -- ya protestará la clave ajena
  end if;
  new.club_id := v_salida.club_id;
  new.votado_en := now();
  if tg_op = 'UPDATE' and (new.salida_id <> old.salida_id or new.votante_id <> old.votante_id) then
    raise exception 'Un voto no se pasa a otra salida ni a otra persona.' using hint = 'JAU010';
  end if;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha > now() then
    raise exception 'La moto del día se vota cuando la salida ya ha empezado.' using hint = 'JAU070';
  end if;
  if new.elegido_id = new.votante_id
     or not exists (select 1 from public.asistencias a where a.salida_id = new.salida_id and a.usuario_id = new.votante_id)
     or not exists (select 1 from public.asistencias a where a.salida_id = new.salida_id and a.usuario_id = new.elegido_id) then
    raise exception 'La moto del día se vota entre quienes fueron a la salida, y no vale votarse a uno mismo.' using hint = 'JAU073';
  end if;
  return new;
end
$$;
create trigger a_reglas before insert or update on public.votos_moto_del_dia for each row execute function private.votos_moto_reglas();

alter table public.votos_moto_del_dia enable row level security;
grant select, insert, update, delete on public.votos_moto_del_dia to authenticated;
grant all on public.votos_moto_del_dia to service_role;

-- Cada uno ve y lleva solo su voto; el recuento sale de `moto_del_dia`.
create policy "mi voto" on public.votos_moto_del_dia for select to authenticated using (votante_id = (select auth.uid()));
create policy "voto" on public.votos_moto_del_dia for insert to authenticated with check (votante_id = (select auth.uid()));
create policy "cambio mi voto" on public.votos_moto_del_dia for update to authenticated
  using (votante_id = (select auth.uid())) with check (votante_id = (select auth.uid()));
create policy "retiro mi voto" on public.votos_moto_del_dia for delete to authenticated using (votante_id = (select auth.uid()));

-- Recuento de una salida: cuántos votos lleva cada moto. Para los miembros del club con acceso a lo privado.
create function public.moto_del_dia(p_salida uuid)
returns table (usuario_id uuid, votos int)
language sql stable security definer set search_path = '' as $$
  select v.elegido_id, count(*)::int
  from public.votos_moto_del_dia v
  join public.salidas s on s.id = v.salida_id
  where v.salida_id = p_salida and private.puede('privado.ver', s.club_id)
  group by v.elegido_id
  order by count(*) desc, min(v.votado_en)
$$;
revoke execute on function public.moto_del_dia(uuid) from public, anon;
grant execute on function public.moto_del_dia(uuid) to authenticated;
