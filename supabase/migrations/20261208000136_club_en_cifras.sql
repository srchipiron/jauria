-- «El club en cifras» para la web pública: cuánta gente, cuántas salidas y cuántos kilómetros en el último año.
-- Solo números del club (nada de nadie), solo clubes activos y no privados, y solo si hay algo que enseñar (3 salidas
-- o más): un club que empieza no tiene que lucir ceros.

create function public.club_en_cifras(p_slug text)
returns table (gente int, salidas int, km int, motos int)
language sql
stable
security definer
set search_path = ''
as $$
  with club as (
    select c.id from public.clubes c where c.slug = p_slug and c.activo and not c.privado
  ),
  hechas as (
    select s.id, s.ruta_km,
           (select count(*) from public.asistencias a where a.salida_id = s.id and a.fue is not false) as fueron
    from public.salidas s join club on club.id = s.club_id
    where s.estado <> 'cancelada' and s.fecha < now() and s.fecha > now() - interval '12 months'
  ),
  rodadas as (select * from hechas where fueron >= 2)
  select
    (select count(*) from public.miembros m join club on club.id = m.club_id
      where m.activo and m.rol <> 'simpatizante')::int,
    (select count(*) from rodadas)::int,
    coalesce((select sum(ruta_km) from rodadas where ruta_km > 0), 0)::int,
    coalesce((select sum(fueron) from rodadas), 0)::int
  where (select count(*) from rodadas) >= 3;
$$;

revoke all on function public.club_en_cifras(text) from public;
grant execute on function public.club_en_cifras(text) to anon, authenticated;
