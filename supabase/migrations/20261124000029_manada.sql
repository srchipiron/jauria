-- Jauría · «La Manada»: puntos, rangos e insignias por salir a rodar.
--
-- Los puntos se calculan al momento a partir de lo que ya hay (no se guardan, así nunca se descuadran):
--   · 100 por cada salida celebrada a la que fuiste (si se pasó lista, la lista; si no, estar apuntado)
--   ·   1 por cada km de ruta de esas salidas
--   · 150 por cada salida que organizaste y se celebró con al menos 2 personas (en un club, las oficiales las crean
--         quienes organizan salidas —jefes de ruta y junta—; en un grupo, cualquiera que las proponga)
--   ·  10 por cada foto en la galería de una salida (5 por salida como mucho)
--   ·  50 cada vez que tu moto fue «la moto del día»
-- Los rangos y las insignias se sacan de estos números en la app (`lib/manada.ts`).

create function public.manada(p_club uuid, p_anio int default null)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  puntos int, rutas int, km int, organizadas int, fotos int, motos_del_dia int, madrugadas int, meses text[]
)
language sql stable security definer set search_path = '' as $$
  with celebradas as (
    select s.id, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now()
      and (p_anio is null or extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio)
  ),
  fueron as (
    select a.usuario_id, c.id as salida_id, c.fecha, c.km
    from public.asistencias a join celebradas c on c.id = a.salida_id
    where a.fue is not false
  ),
  asistencia as (
    select f.usuario_id, count(*)::int as rutas, floor(sum(f.km))::int as km,
           (count(*) filter (where extract(hour from f.fecha at time zone 'Europe/Madrid') < 9))::int as madrugadas,
           array_agg(distinct to_char(f.fecha at time zone 'Europe/Madrid', 'YYYY-MM')) as meses
    from fueron f group by f.usuario_id
  ),
  organizo as (
    select c.creado_por as usuario_id, count(*)::int as n
    from celebradas c
    where c.creado_por is not null and (select count(*) from fueron f where f.salida_id = c.id) >= 2
    group by c.creado_por
  ),
  fotos as (
    select x.autor_id as usuario_id, sum(least(x.n, 5))::int as n
    from (select g.autor_id, g.salida_id, count(*) as n
          from public.salida_fotos g join celebradas c on c.id = g.salida_id
          group by g.autor_id, g.salida_id) x
    group by x.autor_id
  ),
  ganadoras as (
    select distinct on (v.salida_id) v.salida_id, v.elegido_id
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    group by v.salida_id, v.elegido_id
    order by v.salida_id, count(*) desc, min(v.votado_en)
  ),
  motos as (
    select g.elegido_id as usuario_id, count(*)::int as n from ganadoras g group by g.elegido_id
  )
  select p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo,
         (coalesce(a.rutas, 0) * 100 + coalesce(a.km, 0) + coalesce(o.n, 0) * 150 + coalesce(f.n, 0) * 10 + coalesce(mo.n, 0) * 50)::int,
         coalesce(a.rutas, 0), coalesce(a.km, 0), coalesce(o.n, 0), coalesce(f.n, 0), coalesce(mo.n, 0), coalesce(a.madrugadas, 0),
         coalesce(a.meses, '{}')
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  left join asistencia a on a.usuario_id = m.usuario_id
  left join organizo o on o.usuario_id = m.usuario_id
  left join fotos f on f.usuario_id = m.usuario_id
  left join motos mo on mo.usuario_id = m.usuario_id
  where m.club_id = p_club and m.activo and private.puede('privado.ver', p_club)
  order by 6 desc, coalesce(p.mote, p.nombre)
$$;
revoke all on function public.manada(uuid, int) from public, anon;
grant execute on function public.manada(uuid, int) to authenticated;
