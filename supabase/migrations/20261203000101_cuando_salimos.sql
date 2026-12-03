-- «Cuándo solemos salir» en la web pública de un club o grupo sin salidas abiertas a la vista.
-- Sin sesión no se leen las salidas que no son abiertas, así que esta función da solo un resumen sin datos de nadie:
-- cuántas salidas ha hecho en los últimos 6 meses, el día de la semana más habitual, la hora más habitual y los km
-- de media. Nunca el punto de encuentro ni quién fue.

create or replace function public.cuando_salimos(p_slug text)
returns table (salidas int, dia int, hora int, km int)
language sql
stable
security definer
set search_path = ''
as $$
  with hechas as (
    select s.fecha at time zone 'Europe/Madrid' as local, s.ruta_km
    from public.salidas s
    join public.clubes c on c.id = s.club_id
    where c.slug = p_slug and c.activo
      and s.estado <> 'cancelada'
      and s.fecha < now() and s.fecha > now() - interval '6 months'
  )
  select
    (select count(*) from hechas)::int,
    (select extract(isodow from local)::int from hechas group by 1 order by count(*) desc, 1 limit 1),
    (select extract(hour from local)::int from hechas group by 1 order by count(*) desc, 1 limit 1),
    (select round(avg(ruta_km))::int from hechas where ruta_km > 0)
  where (select count(*) from hechas) >= 2;
$$;

revoke all on function public.cuando_salimos(text) from public;
grant execute on function public.cuando_salimos(text) to anon, authenticated;
