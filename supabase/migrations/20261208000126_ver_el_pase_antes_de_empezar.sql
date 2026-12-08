-- Jauría · la app de Android enseña de quién es el enlace antes de compartir la ubicación (8/12/2026).
-- Antes de arrancar el servicio que manda la posición con el móvil bloqueado (migración 123), la app pregunta al
-- servidor para qué salida, de qué club y a nombre de quién va ese pase, y te lo enseña para que digas que sí.
-- `public.datos_de_pase(pase)` lo llama `/app/ubicacion` con la clave de servicio, como las otras del pase. Con un pase
-- que no vale (caducado, quitado, mal escrito) no devuelve nada.

create function public.datos_de_pase(p_pase text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
           'salida', s.titulo,
           'club', c.nombre,
           'quien', coalesce(nullif(btrim(pf.mote), ''), pf.nombre, 'Socio'))
    from private.pases_de_ubicacion p
    join public.salidas s on s.id = p.salida_id
    join public.clubes c on c.id = p.club_id
    join public.perfiles pf on pf.id = p.usuario_id
   where p_pase ~ '^[0-9a-f]{64}$'
     and p.huella = pg_catalog.sha256(pg_catalog.convert_to(p_pase, 'UTF8'))
     and p.caduca_en > now()
     and s.estado = 'programada'
$$;
revoke all on function public.datos_de_pase(text) from public;
revoke all on function public.datos_de_pase(text) from anon, authenticated;
grant execute on function public.datos_de_pase(text) to service_role;
