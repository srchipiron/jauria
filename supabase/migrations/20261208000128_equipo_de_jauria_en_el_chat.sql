-- Jauría · en el chat se ve quién es del equipo de Jauría (8/12/2026, pedido por el dueño: «¿él ve que le he escrito
-- como administrador?»). Quien administra Jauría puede escribir en el chat de un club que no es el suyo, y hasta ahora
-- salía como un socio más (y su ficha no existía para ellos). `public.de_jauria(club, ids)` dice cuáles de esos
-- autores administran Jauría sin ser del club, con su nombre y su foto (su perfil no lo ven los del club): la
-- pantalla pone «Equipo de Jauría» junto a su nombre. Solo contesta a quien ve el chat de ese club, y solo sobre los
-- ids que le pasan (los autores que ya está viendo).

create function public.de_jauria(p_club uuid, p_ids uuid[])
returns table (id uuid, nombre text, foto_ruta text) language sql stable security definer set search_path = '' as $$
  select a.usuario_id, coalesce(nullif(btrim(p.mote), ''), p.nombre, 'Jauría'), p.foto_ruta
    from private.administradores a
    left join public.perfiles p on p.id = a.usuario_id
   where private.puede('privado.ver', p_club)
     and a.usuario_id = any (p_ids)
     and not exists (select 1 from public.miembros m
                      where m.club_id = p_club and m.usuario_id = a.usuario_id and m.activo)
$$;
revoke all on function public.de_jauria(uuid, uuid[]) from public, anon;
grant execute on function public.de_jauria(uuid, uuid[]) to authenticated;
