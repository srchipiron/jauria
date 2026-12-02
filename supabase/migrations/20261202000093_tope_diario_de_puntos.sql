-- Migración 93: tope diario de puntos en las salidas que se confirman solas.
--
-- Una salida sin quien organiza (`con_organizador` falso: la propuso un miembro y nadie con `salidas.organizar` la dio
-- por buena) cuenta con 3 «Estoy aquí», y desde una web la posición no se puede comprobar. En la auditoría completa,
-- tres amigos desde casa sacaron +368 y +148 cada uno. La Liga pública ya no las cuenta (migración 89); ahora, dentro
-- del club, lo ganado en ellas (ir, km, organizar, fotos, moto del día, puntual) tiene un tope por persona y día:
-- `ajustes_manada.puntos.tope_dia_libre` (200 de partida; lo cambia la administración en /admin/manada).
-- El historial lo enseña como una línea en negativo («tope») de ese día, así que sigue sumando lo mismo que La Manada.
-- Errores nuevos (HINT): ninguno.

update public.ajustes_manada set puntos = puntos || '{"tope_dia_libre": 200}' where id = 1 and not puntos ? 'tope_dia_libre';

-- Guardar los ajustes: lo que no se mande se queda como estaba (así vale con pantallas de antes).
create or replace function public.admin_guardar_ajustes_manada(p_rangos jsonb, p_puntos jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_anterior int := -1;
  v_rango jsonb;
  v_i int := 0;
  v_clave text;
  v_limites constant jsonb := '{"salida": [0, 10000], "km_tope": [0, 2000], "organizar": [0, 10000], "por_asistente": [0, 1000],
    "tope_asistentes": [0, 10000], "foto": [0, 1000], "fotos_por_salida": [0, 50], "moto_del_dia": [0, 10000], "reto": [0, 10000],
    "puntual": [0, 1000], "traer": [0, 10000], "estrella": [100, 1000000], "tope_dia_libre": [50, 10000]}';
begin
  p_puntos := (select a.puntos from public.ajustes_manada a where a.id = 1) || coalesce(p_puntos, '{}');
  if jsonb_typeof(p_rangos) <> 'array' or jsonb_array_length(p_rangos) <> 7 then
    raise exception 'Tiene que haber 7 rangos.' using hint = 'JAU094';
  end if;
  for v_rango in select * from jsonb_array_elements(p_rangos) loop
    v_i := v_i + 1;
    if coalesce(btrim(v_rango->>'nombre'), '') = '' or length(v_rango->>'nombre') > 30
       or length(coalesce(v_rango->>'lema', '')) > 80
       or coalesce(v_rango->>'color', '') !~ '^#[0-9a-fA-F]{6}$'
       or coalesce(v_rango->>'desde', '') !~ '^\d+$' or (v_rango->>'desde')::int <= v_anterior
       or (v_i = 1 and (v_rango->>'desde')::int <> 0) then
      raise exception 'Revisa el rango %: nombre (30 letras como mucho), color, y puntos de menos a más empezando en 0.', v_i using hint = 'JAU094';
    end if;
    v_anterior := (v_rango->>'desde')::int;
  end loop;
  for v_clave in select * from jsonb_object_keys(v_limites) loop
    if coalesce(p_puntos->>v_clave, '') !~ '^\d+$'
       or (p_puntos->>v_clave)::int < (v_limites->v_clave->>0)::int or (p_puntos->>v_clave)::int > (v_limites->v_clave->>1)::int then
      raise exception 'El valor de «%» no es válido.', v_clave using hint = 'JAU094';
    end if;
  end loop;
  update public.ajustes_manada
  set rangos = (select jsonb_agg(jsonb_build_object('nivel', e.n, 'nombre', btrim(e.r->>'nombre'), 'desde', (e.r->>'desde')::int,
                                                    'lema', btrim(coalesce(e.r->>'lema', '')), 'color', lower(e.r->>'color')) order by e.n)
                from jsonb_array_elements(p_rangos) with ordinality as e(r, n)),
      puntos = (select jsonb_object_agg(k, (p_puntos->>k)::int) from jsonb_object_keys(v_limites) k),
      cambiado_en = now(), cambiado_por = v_yo
  where id = 1;
  perform private.anotar(v_yo, 'Cambiar rangos y puntos de La Manada', jsonb_build_object('rangos', p_rangos, 'puntos', p_puntos));
end
$$;

-- La Manada, con el tope (copiada de la migración 51; solo cambian `celebradas`, `libres`, `exceso` y la suma).
create or replace function public.manada(p_club uuid, p_anio int default null)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  puntos int, rutas int, km int, organizadas int, fotos int, motos_del_dia int, madrugadas int, meses text[],
  km_puntos int, organizar_puntos int, retos int, puntuales int, traidos int
)
language sql stable security definer set search_path = '' as $$
  with aj as (
    select (p.puntos->>'salida')::int as salida, (p.puntos->>'km_tope')::int as km_tope, (p.puntos->>'organizar')::int as organizar,
           (p.puntos->>'por_asistente')::int as por_asistente, (p.puntos->>'tope_asistentes')::int as tope_asistentes,
           (p.puntos->>'foto')::int as foto, (p.puntos->>'fotos_por_salida')::int as fotos_por_salida,
           (p.puntos->>'moto_del_dia')::int as moto_del_dia, (p.puntos->>'reto')::int as reto,
           (p.puntos->>'puntual')::int as puntual, (p.puntos->>'traer')::int as traer,
           coalesce((p.puntos->>'tope_dia_libre')::int, 200) as tope_dia_libre
    from public.ajustes_manada p where p.id = 1
  ),
  celebradas as (
    select s.id, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por, s.oficial, s.con_organizador,
           (s.fecha at time zone 'Europe/Madrid')::date as dia
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
      and (p_anio is null or extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio)
  ),
  -- Quien fue a cada salida. Como mucho una salida que cuenta por persona y día (la oficial, si hay varias).
  fueron as (
    select x.usuario_id, x.salida_id, x.fecha, x.km, x.oficial from (
      select a.usuario_id, c.id as salida_id, c.fecha, c.km, c.oficial,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id
      where a.fue is not false
    ) x where x.n = 1
  ),
  asistencia as (
    select f.usuario_id, count(*)::int as rutas, floor(sum(case when f.oficial then f.km else 0 end))::int as km,
           floor(sum(case when f.oficial then least(f.km, (select aj.km_tope from aj)) else 0 end))::int as km_puntos,
           (count(*) filter (where extract(hour from f.fecha at time zone 'Europe/Madrid') < 9))::int as madrugadas,
           array_agg(distinct to_char(f.fecha at time zone 'Europe/Madrid', 'YYYY-MM')) as meses
    from fueron f group by f.usuario_id
  ),
  -- Cuántos fueron a cada salida, contado una vez (antes eran dos subconsultas por salida).
  por_salida as (
    select f.salida_id, count(*) as van, bool_or(f.usuario_id = c.creado_por) as fue_quien_organiza
    from fueron f join celebradas c on c.id = f.salida_id
    group by f.salida_id
  ),
  organizo as (
    select c.creado_por as usuario_id, count(*)::int as n,
           sum((select aj.organizar from aj) + least((select aj.por_asistente from aj) * (ps.van - case when ps.fue_quien_organiza then 1 else 0 end), (select aj.tope_asistentes from aj)))::int as puntos
    from celebradas c join por_salida ps on ps.salida_id = c.id
    where c.creado_por is not null and ps.van >= 2
    group by c.creado_por
  ),
  fotos as (
    select x.autor_id as usuario_id, sum(least(x.n, (select aj.fotos_por_salida from aj)))::int as n
    from (select g.autor_id, g.salida_id, count(*) as n
          from public.salida_fotos g join celebradas c on c.id = g.salida_id
          join public.asistencias a on a.salida_id = g.salida_id and a.usuario_id = g.autor_id and a.fue is not false
          group by g.autor_id, g.salida_id) x
    group by x.autor_id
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
  motos as (
    select g.elegido_id as usuario_id, count(*)::int as n from ganadoras g group by g.elegido_id
  ),
  retos as (
    select p.usuario_id, (count(*) filter (where p.n >= p.meta))::int as n
    from private.progreso_retos(p_club) p
    where p_anio is null or split_part(p.mes, '-', 1)::int = p_anio
    group by p.usuario_id
  ),
  puntuales as (
    select l.usuario_id, count(*)::int as n
    from public.llegadas l join celebradas c on c.id = l.salida_id
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
    where l.llegado_en <= c.fecha
    group by l.usuario_id
  ),
  -- Lo ganado en salidas que se confirman solas (sin quien organiza), por persona y día: ir, km, organizar, fotos,
  -- moto del día y llegar puntual. Lo que pase del tope diario no cuenta (`exceso`). Mismas reglas que `puntos_de`.
  libres as (
    select f.usuario_id, c.dia, (select aj.salida from aj) + case when c.oficial then floor(least(c.km, (select aj.km_tope from aj))) else 0 end as p
    from fueron f join celebradas c on c.id = f.salida_id where not c.con_organizador
    union all
    select c.creado_por, c.dia,
           (select aj.organizar from aj) + least((select aj.por_asistente from aj) * (ps.van - case when ps.fue_quien_organiza then 1 else 0 end), (select aj.tope_asistentes from aj))
    from celebradas c join por_salida ps on ps.salida_id = c.id
    where not c.con_organizador and c.creado_por is not null and ps.van >= 2
    union all
    select g.autor_id, c.dia, least(count(*), (select aj.fotos_por_salida from aj)) * (select aj.foto from aj)
    from public.salida_fotos g join celebradas c on c.id = g.salida_id
    join public.asistencias a on a.salida_id = g.salida_id and a.usuario_id = g.autor_id and a.fue is not false
    where not c.con_organizador
    group by g.autor_id, c.id, c.dia
    union all
    select g.elegido_id, c.dia, (select aj.moto_del_dia from aj)
    from ganadoras g join celebradas c on c.id = g.salida_id where not c.con_organizador
    union all
    select l.usuario_id, c.dia, (select aj.puntual from aj)
    from public.llegadas l join celebradas c on c.id = l.salida_id
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
    where not c.con_organizador and l.llegado_en <= c.fecha
  ),
  exceso as (
    select x.usuario_id, sum(greatest(0, x.p - (select aj.tope_dia_libre from aj)))::int as n
    from (select l.usuario_id, l.dia, sum(l.p) as p from libres l group by l.usuario_id, l.dia) x
    group by x.usuario_id
  ),
  -- Los fichajes cuentan en la clasificación de siempre; en la de una temporada, no (no tienen fecha propia).
  traidos as (
    select t.usuario_id, t.n from private.traidos(p_club) t where p_anio is null
  ),
  -- Puntos puestos a mano por la administración (solo usuarios del laboratorio).
  extra as (
    select e.usuario_id, sum(e.puntos)::int as n from public.puntos_extra e
    where e.club_id = p_club and (p_anio is null or extract(year from e.creado_en at time zone 'Europe/Madrid') = p_anio)
    group by e.usuario_id
  )
  select p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo,
         (coalesce(a.rutas, 0) * aj.salida + coalesce(a.km_puntos, 0) + coalesce(o.puntos, 0) + coalesce(f.n, 0) * aj.foto
          + coalesce(mo.n, 0) * aj.moto_del_dia + coalesce(r.n, 0) * aj.reto + coalesce(pu.n, 0) * aj.puntual + coalesce(tr.n, 0) * aj.traer + coalesce(ex.n, 0) - coalesce(xs.n, 0))::int,
         coalesce(a.rutas, 0), coalesce(a.km, 0), coalesce(o.n, 0), coalesce(f.n, 0), coalesce(mo.n, 0), coalesce(a.madrugadas, 0),
         coalesce(a.meses, '{}'), coalesce(a.km_puntos, 0), coalesce(o.puntos, 0), coalesce(r.n, 0), coalesce(pu.n, 0), coalesce(tr.n, 0)
  from public.miembros m
  cross join aj
  join public.perfiles p on p.id = m.usuario_id
  left join asistencia a on a.usuario_id = m.usuario_id
  left join organizo o on o.usuario_id = m.usuario_id
  left join fotos f on f.usuario_id = m.usuario_id
  left join motos mo on mo.usuario_id = m.usuario_id
  left join retos r on r.usuario_id = m.usuario_id
  left join puntuales pu on pu.usuario_id = m.usuario_id
  left join traidos tr on tr.usuario_id = m.usuario_id
  left join extra ex on ex.usuario_id = m.usuario_id
  left join exceso xs on xs.usuario_id = m.usuario_id
  where m.club_id = p_club and m.activo and private.puede('privado.ver', p_club)
  order by 6 desc, coalesce(p.mote, p.nombre)
$$;

-- El historial de puntos, con su línea de tope (copiada de la migración 59).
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
    select least(now(), (p.mes || '-01')::date + interval '1 month' - interval '1 minute'), 'reto', p.titulo, (select aj.reto from aj), false, null::date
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

-- El resumen de una ruta: en una salida sin quien organiza, cada uno como mucho el tope (copiada de la 89).
create or replace function public.resumen_de_salida(p_salida uuid)
returns table (usuario_id uuid, donde text, puntos int, organiza boolean, moto_del_dia boolean)
language sql stable security definer set search_path = '' as $$
  with s as (
    select x.* from public.salidas x
    where x.id = p_salida and x.estado = 'programada' and x.fecha < now() and private.puede('privado.ver', x.club_id)
  ),
  aj as (
    select (p.puntos->>'salida')::int as salida, (p.puntos->>'km_tope')::int as km_tope, (p.puntos->>'organizar')::int as organizar,
           (p.puntos->>'por_asistente')::int as por_asistente, (p.puntos->>'tope_asistentes')::int as tope_asistentes,
           (p.puntos->>'foto')::int as foto, (p.puntos->>'fotos_por_salida')::int as fotos_por_salida,
           (p.puntos->>'moto_del_dia')::int as moto_del_dia, (p.puntos->>'puntual')::int as puntual,
           coalesce((p.puntos->>'tope_dia_libre')::int, 200) as tope_dia_libre
    from public.ajustes_manada p where p.id = 1
  ),
  cuenta as (select private.salida_cuenta(p_salida) as si),
  van as (
    select a.usuario_id from public.asistencias a join s on s.id = a.salida_id where a.fue is not false
  ),
  fueron as (
    select v.usuario_id from van v cross join s
    where (select si from cuenta)
      and not exists (
        select 1 from public.asistencias a2 join public.salidas s2 on s2.id = a2.salida_id
        where a2.usuario_id = v.usuario_id and a2.fue is not false and s2.id <> s.id and s2.club_id = s.club_id
          and s2.estado = 'programada' and s2.fecha < now()
          and (s2.fecha at time zone 'Europe/Madrid')::date = (s.fecha at time zone 'Europe/Madrid')::date
          and (s2.oficial::int > s.oficial::int
               or (s2.oficial = s.oficial and s2.fecha < s.fecha)
               or (s2.oficial = s.oficial and s2.fecha = s.fecha and s2.id < s.id))
          and private.salida_cuenta(s2.id))
  ),
  recuento as (
    select vo.elegido_id, count(*) as n
    from public.votos_moto_del_dia vo
    where vo.salida_id = p_salida and vo.votante_id in (select usuario_id from van) and vo.elegido_id in (select usuario_id from van)
    group by vo.elegido_id
  ),
  ganadora as (
    select r.elegido_id from recuento r
    where (select si from cuenta) and r.n >= 2
      and r.n > coalesce((select max(r2.n) from recuento r2 where r2.elegido_id <> r.elegido_id), 0)
  )
  select v.usuario_id,
         coalesce((select l.donde from public.llegadas l where l.salida_id = p_salida and l.usuario_id = v.usuario_id), 'sin_marcar'),
         -- En una salida sin quien organiza, como mucho el tope diario.
         least(case when s.con_organizador then 2147483647 else (select aj.tope_dia_libre from aj) end, (case when v.usuario_id in (select usuario_id from fueron)
               then (select aj.salida from aj) + case when s.oficial then floor(least(coalesce(s.ruta_km, 0), (select aj.km_tope from aj)))::int else 0 end
               else 0 end
          + case when (select si from cuenta) and v.usuario_id = s.creado_por and (select count(*) from fueron) >= 2
                 then (select aj.organizar from aj) + least((select aj.por_asistente from aj) * (select count(*) from fueron f where f.usuario_id <> s.creado_por), (select aj.tope_asistentes from aj))
                 else 0 end
          + case when (select si from cuenta)
                 then least((select count(*) from public.salida_fotos g where g.salida_id = p_salida and g.autor_id = v.usuario_id), (select aj.fotos_por_salida from aj)) * (select aj.foto from aj)
                 else 0 end
          + case when v.usuario_id in (select elegido_id from ganadora) then (select aj.moto_del_dia from aj) else 0 end
          + case when (select si from cuenta) and exists (select 1 from public.llegadas l where l.salida_id = p_salida and l.usuario_id = v.usuario_id and l.llegado_en <= s.fecha)
                 then (select aj.puntual from aj) else 0 end)::int),
         v.usuario_id = s.creado_por,
         v.usuario_id in (select elegido_id from ganadora)
  from van v cross join s
  order by 3 desc
$$;
