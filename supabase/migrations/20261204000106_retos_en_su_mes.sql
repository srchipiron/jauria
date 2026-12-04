-- Los retos del mes, en su mes (4/12/2026, auditoría del viernes). En el historial de puntos, la línea de un reto
-- cumplido llevaba el último minuto de su mes en hora UTC: en España salía como el día 1 del mes siguiente, y los de
-- diciembre caían en la temporada del año siguiente (La Manada los cuenta en la suya). Ahora es el último minuto del
-- mes en hora peninsular. Copia de private.puntos_de de la migración 93 con ese único cambio.
create or replace function private.puntos_de(p_club uuid, p_usuario uuid, p_limite int)
returns table (fecha timestamptz, concepto text, detalle text, puntos int)
language sql stable security definer set search_path = '' as $$
  with yo as (select p_usuario as id),
  aj as (
    select (p.puntos->>'salida')::int as salida, (p.puntos->>'km_tope')::int as km_tope, (p.puntos->>'organizar')::int as organizar,
           (p.puntos->>'por_asistente')::int as por_asistente, (p.puntos->>'tope_asistentes')::int as tope_asistentes,
           (p.puntos->>'foto')::int as foto, (p.puntos->>'fotos_por_salida')::int as fotos_por_salida,
           (p.puntos->>'moto_del_dia')::int as moto_del_dia, (p.puntos->>'reto')::int as reto,
           (p.puntos->>'puntual')::int as puntual, (p.puntos->>'traer')::int as traer,
           coalesce((p.puntos->>'tope_dia_libre')::int, 200) as tope_dia_libre
    from public.ajustes_manada p where p.id = 1
  ),
  celebradas as (
    select s.id, s.titulo, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por, s.oficial, s.con_organizador,
           (s.fecha at time zone 'Europe/Madrid')::date as dia
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
  ),
  fueron as (
    select x.usuario_id, x.salida_id from (
      select a.usuario_id, a.salida_id,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id where a.fue is not false
    ) x where x.n = 1
  ),
  -- Moto del día: solo votos de quien fue a quien fue; gana con 2 votos o más y sin empate.
  recuento as (
    select v.salida_id, v.elegido_id, count(*) as n
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    where exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.votante_id and a.fue is not false)
      and exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.elegido_id and a.fue is not false)
    group by v.salida_id, v.elegido_id
  ),
  ganadoras as (
    select r.salida_id, r.elegido_id from recuento r
    where r.n >= 2
      and r.n > coalesce((select max(r2.n) from recuento r2 where r2.salida_id = r.salida_id and r2.elegido_id <> r.elegido_id), 0)
  ),
  todo as (
    select c.fecha, 'salida' as concepto, c.titulo as detalle, ((select aj.salida from aj) + case when c.oficial then floor(least(c.km, (select aj.km_tope from aj))) else 0 end)::int as puntos,
           not c.con_organizador as libre, c.dia
    from fueron f join celebradas c on c.id = f.salida_id cross join yo
    where f.usuario_id = yo.id
    union all
    select c.fecha, 'organizar', c.titulo,
           ((select aj.organizar from aj) + least((select aj.por_asistente from aj) * (select count(*) from fueron f where f.salida_id = c.id and f.usuario_id <> c.creado_por), (select aj.tope_asistentes from aj)))::int,
           not c.con_organizador, c.dia
    from celebradas c cross join yo
    where c.creado_por = yo.id and (select count(*) from fueron f where f.salida_id = c.id) >= 2
    union all
    select c.fecha, 'fotos', c.titulo, (least(count(*), (select aj.fotos_por_salida from aj)) * (select aj.foto from aj))::int,
           not c.con_organizador, c.dia
    from public.salida_fotos g join celebradas c on c.id = g.salida_id
    join public.asistencias a on a.salida_id = g.salida_id and a.usuario_id = g.autor_id and a.fue is not false
    cross join yo
    where g.autor_id = yo.id
    group by c.id, c.fecha, c.titulo, c.con_organizador, c.dia
    union all
    select c.fecha, 'moto', c.titulo, (select aj.moto_del_dia from aj), not c.con_organizador, c.dia
    from ganadoras g join celebradas c on c.id = g.salida_id cross join yo
    where g.elegido_id = yo.id
    union all
    select least(now(), ((p.mes || '-01')::date + interval '1 month' - interval '1 minute') at time zone 'Europe/Madrid'), 'reto', p.titulo, (select aj.reto from aj), false, null::date
    from private.progreso_retos(p_club, p_usuario) p
    where p.n >= p.meta
    union all
    select l.llegado_en, 'puntual', c.titulo, (select aj.puntual from aj), not c.con_organizador, c.dia
    from public.llegadas l join celebradas c on c.id = l.salida_id
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
    cross join yo
    where l.usuario_id = yo.id and l.llegado_en <= c.fecha
    union all
    select distinct on (i.aceptada_por) coalesce(i.aceptada_en, now()), 'traido', i.nombre, (select aj.traer from aj), false, null::date
    from public.solicitudes s
    join public.invitaciones i on i.solicitud_id = s.id and i.estado = 'aceptada' and i.aceptada_por is not null
    cross join yo
    where s.club_id = p_club and s.traido_por = yo.id and i.aceptada_por <> yo.id
      and exists (select 1 from fueron f where f.usuario_id = i.aceptada_por)
    union all
    select e.creado_en, 'ajuste', e.motivo, e.puntos, false, null::date
    from public.puntos_extra e cross join yo
    where e.club_id = p_club and e.usuario_id = yo.id
  ),
  -- Lo que pasa del tope diario en salidas sin quien organiza, como una línea en negativo de ese día.
  tope as (
    select max(t.fecha) as fecha, 'tope'::text as concepto, 'Rutas sin quien organiza'::text as detalle,
           -(sum(t.puntos) - (select aj.tope_dia_libre from aj))::int as puntos
    from todo t where t.libre
    group by t.dia
    having sum(t.puntos) > (select aj.tope_dia_libre from aj)
  )
  select t.fecha, t.concepto, t.detalle, t.puntos
  from (select t.fecha, t.concepto, t.detalle, t.puntos from todo t union all select * from tope) t
  order by t.fecha desc
  limit greatest(1, least(p_limite, 1000))
$$;
