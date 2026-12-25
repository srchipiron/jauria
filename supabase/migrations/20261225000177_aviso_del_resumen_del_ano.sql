-- Jauría · «Ya está el resumen de 2026» (25/12/2026).
--
-- El 1 de enero, a las 11, quien ve lo privado de un club o grupo que ha rodado ese año recibe un aviso (en la campana y,
-- si los tiene puestos, en el móvil) para ver cómo ha quedado el año. Se va al abrir el resumen o el día 15, cuando el
-- podio pasa al palmarés. Una vez al año, sin correo.

alter table public.chat_vistos drop constraint chat_vistos_canal_check;
alter table public.chat_vistos add constraint chat_vistos_canal_check
  check (canal in ('general', 'junta', 'salida', 'noticia', 'gente', 'socio', 'sede', 'normas', 'buzon', 'anio'));

-- ¿Tiene el club algo que contar de ese año? (Alguna salida a la que fue alguien, y el resumen en su plan.)
create function private.hay_resumen(p_club uuid, p_anio int)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.clubes c where c.id = p_club and c.activo and (c.tipo = 'grupo' or private.club_de_pago(c.id)))
     and exists (select 1 from public.salidas s
                 where s.club_id = p_club and s.estado <> 'cancelada' and s.fecha < now()
                   and s.fecha >= make_timestamptz(p_anio, 1, 1, 0, 0, 0, 'Europe/Madrid')
                   and s.fecha < make_timestamptz(p_anio + 1, 1, 1, 0, 0, 0, 'Europe/Madrid')
                   and exists (select 1 from public.asistencias a where a.salida_id = s.id and a.fue is not false))
$$;
revoke all on function private.hay_resumen(uuid, int) from public, anon, authenticated;

-- El aviso de quien mira. `p_ahora` es para las pruebas. En plpgsql y saliendo cuanto antes: `mis_avisos` se pide en cada
-- pantalla, y los otros 351 días del año no hay nada que mirar.
create function private.aviso_del_anio(p_club uuid, p_ahora timestamptz default now())
returns table (tipo text, ref uuid, titulo text, cuantos int, ultimo timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_anio int;
  v_desde timestamptz;
begin
  if to_char(p_ahora at time zone 'Europe/Madrid', 'MMDD') >= '0115' then
    return;
  end if;
  v_anio := extract(year from p_ahora at time zone 'Europe/Madrid')::int;
  v_desde := make_timestamptz(v_anio, 1, 1, 11, 0, 0, 'Europe/Madrid');
  if p_ahora < v_desde or not private.puede('privado.ver', p_club) then
    return;
  end if;
  return query
  select 'anio'::text, p_club, 'Así ha quedado ' || (v_anio - 1), 1, v_desde
  where exists (select 1 from public.miembros m
                where m.club_id = p_club and m.usuario_id = (select auth.uid()) and m.activo and m.alta_en < v_desde)
    and not exists (select 1 from public.chat_vistos v
                    where v.usuario_id = (select auth.uid()) and v.canal = 'anio' and v.ref = p_club
                      and v.visto_en >= make_timestamptz(v_anio, 1, 1, 0, 0, 0, 'Europe/Madrid'))
    and private.hay_resumen(p_club, v_anio - 1);
end
$$;
revoke all on function private.aviso_del_anio(uuid, timestamptz) from public, anon;
grant execute on function private.aviso_del_anio(uuid, timestamptz) to authenticated, service_role;

-- El toque en el móvil, para quien lo tiene encendido. Lo lanza la base el 1 de enero.
create function private.empujar_resumen_del_anio(p_ahora timestamptz default now())
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_anio int := extract(year from p_ahora at time zone 'Europe/Madrid')::int - 1;
  v_club uuid;
  v_n int := 0;
begin
  for v_club in select c.id from public.clubes c where c.activo and private.hay_resumen(c.id, v_anio) loop
    perform private.empujar(v_club, (
      select coalesce(array_agg(u), '{}') from unnest(private.miembros_de(v_club, 'privado.ver')) u
      -- Quien ya lo ha abierto esa mañana no necesita el toque.
      where not exists (select 1 from public.chat_vistos v
                        where v.usuario_id = u and v.canal = 'anio' and v.ref = v_club
                          and v.visto_en >= make_timestamptz(v_anio + 1, 1, 1, 0, 0, 0, 'Europe/Madrid'))));
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;
revoke all on function private.empujar_resumen_del_anio(timestamptz) from public, anon, authenticated;

-- 10:05 UTC son las 11:05 en la península (en enero siempre hay una hora de diferencia).
select cron.schedule('jauria-resumen-del-anio', '5 10 1 1 *', 'select private.empujar_resumen_del_anio()');

-- Abrir el resumen lo da por visto.
CREATE OR REPLACE FUNCTION public.marcar_visto(p_canal text, p_ref uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  insert into public.chat_vistos (usuario_id, canal, ref, visto_en)
  select (select auth.uid()), p_canal, p_ref, now()
  where (select auth.uid()) is not null and p_ref is not null
    and case p_canal
      when 'general' then private.puede('privado.ver', p_ref)
      when 'junta' then private.puede('socios.gestionar', p_ref)
      when 'gente' then private.puede('socios.gestionar', p_ref)
      when 'socio' then p_ref = any (private.mis_clubes())
      when 'sede' then private.puede('privado.ver', p_ref)
      when 'normas' then p_ref = any (private.mis_clubes())
      when 'buzon' then p_ref = any (private.mis_clubes())
      when 'anio' then p_ref = any (private.mis_clubes())
      when 'salida' then exists (select 1 from public.salidas s where s.id = p_ref and private.puede('privado.ver', s.club_id))
      when 'noticia' then exists (select 1 from public.noticias n
                                  where n.id = p_ref and (n.club_id = any (private.mis_clubes()) or private.puede('privado.ver', n.club_id)))
      else false
    end
  on conflict (usuario_id, canal, ref) do update set visto_en = excluded.visto_en
$function$

;

-- Igual que antes, con el aviso del año al final.
CREATE OR REPLACE FUNCTION public.mis_avisos(p_club uuid)
 RETURNS TABLE(tipo text, ref uuid, titulo text, cuantos integer, ultimo timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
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
    union all select * from private.aviso_del_anio(p_club)
  ) todo
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc;
end
$function$

;
