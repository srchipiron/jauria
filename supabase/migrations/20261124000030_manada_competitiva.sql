-- Jauría · La Manada más competitiva (estudio en docs/MANADA.md, fases 1 y 2).
--
-- Cambios en la cuenta de puntos (siguen sin guardarse: se calculan al momento):
--   · Los km dan 1 punto cada uno, pero como mucho 200 por salida: ir a tres salidas cortas vale más que a una muy
--     larga. Premia participar, no tener tiempo y moto para rutas enormes.
--   · Organizar una salida que se celebra con 2 o más: 150 y además 10 por cada uno que va aparte de quien organiza
--     (hasta 100 más). Premia las salidas que llenan.
--   · Retos del mes: 3 retos cada mes, los mismos para todo Jauría, que dan 75 puntos cada uno.
-- Y dos funciones nuevas para la pantalla: `mis_retos` (cómo vas en los de este mes) y `mis_puntos` (de dónde salen
-- tus últimos puntos).

-- ---------------------------------------------------------------------------------------------
-- Retos del mes
-- ---------------------------------------------------------------------------------------------

-- Los tres retos de un mes («AAAA-MM»): salen de un catálogo de 5 que va rotando, así cada mes cambian y son los mismos
-- para todos. Ninguno premia la velocidad, y todos los puede hacer cualquiera que vaya a las salidas.
create function private.retos_del_mes(p_mes text)
returns table (orden int, codigo text, titulo text, meta int)
language sql immutable set search_path = '' as $$
  with catalogo (i, codigo, titulo, meta) as (
    values
      (0, 'dos_salidas', 'Ve a 2 salidas este mes', 2),
      (1, 'madrugar', 'Ve a una salida que empiece antes de las 9', 1),
      (2, 'fotos', 'Sube 3 fotos a las galerías de las salidas', 3),
      (3, 'larga', 'Haz una ruta de 150 km o más', 1),
      (4, 'votar', 'Vota la moto del día en una salida', 1)
  ),
  base as (select split_part(p_mes, '-', 1)::int * 12 + split_part(p_mes, '-', 2)::int as k)
  select o::int, c.codigo, c.titulo, c.meta
  from base cross join generate_series(0, 2) as o
  join catalogo c on c.i = (base.k + o) % 5
  order by o
$$;

-- Cómo va cada uno en los retos de cada mes en que hizo algo en el club. `n`: lo que lleva; el reto está hecho si
-- `n >= meta`. Solo para usarla desde otras funciones (que comprueban quién mira).
create function private.progreso_retos(p_club uuid, p_usuario uuid default null)
returns table (usuario_id uuid, mes text, orden int, codigo text, titulo text, meta int, n int)
language sql stable security definer set search_path = '' as $$
  with celebradas as (
    select s.id, to_char(s.fecha at time zone 'Europe/Madrid', 'YYYY-MM') as mes,
           extract(hour from s.fecha at time zone 'Europe/Madrid') as hora, coalesce(s.ruta_km, 0) as km
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now()
  ),
  fueron as (
    select a.usuario_id, c.mes, c.hora, c.km
    from public.asistencias a join celebradas c on c.id = a.salida_id
    where a.fue is not false and (p_usuario is null or a.usuario_id = p_usuario)
  ),
  actividad as (
    select f.usuario_id, f.mes, 'dos_salidas' as codigo, count(*)::int as n from fueron f group by 1, 2
    union all
    select f.usuario_id, f.mes, 'madrugar', (count(*) filter (where f.hora < 9))::int from fueron f group by 1, 2
    union all
    select f.usuario_id, f.mes, 'larga', (count(*) filter (where f.km >= 150))::int from fueron f group by 1, 2
    union all
    select g.autor_id, c.mes, 'fotos', count(*)::int
    from public.salida_fotos g join celebradas c on c.id = g.salida_id
    where p_usuario is null or g.autor_id = p_usuario
    group by 1, 2
    union all
    select v.votante_id, c.mes, 'votar', count(*)::int
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    where p_usuario is null or v.votante_id = p_usuario
    group by 1, 2
  ),
  meses as (select distinct a.usuario_id, a.mes from actividad a)
  select m.usuario_id, m.mes, r.orden, r.codigo, r.titulo, r.meta, coalesce(sum(a.n), 0)::int
  from meses m
  cross join lateral private.retos_del_mes(m.mes) r
  left join actividad a on a.usuario_id = m.usuario_id and a.mes = m.mes and a.codigo = r.codigo
  group by m.usuario_id, m.mes, r.orden, r.codigo, r.titulo, r.meta
$$;
revoke all on function private.progreso_retos(uuid, uuid) from public, anon, authenticated;

-- Los retos de este mes y cómo vas tú en cada uno.
create function public.mis_retos(p_club uuid)
returns table (orden int, codigo text, titulo text, meta int, n int)
language sql stable security definer set search_path = '' as $$
  with este as (select to_char(now() at time zone 'Europe/Madrid', 'YYYY-MM') as mes)
  select r.orden, r.codigo, r.titulo, r.meta, coalesce(p.n, 0)
  from este
  cross join lateral private.retos_del_mes(este.mes) r
  left join private.progreso_retos(p_club, (select auth.uid())) p on p.mes = este.mes and p.codigo = r.codigo
  where private.puede('privado.ver', p_club)
  order by r.orden
$$;
revoke all on function public.mis_retos(uuid) from public, anon;
grant execute on function public.mis_retos(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- La cuenta de la manada, con los cambios. Devuelve además el desglose (`km_puntos`, `organizar_puntos`, `retos`).
-- ---------------------------------------------------------------------------------------------
drop function public.manada(uuid, int);

create function public.manada(p_club uuid, p_anio int default null)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  puntos int, rutas int, km int, organizadas int, fotos int, motos_del_dia int, madrugadas int, meses text[],
  km_puntos int, organizar_puntos int, retos int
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
    select f.usuario_id, count(*)::int as rutas, floor(sum(f.km))::int as km, floor(sum(least(f.km, 200)))::int as km_puntos,
           (count(*) filter (where extract(hour from f.fecha at time zone 'Europe/Madrid') < 9))::int as madrugadas,
           array_agg(distinct to_char(f.fecha at time zone 'Europe/Madrid', 'YYYY-MM')) as meses
    from fueron f group by f.usuario_id
  ),
  organizo as (
    select x.creado_por as usuario_id, count(*)::int as n, sum(150 + least(10 * x.otros, 100))::int as puntos
    from (
      select c.creado_por,
             (select count(*) from fueron f where f.salida_id = c.id) as van,
             (select count(*) from fueron f where f.salida_id = c.id and f.usuario_id <> c.creado_por) as otros
      from celebradas c where c.creado_por is not null
    ) x
    where x.van >= 2
    group by x.creado_por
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
  ),
  retos as (
    select p.usuario_id, (count(*) filter (where p.n >= p.meta))::int as n
    from private.progreso_retos(p_club) p
    where p_anio is null or split_part(p.mes, '-', 1)::int = p_anio
    group by p.usuario_id
  )
  select p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo,
         (coalesce(a.rutas, 0) * 100 + coalesce(a.km_puntos, 0) + coalesce(o.puntos, 0) + coalesce(f.n, 0) * 10
          + coalesce(mo.n, 0) * 50 + coalesce(r.n, 0) * 75)::int,
         coalesce(a.rutas, 0), coalesce(a.km, 0), coalesce(o.n, 0), coalesce(f.n, 0), coalesce(mo.n, 0), coalesce(a.madrugadas, 0),
         coalesce(a.meses, '{}'), coalesce(a.km_puntos, 0), coalesce(o.puntos, 0), coalesce(r.n, 0)
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  left join asistencia a on a.usuario_id = m.usuario_id
  left join organizo o on o.usuario_id = m.usuario_id
  left join fotos f on f.usuario_id = m.usuario_id
  left join motos mo on mo.usuario_id = m.usuario_id
  left join retos r on r.usuario_id = m.usuario_id
  where m.club_id = p_club and m.activo and private.puede('privado.ver', p_club)
  order by 6 desc, coalesce(p.mote, p.nombre)
$$;
revoke all on function public.manada(uuid, int) from public, anon;
grant execute on function public.manada(uuid, int) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- De dónde salen tus puntos: lo último que has ganado, con su porqué.
-- ---------------------------------------------------------------------------------------------
create function public.mis_puntos(p_club uuid, p_limite int default 10)
returns table (fecha timestamptz, concepto text, detalle text, puntos int)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  celebradas as (
    select s.id, s.titulo, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now()
  ),
  fueron as (
    select a.usuario_id, a.salida_id from public.asistencias a join celebradas c on c.id = a.salida_id where a.fue is not false
  ),
  ganadoras as (
    select distinct on (v.salida_id) v.salida_id, v.elegido_id
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    group by v.salida_id, v.elegido_id
    order by v.salida_id, count(*) desc, min(v.votado_en)
  ),
  todo as (
    select c.fecha, 'salida' as concepto, c.titulo as detalle, (100 + floor(least(c.km, 200)))::int as puntos
    from fueron f join celebradas c on c.id = f.salida_id cross join yo
    where f.usuario_id = yo.id
    union all
    select c.fecha, 'organizar', c.titulo,
           (150 + least(10 * (select count(*) from fueron f where f.salida_id = c.id and f.usuario_id <> c.creado_por), 100))::int
    from celebradas c cross join yo
    where c.creado_por = yo.id and (select count(*) from fueron f where f.salida_id = c.id) >= 2
    union all
    select c.fecha, 'fotos', c.titulo, (least(count(*), 5) * 10)::int
    from public.salida_fotos g join celebradas c on c.id = g.salida_id cross join yo
    where g.autor_id = yo.id
    group by c.id, c.fecha, c.titulo
    union all
    select c.fecha, 'moto', c.titulo, 50
    from ganadoras g join celebradas c on c.id = g.salida_id cross join yo
    where g.elegido_id = yo.id
    union all
    select least(now(), (p.mes || '-01')::date + interval '1 month' - interval '1 minute'), 'reto', p.titulo, 75
    from private.progreso_retos(p_club, (select auth.uid())) p
    where p.n >= p.meta
  )
  select t.fecha, t.concepto, t.detalle, t.puntos
  from todo t
  where private.puede('privado.ver', p_club)
  order by t.fecha desc
  limit greatest(1, least(p_limite, 50))
$$;
revoke all on function public.mis_puntos(uuid, int) from public, anon;
grant execute on function public.mis_puntos(uuid, int) to authenticated;
