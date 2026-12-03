-- El carné que se comprueba con el QR dice «socia», «presidenta»… si la persona lo ha elegido en «Cómo quieres que te
-- nombremos» (migración 97). Solo mientras sigue en el club, como el mote y la foto.
drop function public.ver_carne(text);
create function public.ver_carne(p_token text)
returns table (club_nombre text, club_slug text, club_color text, club_logo text, club_tipo text, nombre text, mote text,
               foto_ruta text, moto text, rol public.rol_club, cargo text, alta_en timestamptz, activo boolean, al_dia boolean,
               genero text)
language sql stable security definer set search_path = '' as $$
  select c.nombre, c.slug, c.color, c.logo_ruta, c.tipo, p.nombre,
         case when m.activo and c.activo then p.mote end,
         case when m.activo and c.activo then p.foto_ruta end,
         case when m.activo and c.activo then p.moto end,
         m.rol, m.cargo, m.alta_en,
         m.activo and c.activo,
         not exists (select 1 from public.cuotas q
                     where q.club_id = c.id and q.vence is not null
                       and q.vence < (now() at time zone 'Europe/Madrid')::date
                       and q.vence >= (m.alta_en at time zone 'Europe/Madrid')::date
                       and not exists (select 1 from public.cuota_pagos pg where pg.cuota_id = q.id and pg.usuario_id = m.usuario_id)),
         case when m.activo and c.activo then p.genero end
  from public.miembros m
  join public.clubes c on c.id = m.club_id
  join public.perfiles p on p.id = m.usuario_id
  where length(p_token) = 64 and m.carne_token = p_token
$$;
grant execute on function public.ver_carne(text) to anon, authenticated;
