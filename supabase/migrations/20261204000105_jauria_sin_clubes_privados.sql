-- La clasificación de toda Jauría no destapa los clubes privados (ataque de Toni Trampas del 4/12/2026): quien
-- activa «Salir en Jauría» desde un club privado sale con su mote, pero sin el nombre, la dirección ni el color del
-- club para quien no es de él. El resto, igual que en la migración 99.
create or replace function public.clasificacion_jauria(p_anio int default null)
returns table (puesto int, nombre text, club text, club_slug text, color text, salidas int, km int, puntos int, soy_yo boolean, visible boolean)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  anio as (select coalesce(p_anio, extract(year from now() at time zone 'Europe/Madrid')::int) as a),
  tope as (select coalesce((j.puntos->>'km_tope')::int, 200) as km from public.ajustes_manada j where j.id = 1),
  -- Solo salidas difíciles de falsear: oficiales, con quien las organiza, que cuentan, anunciadas al club con 48 h
  -- de antelación y con 4 o más «Estoy aquí» de miembros con 14 días en el club.
  buenas as (
    select s.id, s.club_id, s.fecha, coalesce(s.ruta_km, 0) as km
    from public.salidas s join public.clubes c on c.id = s.club_id and c.activo
    cross join anio
    where s.estado = 'programada' and s.fecha < now() and s.oficial and s.con_organizador
      and extract(year from s.fecha at time zone 'Europe/Madrid')::int = anio.a
      and s.fecha_puesta_en <= s.fecha - interval '48 hours'
      and private.salida_cuenta(s.id)
      and (select count(*) from public.llegadas l
           join public.miembros m on m.club_id = s.club_id and m.usuario_id = l.usuario_id
                                 and m.activo and m.rol <> 'simpatizante' and m.alta_en <= s.fecha - interval '14 days'
           where l.salida_id = s.id) >= 4
  ),
  -- Una salida por persona y día (la más larga). Solo cuenta quien marcó su «Estoy aquí» en ella y lleva 14 días
  -- en ese club sin ser simpatizante (pasar lista no basta).
  dias as (
    select distinct on (a.usuario_id, (b.fecha at time zone 'Europe/Madrid')::date)
           a.usuario_id, b.club_id, b.fecha, least(b.km, (select t.km from tope t))::int as km
    from buenas b
    join public.asistencias a on a.salida_id = b.id and a.fue is not false
    join public.llegadas l on l.salida_id = b.id and l.usuario_id = a.usuario_id
    join public.miembros m on m.club_id = b.club_id and m.usuario_id = a.usuario_id and m.activo
                          and m.rol <> 'simpatizante' and m.alta_en <= b.fecha - interval '14 days'
    order by a.usuario_id, (b.fecha at time zone 'Europe/Madrid')::date, b.km desc
  ),
  -- Como mucho 8 salidas por persona y mes (las más largas).
  idas as (
    select d.usuario_id, d.club_id, d.km
    from (select d.*, row_number() over (partition by d.usuario_id, to_char(d.fecha at time zone 'Europe/Madrid', 'YYYY-MM')
                                         order by d.km desc, d.fecha) as n
          from dias d) d
    where d.n <= 8
  ),
  suma as (
    select i.usuario_id, count(*)::int as salidas, sum(i.km)::int as km, (count(*) * 100 + sum(i.km))::int as puntos,
           (array_agg(i.club_id order by i.club_id))[1] as cualquiera
    from idas i group by i.usuario_id
  ),
  -- Su club: donde más salidas ha hecho.
  su_club as (
    select distinct on (i.usuario_id) i.usuario_id, i.club_id
    from idas i group by i.usuario_id, i.club_id
    order by i.usuario_id, count(*) desc, i.club_id
  ),
  con as (
    select s.*, p.en_jauria, (s.usuario_id = (select y.id from yo y)) as es_yo,
           coalesce(nullif(btrim(p.mote), ''),
                    split_part(btrim(p.nombre), ' ', 1)
                    || case when btrim(p.nombre) like '% %'
                            then ' ' || left(regexp_replace(btrim(p.nombre), '^.* ', ''), 1) || '.' else '' end) as alias,
           sc.club_id
    from suma s join public.perfiles p on p.id = s.usuario_id join su_club sc on sc.usuario_id = s.usuario_id
    where p.en_jauria or s.usuario_id = (select y.id from yo y)
  ),
  orden as (
    select c.*, (rank() over (order by c.puntos desc))::int as r from con c
  )
  -- Un club privado no se nombra a quien no es de él: la persona sale, pero sin su club.
  select o.r, o.alias, v.nombre, v.slug, v.color, o.salidas, o.km, o.puntos, o.es_yo, o.en_jauria
  from orden o join public.clubes cl on cl.id = o.club_id
  cross join lateral (
    select case when ver then cl.nombre end as nombre, case when ver then cl.slug end as slug,
           case when ver then cl.color end as color
    from (select not cl.privado or exists (select 1 from public.miembros mv
                                             where mv.club_id = cl.id and mv.activo
                                               and mv.usuario_id = (select y.id from yo y)) as ver) x
  ) v
  where (select y.id from yo y) is not null
    and exists (select 1 from public.miembros mm where mm.usuario_id = (select y.id from yo y) and mm.activo)
    and (o.r <= 50 or o.es_yo)
  order by o.r, o.alias
$$;
revoke all on function public.clasificacion_jauria(int) from public, anon;
grant execute on function public.clasificacion_jauria(int) to authenticated;
