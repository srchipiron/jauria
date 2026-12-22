-- Repaso de auditoría (22/12/2026). Arregla y acelera sin cambiar ninguna pantalla:
-- 1. Permisos, avisos y Ranking, en plpgsql: Postgres guarda el plan y no lo rehace en cada consulta (de 5 a 10 veces menos).
-- 2. Una cuenta se puede borrar aunque haya subido fotos, papeles, comercios, apuntes o actas del club.
-- 3. El podio del año se cierra el 15 de enero, cuando ya no se puede pasar lista de las salidas de diciembre.
-- 4. Las plazas cuentan a todos (socios, inscritos y otros clubes) y se piden de uno en uno.
-- 5. Quien sale del club deja sus permisos sueltos y su llave. 6. Las cuentas conservan lo pagado por cuentas borradas.
-- 7. Arreglos pequeños: direcciones reservadas, listas de espera pasadas, topes con candado y desempates.


-- 1. Permisos

create or replace function private.falta_el_codigo() returns boolean language plpgsql stable security definer set search_path to '' as $$
begin
  if (select auth.uid()) is null or coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' then return false; end if;
  return exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified')
     and not private.entro_con_google();
end $$;
create or replace function private.puede(p_permiso text, p_club uuid) returns boolean language plpgsql stable security definer set search_path to '' as $$
begin
  if p_permiso <> 'salidas.apuntarse' and private.es_admin() then
    if exists (select 1 from public.clubes c where c.id = p_club) then return true; end if;
  end if;
  return coalesce((
    select coalesce(pm.concedido, exists (select 1 from public.permisos_rol pr where pr.club_id = m.club_id and pr.rol = m.rol and pr.permiso = p_permiso))
    from public.miembros m join public.clubes c on c.id = m.club_id
    left join public.permisos_miembro pm on pm.club_id = m.club_id and pm.usuario_id = m.usuario_id and pm.permiso = p_permiso
    where m.usuario_id = (select auth.uid()) and m.club_id = p_club and m.activo and c.activo), false);
end $$;
create or replace function private.clubes_con(p_permiso text) returns uuid[] language plpgsql stable security definer set search_path to '' as $$
begin
  if private.falta_el_codigo() then return '{}'; end if;
  if p_permiso <> 'salidas.apuntarse' and private.es_admin() then
    return coalesce((select array_agg(c.id) from public.clubes c), '{}');
  end if;
  return coalesce((
    select array_agg(m.club_id)
    from public.miembros m join public.clubes c on c.id = m.club_id
    left join public.permisos_miembro pm on pm.club_id = m.club_id and pm.usuario_id = m.usuario_id and pm.permiso = p_permiso
    where m.usuario_id = (select auth.uid()) and m.activo and c.activo
      and coalesce(pm.concedido, exists (select 1 from public.permisos_rol pr where pr.club_id = m.club_id and pr.rol = m.rol and pr.permiso = p_permiso))), '{}');
end $$;


-- Los avisos de la campana

create or replace function public.mis_avisos(p_club uuid)
 RETURNS TABLE(tipo text, ref uuid, titulo text, cuantos integer, ultimo timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
as $function$
#variable_conflict use_column
begin
  return query
  with yo as (
    select (select auth.uid()) as id
  ),
  pref as (
    select coalesce(p.chat_general, true) as chat_general, coalesce(p.chat_junta, true) as chat_junta,
           coalesce(p.chat_salidas, true) as chat_salidas, coalesce(p.noticias, true) as noticias,
           coalesce(p.comentarios, true) as comentarios, coalesce(p.sede, true) as sede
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
  ),
  nuevas as (
    select 'salida_nueva'::text, s.id, s.titulo, 1, s.creado_en
    from public.salidas s, yo, base
    where s.club_id = p_club and s.estado = 'programada' and s.fecha > now()
      and s.creado_en > base.desde and s.creado_por is distinct from yo.id
      and not exists (select 1 from vistos v where v.canal = 'salida' and v.ref = s.id)
      and not exists (select 1 from public.asistencias a where a.salida_id = s.id and a.usuario_id = yo.id)
      -- A quien no puede apuntarse desde la app (el simpatizante) no se le invita a apuntarse.
      and private.puede('salidas.apuntarse', p_club)
  ),
  -- La salida a la que vas ha cambiado de día, de hora o de punto de encuentro, o vuelve a hacerse tras cancelarla.
  cambiadas as (
    select 'cambiada'::text, s.id, s.titulo, 1, s.cambiada_en
    from public.salidas s join public.asistencias a on a.salida_id = s.id, yo
    where s.club_id = p_club and a.usuario_id = yo.id and s.estado = 'programada' and s.fecha > now()
      and s.cambiada_en is not null and s.cambiada_por is distinct from yo.id
      and s.cambiada_en > coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity')
  ),
  canceladas as (
    select 'cancelada'::text, s.id, s.titulo, 1, s.cancelada_en
    from public.salidas s join public.asistencias a on a.salida_id = s.id, yo
    where s.club_id = p_club and a.usuario_id = yo.id and s.estado = 'cancelada'
      and s.cancelada_en > now() - interval '30 days'
      and s.cancelada_en > coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity')
  ),
  -- Para quien lleva la gente: lo nuevo desde la última vez que abrió el panel.
  gente_vista as (
    select greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = 'gente' and v.ref = p_club), '-infinity')) as desde
    from base
  ),
  solicitudes as (
    select 'solicitud'::text, p_club, 'Quieren unirse'::text, count(*)::int, max(s.creado_en)
    from public.solicitudes s, gente_vista g
    where s.club_id = p_club and s.estado = 'pendiente' and private.puede('socios.gestionar', p_club)
      and s.creado_en > g.desde
    having count(*) > 0
  ),
  altas as (
    select 'altas'::text, p_club, 'Gente nueva'::text, count(*)::int, max(m.alta_en)
    from public.miembros m, gente_vista g, yo
    where m.club_id = p_club and m.activo and m.usuario_id <> yo.id and private.puede('socios.gestionar', p_club)
      and m.alta_en > g.desde
    having count(*) > 0
  ),
  -- Me han hecho socio (era simpatizante o aspirante) en los últimos 30 días y aún no he abierto el inicio.
  socio as (
    select 'socio'::text, p_club, 'Ya eres de pleno derecho'::text, 1, m.pasa_a_socio_en
    from public.miembros m, yo
    where m.club_id = p_club and m.usuario_id = yo.id and m.activo
      and m.rol not in ('simpatizante', 'aspirante')
      and m.pasa_a_socio_en > now() - interval '30 days'
      and m.pasa_a_socio_en > coalesce((select v.visto_en from vistos v where v.canal = 'socio' and v.ref = p_club), '-infinity')
  ),
  -- La salida que llevo y hay que abrir, en menos de 36 horas y aún sin el punto en el mapa: sin él no se puede
  -- abrir y se cancela sola. Se va en cuanto se pone el punto (no hace falta marcarlo como visto).
  sin_punto as (
    select 'sin_punto'::text, s.id, s.titulo, 1, s.fecha - interval '36 hours'
    from public.salidas s, yo
    where s.club_id = p_club and s.creado_por = yo.id and s.estado = 'programada' and s.abrir_obligatorio
      and s.encuentro_lat is null and s.fecha > now() and s.fecha < now() + interval '36 hours'
  ),
  -- Salidas en las que espero y en las que ha quedado sitio después de la última vez que abrí la salida.
  huecos as (
    select 'hueco'::text, s.id, s.titulo, 1, e.hueco_en
    from public.salida_espera e join public.salidas s on s.id = e.salida_id, yo
    where e.usuario_id = yo.id and s.club_id = p_club and s.estado = 'programada' and s.fecha > now()
      and e.hueco_en is not null
      and not private.salida_completa(s.id)
      and e.hueco_en > coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity')
  ),
  -- La sede se ha abierto (la abrió otro) y aún no he mirado la sede desde entonces. Se va al cerrarse.
  sede as (
    select 'sede'::text, p_club, 'Sede abierta'::text, 1, a.abierta_en
    from public.sede_aperturas a join public.clubes c on c.id = a.club_id, yo, pref
    where a.club_id = p_club and a.cerrada_en is null and a.hasta > now() and c.sede_activa and pref.sede
      and a.abierta_por is distinct from yo.id and private.puede('privado.ver', p_club)
      and a.abierta_en > coalesce((select v.visto_en from vistos v where v.canal = 'sede' and v.ref = p_club), '-infinity')
  ),
  -- Me han apuntado una falta (quita puntos del carné) y aún no he mirado «Normas».
  faltas as (
    select 'falta'::text, p_club, 'Te han apuntado una falta'::text, count(*)::int, max(f.puesta_en)
    from public.faltas f join public.clubes c on c.id = f.club_id, yo
    where f.club_id = p_club and f.usuario_id = yo.id and c.normas_activas and f.puesta_en > now() - interval '30 days'
      and f.puesta_en > coalesce((select v.visto_en from vistos v where v.canal = 'normas' and v.ref = p_club), '-infinity')
    having count(*) > 0
  ),
  -- Hay normas que no he leído (nunca o desde que la junta las cambió).
  normas_nuevas as (
    select 'normas'::text, p_club, 'Normas del club'::text, 1, c.normas_cambiadas_en
    from public.clubes c, yo
    where c.id = p_club and c.normas_activas and c.normas_cambiadas_en is not null and private.puede('privado.ver', p_club)
      and exists (select 1 from public.normas n where n.club_id = p_club)
      and c.normas_cambiadas_en > coalesce((select a.aceptadas_en from public.normas_aceptadas a
                                            where a.club_id = p_club and a.usuario_id = yo.id), '-infinity')
  ),
  -- Para la junta: alguien ha dado su versión de una falta.
  versiones as (
    select 'version'::text, p_club, 'Versión de una falta'::text, count(*)::int, max(f.version_en)
    from public.faltas f join public.clubes c on c.id = f.club_id, yo
    where f.club_id = p_club and c.normas_activas and private.puede('socios.gestionar', p_club)
      and f.usuario_id <> yo.id and f.version_en > now() - interval '30 days'
      and f.version_en > coalesce((select v.visto_en from vistos v where v.canal = 'normas' and v.ref = p_club), '-infinity')
    having count(*) > 0
  ),
  -- El buzón (mensajes nuevos para quien lo lee; respuestas para quien escribió): aparte, porque mira el autor.
  buzon as (
    select * from private.avisos_del_buzon(p_club)
  )
  select * from (
    select * from club
    union all select * from nuevas
    union all select * from canceladas
    union all select * from cambiadas
    union all select * from salidas
    union all select * from noticias
    union all select * from comentarios
    union all select * from solicitudes
    union all select * from altas
    union all select * from huecos
    union all select * from socio
    union all select * from sin_punto
    union all select * from sede
    union all select * from faltas
    union all select * from normas_nuevas
    union all select * from versiones
    union all select * from buzon
  ) todo
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc;
end
$function$;


-- Ranking. Dos salidas a la misma hora: cuenta siempre la misma (aquí, en `puntos_de`, retos, logros y resumen).

create or replace function public.manada(p_club uuid, p_anio integer DEFAULT NULL::integer)
 RETURNS TABLE(usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo tipo_moto, puntos integer, rutas integer, km integer, organizadas integer, fotos integer, motos_del_dia integer, madrugadas integer, meses text[], km_puntos integer, organizar_puntos integer, retos integer, puntuales integer, traidos integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
as $function$
#variable_conflict use_column
begin
  return query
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
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha, c.id) as n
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
  order by 6 desc, coalesce(p.mote, p.nombre);
end
$function$;

create or replace function private.puntos_de(p_club uuid, p_usuario uuid, p_limite integer)
 RETURNS TABLE(fecha timestamp with time zone, concepto text, detalle text, puntos integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha, c.id) as n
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
$function$;

create or replace function private.progreso_retos(p_club uuid, p_usuario uuid DEFAULT NULL::uuid)
 RETURNS TABLE(usuario_id uuid, mes text, orden integer, codigo text, titulo text, meta integer, n integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with celebradas as (
    select s.id, to_char(s.fecha at time zone 'Europe/Madrid', 'YYYY-MM') as mes,
           extract(hour from s.fecha at time zone 'Europe/Madrid') as hora, coalesce(s.ruta_km, 0) as km, s.oficial, s.fecha
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
  ),
  fueron as (
    select x.usuario_id, x.mes, x.hora, x.km, x.oficial from (
      select a.usuario_id, c.mes, c.hora, c.km, c.oficial,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha, c.id) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id
      where a.fue is not false and (p_usuario is null or a.usuario_id = p_usuario)
    ) x where x.n = 1
  ),
  actividad as (
    select f.usuario_id, f.mes, 'dos_salidas' as codigo, count(*)::int as n from fueron f group by 1, 2
    union all
    select f.usuario_id, f.mes, 'madrugar', (count(*) filter (where f.hora < 9))::int from fueron f group by 1, 2
    union all
    select f.usuario_id, f.mes, 'larga', (count(*) filter (where f.km >= 150 and f.oficial))::int from fueron f group by 1, 2
    union all
    select g.autor_id, to_char(g.creada_en at time zone 'Europe/Madrid', 'YYYY-MM'), 'fotos', count(*)::int
    from public.salida_fotos g join celebradas c on c.id = g.salida_id
    join public.asistencias a on a.salida_id = g.salida_id and a.usuario_id = g.autor_id and a.fue is not false
    where p_usuario is null or g.autor_id = p_usuario
    group by 1, 2
    union all
    select v.votante_id, to_char(v.votado_en at time zone 'Europe/Madrid', 'YYYY-MM'), 'votar', count(*)::int
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    join public.asistencias a on a.salida_id = v.salida_id and a.usuario_id = v.votante_id and a.fue is not false
    join public.asistencias b on b.salida_id = v.salida_id and b.usuario_id = v.elegido_id and b.fue is not false
    where p_usuario is null or v.votante_id = p_usuario
    group by 1, 2
  ),
  meses as (select distinct a.usuario_id, a.mes from actividad a)
  select m.usuario_id, m.mes, r.orden, r.codigo, r.titulo, r.meta, coalesce(sum(a.n), 0)::int
  from meses m
  cross join lateral private.retos_del_mes(m.mes) r
  left join actividad a on a.usuario_id = m.usuario_id and a.mes = m.mes and a.codigo = r.codigo
  group by m.usuario_id, m.mes, r.orden, r.codigo, r.titulo, r.meta
$function$;

create or replace function public.logros_del_club(p_club uuid)
 RETURNS TABLE(usuario_id uuid, nocturnas integer, ruta_max integer, estaciones integer, faltas integer, primeros integer, gran_manada integer, vueltas integer, motos integer, orden_alta integer, alta_en timestamp with time zone, campeon integer[], podios integer[], fichajes integer[], lider boolean, rey_km boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with celebradas as (
    select s.id, s.fecha, coalesce(s.ruta_km, 0) as km, s.oficial
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
  ),
  fueron as (
    select x.usuario_id, x.salida_id, x.fecha, x.km, x.oficial from (
      select a.usuario_id, c.id as salida_id, c.fecha, c.km, c.oficial,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha, c.id) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id
      where a.fue is not false
    ) x where x.n = 1
  ),
  por_salida as (select f.salida_id, count(*) as van from fueron f group by f.salida_id),
  base as (
    select f.usuario_id,
           (count(*) filter (where extract(hour from f.fecha at time zone 'Europe/Madrid') >= 20))::int as nocturnas,
           coalesce(max(case when f.oficial then f.km end), 0)::int as ruta_max,
           (count(*) filter (where ps.van >= 10))::int as gran_manada
    from fueron f join por_salida ps on ps.salida_id = f.salida_id
    group by f.usuario_id
  ),
  estaciones as (
    select y.usuario_id, max(y.n)::int as n from (
      select f.usuario_id, extract(year from f.fecha at time zone 'Europe/Madrid') as anio,
             count(distinct case
               when extract(month from f.fecha at time zone 'Europe/Madrid') in (12, 1, 2) then 1
               when extract(month from f.fecha at time zone 'Europe/Madrid') in (3, 4, 5) then 2
               when extract(month from f.fecha at time zone 'Europe/Madrid') in (6, 7, 8) then 3
               else 4 end) as n
      from fueron f group by 1, 2
    ) y group by y.usuario_id
  ),
  faltas as (
    select a.usuario_id, count(*)::int as n
    from public.asistencias a join celebradas c on c.id = a.salida_id
    where a.fue is false
    group by a.usuario_id
  ),
  -- El primero en llegar a cada salida (de quienes fueron); si dos llegan en el mismo instante, ninguno.
  llegadas as (
    select l.salida_id, l.usuario_id, l.llegado_en,
           rank() over (partition by l.salida_id order by l.llegado_en) as r,
           count(*) over (partition by l.salida_id, l.llegado_en) as iguales
    from public.llegadas l
    join celebradas c on c.id = l.salida_id
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
  ),
  primeros as (
    select l.usuario_id, count(*)::int as n from llegadas l where l.r = 1 and l.iguales = 1 group by l.usuario_id
  ),
  vueltas as (
    select v.usuario_id, count(*)::int as n
    from public.vueltas v join fueron f on f.salida_id = v.salida_id and f.usuario_id = v.usuario_id
    group by v.usuario_id
  ),
  motos as (
    select mo.usuario_id, count(*)::int as n from public.motos mo
    where mo.usuario_id in (select mi.usuario_id from public.miembros mi where mi.club_id = p_club and mi.activo)
    group by mo.usuario_id
  ),
  -- En qué puesto entró cada uno (cuentan también quienes ya se fueron: el puesto es de cuando entró).
  orden as (
    select mi.usuario_id, (row_number() over (order by mi.alta_en, mi.usuario_id))::int as n
    from public.miembros mi where mi.club_id = p_club
  ),
  palmares as (
    select pa.usuario_id,
           array_agg(pa.anio order by pa.anio) filter (where pa.puesto = 1) as campeon,
           array_agg(pa.anio order by pa.anio) filter (where pa.puesto between 1 and 3) as podios,
           array_agg(pa.anio order by pa.anio) filter (where pa.puesto = 0) as fichajes
    from public.palmares pa where pa.club_id = p_club and pa.usuario_id is not null
    group by pa.usuario_id
  ),
  temporada as (select t.usuario_id, t.puntos, t.km from public.manada(p_club, extract(year from now() at time zone 'Europe/Madrid')::int) t),
  lider as (
    select t.usuario_id from temporada t
    where t.puntos > 0 and t.puntos = (select max(t2.puntos) from temporada t2)
      and (select count(*) from temporada t3 where t3.puntos = t.puntos) = 1
  ),
  rey as (
    select t.usuario_id from temporada t
    where t.km > 0 and t.km = (select max(t2.km) from temporada t2)
      and (select count(*) from temporada t3 where t3.km = t.km) = 1
  )
  select m.usuario_id,
         coalesce(b.nocturnas, 0), coalesce(b.ruta_max, 0), coalesce(e.n, 0), coalesce(fa.n, 0), coalesce(pr.n, 0),
         coalesce(b.gran_manada, 0), coalesce(v.n, 0), coalesce(mo.n, 0), o.n, m.alta_en,
         coalesce(pa.campeon, '{}'), coalesce(pa.podios, '{}'), coalesce(pa.fichajes, '{}'),
         exists (select 1 from lider l where l.usuario_id = m.usuario_id),
         exists (select 1 from rey r where r.usuario_id = m.usuario_id)
  from public.miembros m
  join orden o on o.usuario_id = m.usuario_id
  left join base b on b.usuario_id = m.usuario_id
  left join estaciones e on e.usuario_id = m.usuario_id
  left join faltas fa on fa.usuario_id = m.usuario_id
  left join primeros pr on pr.usuario_id = m.usuario_id
  left join vueltas v on v.usuario_id = m.usuario_id
  left join motos mo on mo.usuario_id = m.usuario_id
  left join palmares pa on pa.usuario_id = m.usuario_id
  where m.club_id = p_club and m.activo and m.rol <> 'simpatizante' and private.puede('privado.ver', p_club)
$function$;


-- 2. Borrar una cuenta

create function private.se_borra_la_cuenta(p_antes uuid, p_ahora uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_antes is not null and p_ahora is null and not exists (select 1 from auth.users u where u.id = p_antes)
$$;
revoke all on function private.se_borra_la_cuenta(uuid, uuid) from public;
grant execute on function private.se_borra_la_cuenta(uuid, uuid) to authenticated, service_role;

create or replace function private.imagenes_reglas()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- Al borrarse la cuenta de quien lo hizo, la clave ajena lo deja sin nombre: eso pasa, y nada más cambia.
  if tg_op = 'UPDATE' and private.se_borra_la_cuenta(old.creada_por, new.creada_por) then
    new := old;
    new.creada_por := null;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    raise exception 'Una imagen guardada no se cambia: se borra y se sube otra.' using hint = 'JAU053';
  end if;
  if (select auth.uid()) is not null then
    new.creada_por := (select auth.uid());
  end if;
  new.creada_en := now();
  return new;
end
$function$;

create or replace function private.documentos_reglas()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- Al borrarse la cuenta de quien lo hizo, la clave ajena lo deja sin nombre: eso pasa, y nada más cambia.
  if tg_op = 'UPDATE' and private.se_borra_la_cuenta(old.subido_por, new.subido_por) then
    new := old;
    new.subido_por := null;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    -- Del fichero no se cambia nada: se quita el documento y se sube otro.
    new.ruta := old.ruta;
    new.nombre_fichero := old.nombre_fichero;
    new.tipo := old.tipo;
    new.bytes := old.bytes;
    new.subido_por := old.subido_por;
    new.subido_en := old.subido_en;
    return new;
  end if;
  if new.ruta not like new.club_id::text || '/d.%' then
    raise exception 'El fichero tiene que estar en la carpeta de este club.' using hint = 'JAU056';
  end if;
  perform pg_advisory_xact_lock(hashtext('documentos:' || new.club_id::text));
  if (select count(*) from public.documentos d where d.club_id = new.club_id) >= 60 then
    raise exception 'Como mucho 60 documentos por club. Quita alguno antiguo.' using hint = 'JAU055';
  end if;
  return new;
end
$function$;

create or replace function private.comercios_reglas()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- Al borrarse la cuenta de quien lo hizo, la clave ajena lo deja sin nombre: eso pasa, y nada más cambia.
  if tg_op = 'UPDATE' and private.se_borra_la_cuenta(old.creado_por, new.creado_por) then
    new := old;
    new.creado_por := null;
    return new;
  end if;
  if tg_op = 'UPDATE' and new.club_id <> old.club_id then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  if new.logo_ruta is not null and split_part(new.logo_ruta, '/', 1) <> new.club_id::text then
    raise exception 'Las imágenes tienen que ser de este club.' using hint = 'JAU050';
  end if;
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('comercios:' || new.club_id::text));
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.comercios c where c.club_id = new.club_id) >= 40 then
    raise exception 'Como mucho 40 comercios por club.' using hint = 'JAU054';
  end if;
  if tg_op = 'UPDATE' then
    new.creado_por := old.creado_por;
    new.creado_en := old.creado_en;
  end if;
  return new;
end
$function$;

create or replace function private.movimientos_reglas()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- Al borrarse la cuenta de quien lo hizo, la clave ajena lo deja sin nombre: eso pasa, y nada más cambia.
  if tg_op = 'UPDATE' and private.se_borra_la_cuenta(old.anotado_por, new.anotado_por) then
    new := old;
    new.anotado_por := null;
    return new;
  end if;
  if coalesce(current_setting('jauria.cuentas_solas', true), '') = 'si' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    -- Al borrar el club se va todo.
    if old.origen <> 'a_mano' and exists (select 1 from public.clubes c where c.id = old.club_id) then
      raise exception 'Los cobros de cuotas e inscripciones se apuntan solos: se cambian desmarcando el pago.' using hint = 'JAU121';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    if old.origen <> 'a_mano' then
      raise exception 'Los cobros de cuotas e inscripciones se apuntan solos: se cambian desmarcando el pago.' using hint = 'JAU121';
    end if;
    if new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    new.origen := old.origen;
    new.origen_id := old.origen_id;
    new.anotado_por := old.anotado_por;
    new.anotado_en := old.anotado_en;
  else
    if new.origen <> 'a_mano' then
      raise exception 'Los cobros de cuotas e inscripciones se apuntan solos: se cambian desmarcando el pago.' using hint = 'JAU121';
    end if;
    new.anotado_por := (select auth.uid());
    new.anotado_en := now();
    if (select count(*) from public.movimientos m
        where m.club_id = new.club_id and m.fecha >= date_trunc('year', new.fecha)::date
          and m.fecha < (date_trunc('year', new.fecha) + interval '1 year')::date) >= 3000 then
      raise exception 'Como mucho 3.000 apuntes al año por club.' using hint = 'JAU123';
    end if;
  end if;
  if new.justificante_ruta is not null and new.justificante_ruta not like new.club_id::text || '/j.%' then
    raise exception 'El justificante tiene que estar en la carpeta de este club.' using hint = 'JAU122';
  end if;
  return new;
end
$function$;

create or replace function private.actas_reglas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Al borrarse la cuenta de quien lo hizo, la clave ajena lo deja sin nombre: eso pasa, y nada más cambia.
  if tg_op = 'UPDATE' and private.se_borra_la_cuenta(old.creada_por, new.creada_por) then
    new := old;
    new.creada_por := null;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.aprobada and exists (select 1 from public.clubes c where c.id = old.club_id) then
      raise exception 'Un acta aprobada no se cambia ni se borra: si hay algo que corregir, se hace en la siguiente.' using hint = 'JAU127';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    if old.aprobada then
      raise exception 'Un acta aprobada no se cambia ni se borra: si hay algo que corregir, se hace en la siguiente.' using hint = 'JAU127';
    end if;
    if new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    new.numero := old.numero;
    new.creada_por := old.creada_por;
    new.creada_en := old.creada_en;
  else
    perform pg_advisory_xact_lock(hashtext('actas:' || new.club_id::text));
    if (select count(*) from public.actas a where a.club_id = new.club_id) >= 500 then
      raise exception 'Como mucho 500 actas por club.' using hint = 'JAU128';
    end if;
    new.numero := coalesce((select max(a.numero) from public.actas a where a.club_id = new.club_id), 0) + 1;
    new.creada_por := (select auth.uid());
    new.creada_en := now();
  end if;
  new.aprobada_en := case when new.aprobada then now() end;
  new.cambiada_en := now();
  return new;
end
$function$;


-- 3. El palmarés

create or replace function public.palmares_del_club(p_club uuid)
 RETURNS TABLE(anio integer, puesto smallint, usuario_id uuid, nombre text, mote text, foto_ruta text, puntos integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  v_hoy int := extract(year from now() at time zone 'Europe/Madrid')::int;
  v_desde int;
  v_anio int;
  v_nueva int;
begin
  if not private.puede('privado.ver', p_club) then
    return;
  end if;
  select extract(year from min(s.fecha) at time zone 'Europe/Madrid')::int into v_desde
  from public.salidas s where s.club_id = p_club and s.fecha < now();

  -- Las temporadas cerradas que aún no están guardadas se guardan ahora, con los puntos de este momento.
  if v_desde is not null then
    for v_anio in greatest(v_desde, v_hoy - 10) .. v_hoy - 1 loop
      -- La lista de una salida se puede pasar 14 días: hasta el 15 de enero el año anterior aún puede cambiar.
      continue when now() < make_timestamptz(v_anio + 1, 1, 15, 0, 0, 0, 'Europe/Madrid');
      insert into public.palmares_temporadas (club_id, anio) values (p_club, v_anio) on conflict do nothing;
      get diagnostics v_nueva = row_count;
      continue when v_nueva = 0;
      insert into public.palmares (club_id, anio, puesto, usuario_id, puntos)
      select p_club, v_anio, x.n, x.usuario_id, x.puntos
      from (select m.usuario_id, m.puntos, row_number() over (order by m.puntos desc, coalesce(m.mote, m.nombre)) as n
            from public.manada(p_club, v_anio) m where m.puntos > 0) x
      where x.n <= 3;
      insert into public.palmares (club_id, anio, puesto, usuario_id, puntos)
      select p_club, v_anio, 0, m.usuario_id, m.puntos
      from public.manada(p_club, v_anio) m
      join public.miembros mi on mi.club_id = p_club and mi.usuario_id = m.usuario_id
      where m.puntos > 0
        and extract(year from mi.alta_en at time zone 'Europe/Madrid') = v_anio
        and not exists (select 1 from public.palmares pa where pa.club_id = p_club and pa.anio = v_anio and pa.usuario_id = m.usuario_id)
      order by m.puntos desc
      limit 1;
    end loop;
  end if;

  -- Las cinco últimas. De quien ya no es del club sale el nombre, pero no la foto.
  return query
  select pa.anio, pa.puesto, pa.usuario_id, p.nombre, p.mote,
         case when exists (select 1 from public.miembros mi where mi.club_id = p_club and mi.usuario_id = pa.usuario_id and mi.activo) then p.foto_ruta end,
         pa.puntos
  from public.palmares pa
  left join public.perfiles p on p.id = pa.usuario_id
  where pa.club_id = p_club and pa.anio >= v_hoy - 5
  order by pa.anio desc, case when pa.puesto = 0 then 9 else pa.puesto end;
end
$function$;


-- 4. Las plazas

create or replace function private.asistencias_reglas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_salida public.salidas;
  v_tipo public.tipo_moto;
  v_lista boolean := coalesce(current_setting('jauria.lista', true), '') = 'si';
begin
  if tg_op = 'UPDATE' then
    if new.salida_id <> old.salida_id or new.usuario_id <> old.usuario_id or new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    select * into v_salida from public.salidas s where s.id = old.salida_id for update;
    -- (Quitar de la lista a quien se añadió por error lo hace `quitar_de_la_lista`, con la marca `jauria.lista`.)
    if v_salida.id is not null and v_salida.fecha < now() and (select auth.uid()) is not null and not v_lista then
      raise exception 'La salida ya ha pasado: la lista no se toca.' using hint = 'JAU022';
    end if;
    -- Quien se borra deja de contar como llegado.
    delete from public.llegadas l where l.salida_id = old.salida_id and l.usuario_id = old.usuario_id;
    return old;
  end if;

  select * into v_salida from public.salidas s where s.id = new.salida_id for update;
  if v_salida.id is null then
    return new;
  end if;
  new.club_id := v_salida.club_id;
  -- Al pasar lista se añade a quien vino sin apuntarse: ahí no valen las reglas de apuntarse.
  if v_lista then
    return new;
  end if;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha < now() then
    raise exception 'La salida ya ha pasado.' using hint = 'JAU022';
  end if;
  if v_salida.plazas is not null and private.plazas_ocupadas(new.salida_id) >= v_salida.plazas
     -- (Quien ya tiene su sitio por la inscripción no ocupa otro.)
     and not exists (select 1 from public.inscripciones i where i.salida_id = new.salida_id and i.usuario_id = new.usuario_id) then
    raise exception 'No quedan plazas en esta salida.' using hint = 'JAU020';
  end if;
  -- Quien la crea la abre: va siempre, sea cual sea su moto.
  if cardinality(v_salida.tipos_moto) > 0 and (select auth.uid()) is not null
     and new.usuario_id is distinct from v_salida.creado_por then
    -- Vale cualquiera de sus motos, no solo la principal.
    if not exists (select 1 from public.motos mo where mo.usuario_id = new.usuario_id and mo.tipo is not null) then
      raise exception 'Esta salida es solo para ciertos tipos de moto. Pon el tipo de la tuya en tu perfil.' using hint = 'JAU025';
    end if;
    if not exists (select 1 from public.motos mo where mo.usuario_id = new.usuario_id and mo.tipo = any (v_salida.tipos_moto)) then
      raise exception 'Esta salida es solo para ciertos tipos de moto y ninguna de las tuyas está entre ellos.' using hint = 'JAU025';
    end if;
  end if;
  return new;
end
$function$;

create or replace function private.salida_completa(p_salida uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when s.inscripcion then
      (s.inscripcion_plazas is not null
         and coalesce((select sum(1 + i.acompanantes) from public.inscripciones i where i.salida_id = s.id), 0) >= s.inscripcion_plazas)
      or (s.plazas is not null and private.plazas_ocupadas(s.id) >= s.plazas)
    else s.plazas is not null and private.plazas_ocupadas(s.id) >= s.plazas
  end
  from public.salidas s where s.id = p_salida
$function$;

create or replace function public.ir_de_visita(p_club uuid, p_salida uuid, p_voy boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_yo uuid := (select auth.uid());
  v_s public.salidas;
  v_id uuid;
begin
  if v_yo is null or not private.puede('salidas.apuntarse', p_club)
     or not exists (select 1 from private.salida_clubes x where x.salida_id = p_salida and x.club_id = p_club and x.estado = 'acepta') then
    raise exception 'Esa salida no está abierta a tu club.' using hint = 'JAU131';
  end if;
  select * into v_s from public.salidas s where s.id = p_salida for update;
  if not p_voy then
    delete from public.inscripciones i using private.visitas v
    where v.inscripcion_id = i.id and v.salida_id = p_salida and i.usuario_id = v_yo and not i.pagada;
    return;
  end if;
  if v_s.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_s.fecha < now() then
    raise exception 'La salida ya ha pasado.' using hint = 'JAU022';
  end if;
  if exists (select 1 from public.inscripciones i where i.salida_id = p_salida and i.usuario_id = v_yo) then
    return;
  end if;
  if (v_s.plazas is not null and private.plazas_ocupadas(p_salida) >= v_s.plazas)
     or (v_s.inscripcion and v_s.inscripcion_plazas is not null
         and coalesce((select sum(1 + i.acompanantes) from public.inscripciones i where i.salida_id = p_salida), 0) >= v_s.inscripcion_plazas) then
    raise exception 'No quedan plazas en esta salida.' using hint = 'JAU020';
  end if;
  insert into public.inscripciones (salida_id, club_id, usuario_id, nombre, club_de_origen, moto)
  select p_salida, v_s.club_id, v_yo, p.nombre, c.nombre,
         (select m.nombre from public.motos m where m.usuario_id = v_yo order by m.principal desc, m.creado_en limit 1)
  from public.perfiles p, public.clubes c
  where p.id = v_yo and c.id = p_club
  returning id into v_id;
  insert into private.visitas (inscripcion_id, salida_id, club_id) values (v_id, p_salida, p_club);
end
$function$;

create or replace function private.asistencias_hueco()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.salida_espera e set hueco_en = now() where e.salida_id = old.salida_id
    and exists (select 1 from public.salidas s where s.id = e.salida_id and s.estado = 'programada' and s.fecha > now());
  return null;
end
$function$;

create or replace function private.inscripciones_hueco()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'DELETE' then
    update public.salida_espera e set hueco_en = now() where e.salida_id = old.salida_id
    and exists (select 1 from public.salidas s where s.id = e.salida_id and s.estado = 'programada' and s.fecha > now());
  elsif new.usuario_id is not null then
    delete from public.salida_espera e where e.salida_id = new.salida_id and e.usuario_id = new.usuario_id;
  end if;
  return null;
end
$function$;


-- 5. Quien sale del club

create or replace function private.miembros_tras_baja()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (old.activo and not new.activo) or (new.rol = 'simpatizante' and old.rol <> 'simpatizante') then
    delete from public.asistencias a using public.salidas s
     where a.salida_id = s.id and s.club_id = new.club_id and a.usuario_id = new.usuario_id and s.fecha > now();
    delete from public.salida_interesados i using public.salidas s
     where i.salida_id = s.id and s.club_id = new.club_id and i.usuario_id = new.usuario_id and s.fecha > now();
  end if;
  if old.activo and not new.activo then
    -- Si un día vuelve, entra como cualquiera: sin los permisos sueltos ni la llave de antes.
    delete from public.permisos_miembro where club_id = new.club_id and usuario_id = new.usuario_id;
    delete from public.sede_llaves where club_id = new.club_id and usuario_id = new.usuario_id;
    update public.miembros set carne_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
     where club_id = new.club_id and usuario_id = new.usuario_id;
  end if;
  return null;
end
$function$;

create or replace function private.miembros_queda_presidente()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- De uno en uno: si dos presidentes se van a la vez, el segundo ya ve que se ha quedado solo.
  perform pg_advisory_xact_lock(hashtext('presidente:' || old.club_id::text));
  -- Si el club ya no existe (borrado en cascada) no hay nada que proteger.
  if exists (select 1 from public.clubes c where c.id = old.club_id)
     and not exists (select 1 from public.miembros m
                     where m.club_id = old.club_id and m.rol = 'presidente' and m.activo) then
    raise exception 'El club no puede quedarse sin presidente.' using hint = 'JAU031';
  end if;
  return null;
end
$function$;


-- Una solicitud solo cambia de estado; quién la trajo y sus datos se quedan como llegaron.
revoke update on public.solicitudes from authenticated;
grant update (estado) on public.solicitudes to authenticated;


-- 6. Las cuentas: lo que pagó quien ya no tiene cuenta (cuántos y cuándo; nada de quién).

create table private.pagos_sin_cuenta (
  origen text not null check (origen in ('cuota', 'inscripciones')),
  origen_id uuid not null,
  personas int not null check (personas > 0),
  ultimo timestamptz,
  primary key (origen, origen_id)
);
alter table private.pagos_sin_cuenta enable row level security;
revoke all on private.pagos_sin_cuenta from public, anon, authenticated;

create function private.guardar_pago_sin_cuenta(p_origen text, p_id uuid, p_personas int, p_cuando timestamptz) returns void
language sql security definer set search_path = '' as $$
  insert into private.pagos_sin_cuenta as g (origen, origen_id, personas, ultimo) values (p_origen, p_id, p_personas, p_cuando)
  on conflict (origen, origen_id) do update set personas = g.personas + excluded.personas, ultimo = greatest(g.ultimo, excluded.ultimo)
$$;
revoke all on function private.guardar_pago_sin_cuenta(text, uuid, int, timestamptz) from public, anon, authenticated;

create or replace function private.cuentas_por_cambio()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_table_name = 'cuota_pagos' then
    -- Quien borra su cuenta se lleva su pago de la lista, no de la caja.
    if tg_op = 'DELETE' and not exists (select 1 from public.perfiles p where p.id = old.usuario_id) then
      perform private.guardar_pago_sin_cuenta('cuota', old.cuota_id, 1, old.pagada_en);
      return null;
    end if;
    perform private.cuenta_de_cuota(coalesce(new.cuota_id, old.cuota_id));
  elsif tg_table_name = 'cuotas' then
    perform private.cuenta_de_cuota(coalesce(new.id, old.id));
  elsif tg_table_name = 'inscripciones' then
    if tg_op = 'DELETE' and old.usuario_id is not null and not exists (select 1 from public.perfiles p where p.id = old.usuario_id) then
      if old.pagada then
        perform private.guardar_pago_sin_cuenta('inscripciones', old.salida_id, 1 + old.acompanantes, old.pagada_en);
      end if;
      return null;
    end if;
    perform private.cuenta_de_inscripciones(coalesce(new.salida_id, old.salida_id));
  elsif tg_table_name = 'salidas' then
    perform private.cuenta_de_inscripciones(coalesce(new.id, old.id));
  end if;
  return null;
end
$function$;

create or replace function private.cuenta_de_cuota(p_cuota uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_c public.cuotas;
  v_n int;
  v_ultimo timestamptz;
begin
  perform set_config('jauria.cuentas_solas', 'si', true);
  select * into v_c from public.cuotas c where c.id = p_cuota;
  select count(*), max(p.pagada_en) into v_n, v_ultimo from public.cuota_pagos p where p.cuota_id = p_cuota;
  select v_n + g.personas, greatest(v_ultimo, g.ultimo) into v_n, v_ultimo
  from (select coalesce(sum(x.personas), 0)::int as personas, max(x.ultimo) as ultimo
        from private.pagos_sin_cuenta x where x.origen = 'cuota' and x.origen_id = p_cuota) g;
  if v_c.id is null then
    delete from private.pagos_sin_cuenta where origen = 'cuota' and origen_id = p_cuota;
  end if;
  if v_c.id is null or v_n = 0 or v_c.importe = 0 then
    delete from public.movimientos m where m.origen = 'cuota' and m.origen_id = p_cuota;
  else
    insert into public.movimientos (club_id, tipo, fecha, concepto, categoria, importe, origen, origen_id, anotado_por)
    values (v_c.club_id, 'ingreso', (coalesce(v_ultimo, now()) at time zone 'Europe/Madrid')::date,
            left(v_c.nombre, 100) || ' · ' || v_n || case when v_n = 1 then ' pago' else ' pagos' end,
            'cuotas', least(v_n * v_c.importe, 1000000), 'cuota', p_cuota, null)
    on conflict (origen, origen_id) where origen <> 'a_mano'
    do update set fecha = excluded.fecha, concepto = excluded.concepto, importe = excluded.importe;
  end if;
  perform set_config('jauria.cuentas_solas', '', true);
end
$function$;

create or replace function private.cuenta_de_inscripciones(p_salida uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_s public.salidas;
  v_personas int;
  v_ultimo timestamptz;
begin
  select * into v_s from public.salidas s where s.id = p_salida;
  -- Pasados 6 meses las inscripciones se borran solas: lo apuntado se queda como estaba.
  if v_s.id is not null and v_s.fecha < now() - interval '6 months' then
    return;
  end if;
  perform set_config('jauria.cuentas_solas', 'si', true);
  select coalesce(sum(1 + i.acompanantes), 0), max(i.pagada_en) into v_personas, v_ultimo
  from public.inscripciones i where i.salida_id = p_salida and i.pagada;
  select v_personas + g.personas, greatest(v_ultimo, g.ultimo) into v_personas, v_ultimo
  from (select coalesce(sum(x.personas), 0)::int as personas, max(x.ultimo) as ultimo
        from private.pagos_sin_cuenta x where x.origen = 'inscripciones' and x.origen_id = p_salida) g;
  if v_s.id is null then
    delete from private.pagos_sin_cuenta where origen = 'inscripciones' and origen_id = p_salida;
  end if;
  if v_s.id is null or v_personas = 0 or coalesce(v_s.inscripcion_precio, 0) = 0 then
    delete from public.movimientos m where m.origen = 'inscripciones' and m.origen_id = p_salida;
  else
    insert into public.movimientos (club_id, tipo, fecha, concepto, categoria, importe, origen, origen_id, anotado_por)
    values (v_s.club_id, 'ingreso', (coalesce(v_ultimo, now()) at time zone 'Europe/Madrid')::date,
            'Inscripciones: ' || left(v_s.titulo, 80) || ' · ' || v_personas || case when v_personas = 1 then ' persona' else ' personas' end,
            'inscripciones', least(v_personas * v_s.inscripcion_precio, 1000000), 'inscripciones', p_salida, null)
    on conflict (origen, origen_id) where origen <> 'a_mano'
    do update set fecha = excluded.fecha, concepto = excluded.concepto, importe = excluded.importe;
  end if;
  perform set_config('jauria.cuentas_solas', '', true);
end
$function$;


-- 7. Direcciones que son páginas de Jauría: la misma lista que la regla de `clubes`.

create function private.direccion_reservada(p_slug text) returns boolean language sql immutable set search_path = '' as $$
  select p_slug = any (array['admin','api','app','auth','ayuda','aviso-legal','blog','c','carne','clubes','cookies','correo','crear','entrar',
    'fotos','fotos-pruebas','instalar','jauria','mail','mantenimiento','novedades','privacidad','pruebas','recuperar','rutas','soporte','static','www'])
$$;
revoke all on function private.direccion_reservada(text) from public, anon, authenticated;

create or replace function public.alta_desde_peticion(p_peticion uuid, p_direccion text)
 RETURNS TABLE(club_id uuid, token text, direccion text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_p public.peticiones_alta;
  v_base text := left(trim(both '-' from regexp_replace(lower(coalesce(p_direccion, '')), '[^a-z0-9]+', '-', 'g')), 36);
  v_slug text;
  v_n int := 1;
  v_club uuid;
  v_token text;
  v_padrino uuid;
begin
  select * into v_p from public.peticiones_alta p where p.id = p_peticion for update;
  if v_p.id is null or v_p.estado <> 'pendiente' or v_p.contacto_email is null then
    raise exception 'Esa petición ya no se puede dar de alta.' using hint = 'JAU140';
  end if;
  if length(v_base) < 2 then
    v_base := case when v_p.tipo = 'grupo' then 'grupo' else 'club' end;
  end if;
  if private.direccion_reservada(v_base) then
    v_base := v_p.tipo || '-' || v_base;
  end if;
  v_slug := v_base;
  while exists (select 1 from public.clubes c where c.slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  insert into public.clubes (slug, nombre, localidad, provincia, tipo, privado, revisado)
  values (v_slug, btrim(v_p.nombre_club), nullif(btrim(v_p.localidad), ''), nullif(btrim(v_p.provincia), ''), v_p.tipo, true, false)
  returning id into v_club;
  insert into public.invitaciones (club_id, nombre, email, rol, cargo, creada_por)
  values (v_club, btrim(v_p.contacto_nombre), lower(btrim(v_p.contacto_email)), 'presidente', case when v_p.tipo = 'grupo' then null else 'Presidente' end, null)
  returning invitaciones.token into v_token;

  if v_p.padrino is not null then
    select c.id into v_padrino from public.clubes c where c.slug = v_p.padrino and c.activo and c.id <> v_club;
    if v_padrino is not null then
      update public.suscripciones set padrino_id = v_padrino, cambiada_en = now() where suscripciones.club_id = v_club and padrino_id is null;
    end if;
  end if;

  update public.peticiones_alta set estado = 'hecha', club_id = v_club where id = v_p.id;
  perform private.anotar(null, 'Alta al momento', jsonb_build_object('club', btrim(v_p.nombre_club), 'direccion', v_slug, 'tipo', v_p.tipo));
  return query select v_club, v_token, v_slug;
end
$function$;


-- Topes y sede, de uno en uno

create or replace function private.material_reglas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'UPDATE' and new.club_id <> old.club_id then
    raise exception 'El material no pasa a otro club.' using hint = 'JAU010';
  end if;
  new.nombre := btrim(coalesce(new.nombre, ''));
  new.donde := nullif(btrim(coalesce(new.donde, '')), '');
  if new.nombre = '' or char_length(new.nombre) > 60 or new.cantidad is null or new.cantidad not between 0 and 10000
     or char_length(coalesce(new.donde, '')) > 80 then
    raise exception 'El material no está bien: ponle nombre (60 letras como mucho), cuántos hay y, si quieres, dónde se guarda.' using hint = 'JAU155';
  end if;
  if new.foto is not null and new.foto is distinct from (case when tg_op = 'UPDATE' then old.foto end)
     and not private.es_foto_de_galeria(new.foto, new.club_id, (select auth.uid())) then
    raise exception 'La foto del material tiene que ser de este club.' using hint = 'JAU155';
  end if;
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('material:' || new.club_id::text));
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.material m where m.club_id = new.club_id) >= 300 then
    raise exception 'Ya hay 300 cosas apuntadas: quita las que ya no tengáis.' using hint = 'JAU155';
  end if;
  return new;
end
$function$;

create or replace function public.sede_abrir(p_club uuid, p_hasta timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_yo uuid := (select auth.uid());
  v_ap uuid;
begin
  perform private.sede_exigir(p_club);
  if p_hasta is null then
    p_hasta := private.sede_cierre_por_defecto(now());
  end if;
  if not private.sede_tiene_llave(p_club) then
    raise exception 'Solo abre y cierra la sede quien tiene llave o la junta.' using hint = 'JAU145';
  end if;
  if p_hasta is null or p_hasta < now() + interval '15 minutes' or p_hasta > now() + interval '18 hours' then
    raise exception 'Elige hasta qué hora estará abierta (de 15 minutos a 18 horas desde ahora).' using hint = 'JAU143';
  end if;
  perform pg_advisory_xact_lock(hashtext('sede:' || p_club::text));
  select a.id into v_ap from public.sede_aperturas a where a.club_id = p_club and a.cerrada_en is null for update;
  if v_ap is null then
    insert into public.sede_aperturas (club_id, abierta_por, hasta) values (p_club, v_yo, p_hasta) returning id into v_ap;
  else
    update public.sede_aperturas set hasta = p_hasta where id = v_ap;
  end if;
end
$function$;

create or replace function private.rutas_guardadas_reglas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  new.usuario_id := (select auth.uid());
  new.guardada_en := now();
  if new.usuario_id is null then
    raise exception 'Entra con tu cuenta para guardar rutas.' using hint = 'JAU159';
  end if;
  if not exists (select 1 from public.salidas s join public.clubes c on c.id = s.club_id
                 where s.id = new.salida_id and s.abierta and s.ruta is not null
                   and c.activo and (not c.privado or private.puede('privado.ver', c.id))) then
    raise exception 'Solo se guardan rutas abiertas con su trazado.' using hint = 'JAU159';
  end if;
  if (select count(*) from public.rutas_guardadas g where g.usuario_id = new.usuario_id) >= 100 then
    raise exception 'Como mucho 100 rutas guardadas. Quita alguna para guardar otra.' using hint = 'JAU159';
  end if;
  return new;
end
$function$;

create or replace function public.guardar_suscripcion_avisos(p_endpoint text, p_p256dh text, p_auth text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_yo uuid := (select auth.uid());
begin
  if v_yo is null then
    raise exception 'Tienes que entrar en tu cuenta.' using hint = 'JAU120';
  end if;
  if p_endpoint is null or p_endpoint !~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' or length(p_endpoint) > 1000
     or coalesce(length(p_p256dh), 0) not between 1 and 200 or coalesce(length(p_auth), 0) not between 1 and 100 then
    raise exception 'Ese móvil no ha dado bien sus datos para los avisos.' using hint = 'JAU120';
  end if;
  insert into public.suscripciones_avisos (usuario_id, endpoint, p256dh, auth)
  values (v_yo, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth;
  delete from public.suscripciones_avisos
  where usuario_id = v_yo
    and id not in (select id from public.suscripciones_avisos where usuario_id = v_yo order by creada_en desc limit 10);
end
$function$;


-- 8. Los teléfonos de quien va a una salida, de una vez (antes, una consulta por persona). Mismas reglas que `ficha_socio`.

create function public.telefonos_de_salida(p_salida uuid) returns table (usuario_id uuid, telefono text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_club uuid := (select s.club_id from public.salidas s where s.id = p_salida);
  v_todo boolean;
begin
  if v_club is null or not private.puede('privado.ver', v_club) then
    return;
  end if;
  v_todo := private.puede('socios.gestionar', v_club) or private.puede('salidas.organizar', v_club);
  return query
  select a.usuario_id, r.telefono
  from public.asistencias a
  join public.miembros m on m.club_id = v_club and m.usuario_id = a.usuario_id and m.activo
  join public.perfiles_reservados r on r.usuario_id = a.usuario_id
  where a.salida_id = p_salida and r.telefono is not null
    and (v_todo or r.telefono_visible or a.usuario_id = (select auth.uid()));
end
$$;
revoke all on function public.telefonos_de_salida(uuid) from public, anon;
grant execute on function public.telefonos_de_salida(uuid) to authenticated;


-- 9. Nevera: se da por pagado lo que se veía al pulsar, no lo que se cogiera mientras tanto.

drop function public.nevera_saldar(uuid, uuid);
create or replace function public.nevera_saldar(p_club uuid, p_usuario uuid, p_hasta timestamptz default null)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_total int;
begin
  if not private.puede('socios.gestionar', p_club) then
    raise exception 'Solo la junta da por pagada la nevera.' using errcode = '42501';
  end if;
  with pagados as (
    update public.nevera_consumos set pagado_en = now(), pagado_por = (select auth.uid())
    where club_id = p_club and usuario_id = p_usuario and pagado_en is null
      and (p_hasta is null or creado_en <= p_hasta)
    returning precio_centimos * cantidad as importe
  )
  select coalesce(sum(importe), 0)::int into v_total from pagados;
  return v_total;
end
$function$;
revoke all on function public.nevera_saldar(uuid, uuid, timestamptz) from public, anon;
grant execute on function public.nevera_saldar(uuid, uuid, timestamptz) to authenticated;
