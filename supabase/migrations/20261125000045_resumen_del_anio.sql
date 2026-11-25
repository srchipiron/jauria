-- Migración 45: el resumen del año del club (para la asamblea y para presumir).
--
-- `public.resumen_del_anio(club, año)`: una fila con lo que hizo el club ese año (en hora peninsular). Solo para quien
-- ve lo privado del club. Lo recaudado en cuotas solo lo ve quien gestiona socios (para los demás, nulo).
-- No guarda nada: se calcula al momento. El podio de La Manada lo pone la app con `manada(club, año)`.

create function public.resumen_del_anio(p_club uuid, p_anio int)
returns table (
  salidas int, km int, asistencias int, personas_distintas int, socios int, altas int, noticias int, fotos int,
  recaudado numeric, mejor_salida_id uuid, mejor_salida_titulo text, mejor_salida_fecha timestamptz, mejor_salida_asistentes int
)
language sql stable security definer set search_path = '' as $$
  with del_anio as (
    select s.id, s.titulo, s.fecha, s.oficial, s.ruta_km
    from public.salidas s
    where s.club_id = p_club and s.estado <> 'cancelada' and s.fecha < now()
      and extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio
  ),
  fueron as (
    select a.salida_id, a.usuario_id
    from public.asistencias a join del_anio d on d.id = a.salida_id
    where a.fue is not false
  ),
  celebradas as (
    select d.*, (select count(*) from fueron f where f.salida_id = d.id)::int as asistentes
    from del_anio d
    where exists (select 1 from fueron f where f.salida_id = d.id)
  ),
  mejor as (select * from celebradas order by asistentes desc, fecha desc limit 1)
  select
    (select count(*) from celebradas)::int,
    -- Los km solo de las salidas oficiales (como en La Manada).
    coalesce((select round(sum(c.ruta_km)) from celebradas c where c.oficial), 0)::int,
    (select count(*) from fueron)::int,
    (select count(distinct usuario_id) from fueron)::int,
    (select count(*) from public.miembros m where m.club_id = p_club and m.activo and m.rol <> 'simpatizante')::int,
    (select count(*) from public.miembros m where m.club_id = p_club and m.activo and m.rol <> 'simpatizante'
       and extract(year from m.alta_en at time zone 'Europe/Madrid') = p_anio)::int,
    (select count(*) from public.noticias n where n.club_id = p_club
       and extract(year from n.publicada_en at time zone 'Europe/Madrid') = p_anio)::int,
    (select count(*) from public.salida_fotos f where f.club_id = p_club
       and extract(year from f.creada_en at time zone 'Europe/Madrid') = p_anio)::int,
    case when private.puede('socios.gestionar', p_club) then
      coalesce((select sum(c.importe) from public.cuota_pagos p join public.cuotas c on c.id = p.cuota_id
                where p.club_id = p_club and extract(year from p.pagada_en at time zone 'Europe/Madrid') = p_anio), 0)
    end,
    (select id from mejor), (select titulo from mejor), (select fecha from mejor), (select asistentes from mejor)
  where private.puede('privado.ver', p_club)
$$;
comment on function public.resumen_del_anio(uuid, int) is 'Resumen del año del club (salidas, km, gente, altas, noticias, fotos y, para la junta, lo recaudado).';
revoke execute on function public.resumen_del_anio(uuid, int) from public, anon;
grant execute on function public.resumen_del_anio(uuid, int) to authenticated;
