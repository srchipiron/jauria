-- Jauría · BT Talk mejor integrado (27/11/2026, pedido por el dueño).
--
-- En BT Talk no hay enlaces para entrar en un grupo: cada uno se registra con su email y su teléfono, y quien crea el
-- grupo elige a los miembros entre los contactos de su móvil que ya tienen la app. Así que lo que hace falta es:
--   · saber quién del club ya tiene BT Talk (cada uno lo marca: `perfiles_reservados.bttalk`);
--   · que quien lleva la radio tenga sus teléfonos en el móvil (`radio_bttalk` → la app le da un fichero de contactos).
-- Los teléfonos solo los ve quien ya los ve en las fichas (gestiona socios u organiza salidas), y solo de quien ha
-- marcado que tiene BT Talk.
-- Errores nuevos (HINT): ninguno.

alter table public.perfiles_reservados add column bttalk boolean not null default false;
comment on column public.perfiles_reservados.bttalk is 'Tiene BT Talk (Midland) instalada y registrada con su teléfono. Lo marca cada uno.';

create function public.radio_bttalk(p_club uuid)
returns table (usuario_id uuid, nombre text, mote text, foto_ruta text, bttalk boolean, telefono text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nombre, p.mote, p.foto_ruta, coalesce(r.bttalk, false),
         case when coalesce(r.bttalk, false) then r.telefono end
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  left join public.perfiles_reservados r on r.usuario_id = p.id
  where m.club_id = p_club and m.activo and m.rol <> 'simpatizante'
    and (private.puede('socios.gestionar', p_club) or private.puede('salidas.organizar', p_club))
  order by coalesce(r.bttalk, false) desc, p.nombre
$$;
comment on function public.radio_bttalk(uuid) is 'Quién del club tiene BT Talk y, de esos, su teléfono (para meterlos en el grupo). Solo para quien pone la radio del club.';
revoke execute on function public.radio_bttalk(uuid) from public, anon;
grant execute on function public.radio_bttalk(uuid) to authenticated;
