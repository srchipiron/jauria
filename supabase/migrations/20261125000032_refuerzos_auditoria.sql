-- Jauría · Refuerzos tras la auditoría del 25/11/2026.
--
--   · Puntos limpios: quien organiza una salida no se cambia, y una salida no se mueve al pasado ni cambia de fecha
--     cuando ya ha empezado (antes se podía crear una salida, apuntarse y llevarla a ayer para sumar puntos).
--       JAU026  Quién organiza una salida no se cambia
--       JAU027  Una salida que ya ha empezado no cambia de fecha, ni se pone en el pasado
--   · Chat más rápido: la regla de lectura calcula una vez los clubes de uno (antes, una función por cada mensaje).
--   · Avisos acotados a 30 días también en el propio filtro (así el índice limita lo que se lee).
--   · Índice para el freno de mensajes seguidos (por autor y fecha).
--   · Encuestas: la pregunta no se cambia cuando ya hay votos (JAU104), y solo la tocan los que siguen en el club.
--   · La manada: cuenta quién fue a cada salida una sola vez.

-- ---------------------------------------------------------------------------------------------
-- Puntos limpios en las salidas
-- ---------------------------------------------------------------------------------------------
create function private.salidas_puntos_limpios()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- El sistema y la administración de Jauría (que actúa como sistema) pueden arreglar lo que haga falta.
  if (select auth.uid()) is null or private.es_admin() then
    return new;
  end if;
  if new.creado_por is distinct from old.creado_por then
    raise exception 'Quién organiza una salida no se cambia.' using hint = 'JAU026';
  end if;
  if date_trunc('minute', new.fecha) <> date_trunc('minute', old.fecha) and (old.fecha < now() or new.fecha < now()) then
    raise exception 'Una salida que ya ha empezado no cambia de fecha, y ninguna se puede poner en el pasado.' using hint = 'JAU027';
  end if;
  return new;
end
$$;
create trigger a2_puntos_limpios before update on public.salidas
  for each row execute function private.salidas_puntos_limpios();

-- ---------------------------------------------------------------------------------------------
-- Chat: lectura sin una función por mensaje
-- ---------------------------------------------------------------------------------------------
drop policy "leer mi canal" on public.chat_mensajes;
create policy "leer mi canal" on public.chat_mensajes for select to authenticated
  using (
    (canal in ('general', 'salida', 'noticia') and club_id = any ((select private.clubes_con('privado.ver'))::uuid[]))
    or (canal = 'junta' and club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]))
  );

create index chat_mensajes_autor_idx on public.chat_mensajes (autor_id, creado_en desc);

-- ---------------------------------------------------------------------------------------------
-- Avisos: lo de los últimos 30 días, dicho de forma que el índice lo aproveche
-- ---------------------------------------------------------------------------------------------
create or replace function public.mis_avisos(p_club uuid)
returns table (tipo text, ref uuid, titulo text, cuantos int, ultimo timestamptz)
language sql stable set search_path = '' as $$
  with yo as (
    select (select auth.uid()) as id
  ),
  pref as (
    select coalesce(p.chat_general, true) as chat_general, coalesce(p.chat_junta, true) as chat_junta,
           coalesce(p.chat_salidas, true) as chat_salidas, coalesce(p.noticias, true) as noticias,
           coalesce(p.comentarios, true) as comentarios
    from yo left join public.preferencias_avisos p on p.usuario_id = yo.id
  ),
  base as (
    select greatest(coalesce((select m.alta_en from public.miembros m, yo
                              where m.club_id = p_club and m.usuario_id = yo.id and m.activo), '-infinity'),
                    now() - interval '30 days') as desde
  ),
  vistos as (
    select v.canal, v.ref, v.visto_en from public.chat_vistos v, yo where v.usuario_id = yo.id
  ),
  club as (
    select m.canal as tipo, p_club as ref, case m.canal when 'junta' then 'Chat de la junta' else 'Chat del club' end as titulo,
           count(*)::int as cuantos, max(m.creado_en) as ultimo
    from public.chat_mensajes m, yo, base, pref
    where m.club_id = p_club and m.canal in ('general', 'junta') and m.autor_id <> yo.id
      and ((m.canal = 'general' and pref.chat_general) or (m.canal = 'junta' and pref.chat_junta))
      and m.creado_en > now() - interval '30 days'
      and m.creado_en > greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = m.canal and v.ref = p_club), '-infinity'))
    group by m.canal
  ),
  salidas as (
    select 'salida'::text, s.id, s.titulo, count(*)::int, max(m.creado_en)
    from public.chat_mensajes m
    join public.salidas s on s.id = m.salida_id, yo, base, pref
    where m.club_id = p_club and m.canal = 'salida' and m.autor_id <> yo.id and pref.chat_salidas
      and (s.creado_por = yo.id
           or exists (select 1 from public.asistencias a where a.salida_id = s.id and a.usuario_id = yo.id)
           or exists (select 1 from public.chat_mensajes mio where mio.salida_id = s.id and mio.autor_id = yo.id))
      and m.creado_en > now() - interval '30 days'
      and m.creado_en > greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity'))
    group by s.id, s.titulo
  ),
  noticias as (
    select 'noticia'::text, n.id, n.titulo, 1, n.publicada_en
    from public.noticias n, yo, pref
    where n.club_id = p_club and pref.noticias and n.autor_id is distinct from yo.id
      and n.publicada_en > now() - interval '30 days'
      and not exists (select 1 from public.noticias_leidas l where l.noticia_id = n.id and l.usuario_id = yo.id)
      and not exists (select 1 from vistos v where v.canal = 'noticia' and v.ref = n.id)
  ),
  comentarios as (
    select 'comentarios'::text, n.id, n.titulo, count(*)::int, max(m.creado_en)
    from public.chat_mensajes m
    join public.noticias n on n.id = m.noticia_id, yo, base, pref
    where m.club_id = p_club and m.canal = 'noticia' and m.autor_id <> yo.id and pref.comentarios
      and (n.autor_id = yo.id
           or exists (select 1 from vistos v where v.canal = 'noticia' and v.ref = n.id)
           or exists (select 1 from public.chat_mensajes mio where mio.noticia_id = n.id and mio.autor_id = yo.id))
      and m.creado_en > now() - interval '30 days'
      and m.creado_en > greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = 'noticia' and v.ref = n.id), '-infinity'))
    group by n.id, n.titulo
  )
  select * from (
    select * from club
    union all select * from salidas
    union all select * from noticias
    union all select * from comentarios
  ) todo
  -- Solo de los clubes de uno (las noticias públicas las lee cualquiera, pero no son avisos para quien es de fuera).
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc
$$;

-- ---------------------------------------------------------------------------------------------
-- Encuestas
-- ---------------------------------------------------------------------------------------------
create function private.encuestas_sin_trampa()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.pregunta <> old.pregunta or new.varias <> old.varias)
     and exists (select 1 from public.encuesta_votos v where v.encuesta_id = old.id) then
    raise exception 'La pregunta no se cambia cuando ya hay votos: crea otra encuesta.' using hint = 'JAU104';
  end if;
  return new;
end
$$;
create trigger a1_sin_trampa before update on public.encuestas
  for each row execute function private.encuestas_sin_trampa();

drop policy "la cierra quien la creó o la junta" on public.encuestas;
create policy "la cierra quien la creó o la junta" on public.encuestas for update to authenticated
  using (private.puede('privado.ver', club_id) and (creada_por = (select auth.uid()) or private.puede('socios.gestionar', club_id)));
drop policy "la borra quien la creó o la junta" on public.encuestas;
create policy "la borra quien la creó o la junta" on public.encuestas for delete to authenticated
  using (private.puede('privado.ver', club_id) and (creada_por = (select auth.uid()) or private.puede('socios.gestionar', club_id)));

-- ---------------------------------------------------------------------------------------------
-- La manada, más ligera
-- ---------------------------------------------------------------------------------------------
create or replace function public.manada(p_club uuid, p_anio int default null)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  puntos int, rutas int, km int, organizadas int, fotos int, motos_del_dia int, madrugadas int, meses text[],
  km_puntos int, organizar_puntos int, retos int, puntuales int, traidos int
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
  -- Cuántos fueron a cada salida, contado una vez (antes eran dos subconsultas por salida).
  por_salida as (
    select f.salida_id, count(*) as van, bool_or(f.usuario_id = c.creado_por) as fue_quien_organiza
    from fueron f join celebradas c on c.id = f.salida_id
    group by f.salida_id
  ),
  organizo as (
    select c.creado_por as usuario_id, count(*)::int as n,
           sum(150 + least(10 * (ps.van - case when ps.fue_quien_organiza then 1 else 0 end), 100))::int as puntos
    from celebradas c join por_salida ps on ps.salida_id = c.id
    where c.creado_por is not null and ps.van >= 2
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
    where l.llegado_en <= c.fecha
    group by l.usuario_id
  ),
  -- Los fichajes cuentan en la clasificación de siempre; en la de una temporada, no (no tienen fecha propia).
  traidos as (
    select t.usuario_id, t.n from private.traidos(p_club) t where p_anio is null
  )
  select p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo,
         (coalesce(a.rutas, 0) * 100 + coalesce(a.km_puntos, 0) + coalesce(o.puntos, 0) + coalesce(f.n, 0) * 10
          + coalesce(mo.n, 0) * 50 + coalesce(r.n, 0) * 75 + coalesce(pu.n, 0) * 25 + coalesce(tr.n, 0) * 200)::int,
         coalesce(a.rutas, 0), coalesce(a.km, 0), coalesce(o.n, 0), coalesce(f.n, 0), coalesce(mo.n, 0), coalesce(a.madrugadas, 0),
         coalesce(a.meses, '{}'), coalesce(a.km_puntos, 0), coalesce(o.puntos, 0), coalesce(r.n, 0), coalesce(pu.n, 0), coalesce(tr.n, 0)
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  left join asistencia a on a.usuario_id = m.usuario_id
  left join organizo o on o.usuario_id = m.usuario_id
  left join fotos f on f.usuario_id = m.usuario_id
  left join motos mo on mo.usuario_id = m.usuario_id
  left join retos r on r.usuario_id = m.usuario_id
  left join puntuales pu on pu.usuario_id = m.usuario_id
  left join traidos tr on tr.usuario_id = m.usuario_id
  where m.club_id = p_club and m.activo and private.puede('privado.ver', p_club)
  order by 6 desc, coalesce(p.mote, p.nombre)
$$;
