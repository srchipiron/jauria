-- Jauría · cartel de la salida.
--
-- Quien organiza una salida puede subirle un cartel. Va al mismo cubo «club», en la carpeta del club,
-- con los mismos límites que el resto de imágenes (reducida en el servidor, 1 MB como mucho y tope por club).

alter table public.salidas add column cartel_ruta text;
comment on column public.salidas.cartel_ruta is 'Ruta del cartel de la salida en el cubo «club» (carpeta del club).';

create function private.salidas_cartel()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.cartel_ruta is not null and not private.ruta_es_del_club(new.cartel_ruta, new.club_id) then
    raise exception 'Las imágenes tienen que ser de este club.' using hint = 'JAU050';
  end if;
  return new;
end
$$;
create trigger d_cartel before insert or update on public.salidas for each row execute function private.salidas_cartel();

-- Suben y borran imágenes del club quienes publican noticias, administran el club o, ahora también, organizan salidas.
create or replace function private.puede_con_imagenes(p_nombre text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.puede('noticias.publicar', private.club_de_fichero(p_nombre)), false)
      or coalesce(private.puede('club.administrar', private.club_de_fichero(p_nombre)), false)
      or coalesce(private.puede('salidas.organizar', private.club_de_fichero(p_nombre)), false)
$$;

create or replace function public.uso_de_imagenes(p_club uuid)
returns table (usadas int, limite int)
language sql stable security definer set search_path = '' as $$
  select private.imagenes_de_club(c.id), c.limite_imagenes
  from public.clubes c
  where c.id = p_club
    and (private.puede('noticias.publicar', c.id) or private.puede('club.administrar', c.id) or private.puede('salidas.organizar', c.id))
$$;
