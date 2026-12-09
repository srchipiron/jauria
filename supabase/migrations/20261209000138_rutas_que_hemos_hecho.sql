-- «Rutas que hemos hecho» para la web pública de cada club: las últimas rutas oficiales ya hechas (con recorrido: una
-- cena en el local no es una ruta), con cuántas motos fueron. Título, fecha, km y nombre de la ruta; el cartel, solo
-- si la salida era abierta (ya era público). Nada de nadie. Solo clubes activos y no privados, y solo salidas de verdad
-- (2 o más fueron).

create function public.rutas_hechas(p_slug text)
returns table (id uuid, titulo text, fecha timestamptz, km int, ruta_nombre text, cartel_ruta text, motos int)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.titulo, s.fecha, round(s.ruta_km)::int, s.ruta_nombre, case when s.abierta then s.cartel_ruta end, f.fueron::int
  from public.salidas s
  join public.clubes c on c.id = s.club_id
  cross join lateral (
    select count(*) as fueron from public.asistencias a where a.salida_id = s.id and a.fue is not false
  ) f
  where c.slug = p_slug and c.activo and not c.privado
    and s.oficial and s.ruta_km > 0 and s.estado <> 'cancelada'
    and s.fecha < now() and s.fecha > now() - interval '12 months'
    and f.fueron >= 2
  order by s.fecha desc
  limit 6
$$;

revoke all on function public.rutas_hechas(text) from public;
grant execute on function public.rutas_hechas(text) to anon, authenticated;
