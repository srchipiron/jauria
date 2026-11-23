-- Jauría · foto del socio y foto de su moto.
--
-- Cada socio sube sus dos fotos desde «Mi perfil». Van al mismo cubo público «club», pero en una carpeta propia
-- de la persona: `u/<id del usuario>/<nombre al azar>.webp`. Solo su dueño sube y borra ahí, y con un tope
-- pequeño (6 ficheros: las dos en uso y margen para cambiarlas). Como el resto de imágenes, la app las reduce
-- en el servidor antes de guardarlas y el cubo no admite más de 1 MB por fichero.
--
-- Error nuevo (HINT):
--   JAU052  Las fotos del perfil tienen que ser tuyas.

alter table public.perfiles
  add column foto_ruta text,
  add column moto_foto_ruta text;
comment on column public.perfiles.foto_ruta is 'Ruta de la foto del socio en el cubo «club» (carpeta u/<su id>/).';
comment on column public.perfiles.moto_foto_ruta is 'Ruta de la foto de su moto en el cubo «club» (carpeta u/<su id>/).';

-- ¿Esa ruta del almacén está en la carpeta de esa persona?
create function private.ruta_es_del_usuario(p_ruta text, p_usuario uuid)
returns boolean language sql immutable set search_path = '' as $$
  select p_ruta ~ ('^u/' || p_usuario::text || '/[A-Za-z0-9._-]{1,80}$')
$$;

create function private.perfiles_fotos()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.foto_ruta is not null and not private.ruta_es_del_usuario(new.foto_ruta, new.id))
     or (new.moto_foto_ruta is not null and not private.ruta_es_del_usuario(new.moto_foto_ruta, new.id)) then
    raise exception 'Las fotos del perfil tienen que ser tuyas.' using hint = 'JAU052';
  end if;
  return new;
end
$$;
create trigger b_fotos before insert or update on public.perfiles for each row execute function private.perfiles_fotos();

-- ---------------------------------------------------------------------------------------------
-- Almacén: cada uno, en su carpeta
-- ---------------------------------------------------------------------------------------------
create function private.es_mi_fichero(p_nombre text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and private.ruta_es_del_usuario(p_nombre, (select auth.uid()))
$$;

create function private.me_cabe_otra_foto()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from storage.objects o
          where o.bucket_id = 'club' and o.name like 'u/' || (select auth.uid())::text || '/%') < 6
$$;
grant execute on function private.ruta_es_del_usuario(text, uuid) to authenticated, service_role;
grant execute on function private.es_mi_fichero(text) to authenticated, service_role;
grant execute on function private.me_cabe_otra_foto() to authenticated, service_role;

create policy "socio: subir sus fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'club' and private.es_mi_fichero(name) and private.me_cabe_otra_foto());
create policy "socio: ver sus fotos" on storage.objects for select to authenticated
  using (bucket_id = 'club' and private.es_mi_fichero(name));
create policy "socio: borrar sus fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'club' and private.es_mi_fichero(name));

-- ---------------------------------------------------------------------------------------------
-- La ficha del socio lleva ahora sus fotos (cambia lo que devuelve: hay que crearla de nuevo)
-- ---------------------------------------------------------------------------------------------
drop function public.ficha_socio(uuid, uuid);
create function public.ficha_socio(p_club uuid, p_usuario uuid)
returns table (
  usuario_id uuid, nombre text, moto text, localidad text, sobre_mi text, foto_ruta text, moto_foto_ruta text,
  rol public.rol_club, cargo text, alta_en timestamptz,
  telefono text, emergencia_nombre text, emergencia_telefono text, ve_reservado boolean
)
language sql stable security definer set search_path = '' as $$
  with quien_mira as (
    select private.puede('privado.ver', p_club) as ve_el_club,
           (p_usuario = (select auth.uid())
            or private.puede('socios.gestionar', p_club)
            or private.puede('salidas.organizar', p_club)) as ve_reservado
  )
  select p.id, p.nombre, p.moto, p.localidad, p.sobre_mi, p.foto_ruta, p.moto_foto_ruta, m.rol, m.cargo, m.alta_en,
         case when q.ve_reservado or r.telefono_visible then r.telefono end,
         case when q.ve_reservado then r.emergencia_nombre end,
         case when q.ve_reservado then r.emergencia_telefono end,
         q.ve_reservado
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  left join public.perfiles_reservados r on r.usuario_id = p.id
  cross join quien_mira q
  where m.club_id = p_club and m.usuario_id = p_usuario and m.activo
    and (q.ve_el_club or p_usuario = (select auth.uid()))
$$;
revoke execute on function public.ficha_socio(uuid, uuid) from public, anon;
grant execute on function public.ficha_socio(uuid, uuid) to authenticated;
