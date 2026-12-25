-- Quien va a una salida inscrito y no apuntado (de visita desde otro club, o el simpatizante del propio) recibía el correo
-- si se cancela o cambia, pero ni la campana ni el aviso del móvil: las dos cosas miraban solo `asistencias`.
-- Al de visita le sale en la campana de SU club (la visita guarda desde cuál va), que es donde puede ver la salida.

create function private.avisos_de_inscrito(p_club uuid)
returns table (tipo text, ref uuid, titulo text, cuantos int, ultimo timestamptz)
language sql stable security definer set search_path = '' as $$
  select case when v.club_id is null then '' else 'visita_' end || case when s.estado = 'cancelada' then 'cancelada' else 'cambiada' end,
         s.id, s.titulo, 1, x.en
  from public.inscripciones i
  join public.salidas s on s.id = i.salida_id
  left join private.visitas v on v.inscripcion_id = i.id
  cross join lateral (select case when s.estado = 'cancelada' then s.cancelada_en else s.cambiada_en end as en) x
  where i.usuario_id = (select auth.uid()) and coalesce(v.club_id, s.club_id) = p_club
    and (s.estado = 'cancelada' or (s.estado = 'programada' and s.fecha > now() and s.cambiada_por is distinct from i.usuario_id))
    -- «Con otros clubes» la enseña hasta 12 horas después: más tarde, el aviso no llevaría a ningún sitio.
    and (v.club_id is null or s.fecha > now() - interval '12 hours')
    and x.en > now() - interval '30 days' and x.en > i.creada_en
    and x.en > coalesce((select c.visto_en from public.chat_vistos c
                          where c.usuario_id = i.usuario_id and c.canal = 'salida' and c.ref = s.id), '-infinity')
    -- Si además va apuntado, ya le sale el de siempre.
    and not exists (select 1 from public.asistencias a where a.salida_id = s.id and a.usuario_id = i.usuario_id)
$$;
revoke all on function private.avisos_de_inscrito(uuid) from public, anon;
grant execute on function private.avisos_de_inscrito(uuid) to authenticated, service_role;

-- Y en el móvil: a cada uno, por el club desde el que va.
create function private.empujar_a_inscritos()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_c record;
begin
  for v_c in
    select coalesce(v.club_id, new.club_id) as club_id, array_agg(i.usuario_id) as quienes
    from public.inscripciones i
    left join private.visitas v on v.inscripcion_id = i.id
    where i.salida_id = new.id and i.usuario_id is not null
      and (new.estado = 'cancelada' or i.usuario_id is distinct from new.cambiada_por)
      and exists (select 1 from public.miembros m join public.clubes c on c.id = m.club_id and c.activo
                   where m.club_id = coalesce(v.club_id, new.club_id) and m.usuario_id = i.usuario_id and m.activo)
      and not exists (select 1 from public.asistencias a where a.salida_id = new.id and a.usuario_id = i.usuario_id)
    group by 1
  loop
    perform private.empujar(v_c.club_id, v_c.quienes);
  end loop;
  return null;
end
$$;
revoke all on function private.empujar_a_inscritos() from public, anon, authenticated;
create trigger zz_empujar_a_inscritos after update on public.salidas
  for each row when ((new.estado = 'cancelada' and old.estado is distinct from new.estado)
                     or (new.cambiada_en is not null and new.cambiada_en is distinct from old.cambiada_en))
  execute function private.empujar_a_inscritos();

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
    select case when s.abrir_obligatorio and s.cancelada_en > s.fecha and s.fecha > now() - interval '14 days'
                  and s.creado_por = yo.id and (private.puede('salidas.organizar', p_club) or private.puede('salidas.proponer', p_club)) then 'sin_abrir' else 'cancelada' end::text,
           s.id, s.titulo, 1, s.cancelada_en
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
    union all select * from private.avisos_de_la_hora(p_club)
    union all select * from private.avisos_de_inscrito(p_club)
  ) todo
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc;
end
$function$;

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
                         -- Quien va inscrito (de visita desde otro club, o simpatizante de este) también la da por vista.
                         or exists (select 1 from public.inscripciones i where i.salida_id = p_ref and i.usuario_id = (select auth.uid()))
      when 'noticia' then exists (select 1 from public.noticias n
                                  where n.id = p_ref and (n.club_id = any (private.mis_clubes()) or private.puede('privado.ver', n.club_id)))
      else false
    end
  on conflict (usuario_id, canal, ref) do update set visto_en = excluded.visto_en
$function$;

CREATE OR REPLACE FUNCTION public.salidas_conjuntas(p_club uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', s.id, 'titulo', s.titulo, 'fecha', s.fecha, 'punto_encuentro', s.punto_encuentro,
           'encuentro_lat', s.encuentro_lat, 'encuentro_lon', s.encuentro_lon, 'ruta', s.ruta, 'ruta_km', s.ruta_km,
           'descripcion', s.descripcion, 'plazas', s.plazas, 'estado', s.estado,
           'precio', case when s.inscripcion then s.inscripcion_precio end, 'pago', case when s.inscripcion then s.inscripcion_pago end,
           'invitacion', x.estado,
           'anfitrion', jsonb_build_object('nombre', c.nombre, 'slug', c.slug, 'color', c.color, 'logo', c.logo_ruta),
           'van', (select count(*) from private.visitas v where v.salida_id = s.id and v.club_id = p_club),
           'ocupadas', case when s.plazas is null then null else private.plazas_ocupadas(s.id) end,
           'voy', exists (select 1 from public.inscripciones i where i.salida_id = s.id and i.usuario_id = (select auth.uid())))
         order by s.fecha), '[]'::jsonb)
  from (select y.salida_id, y.club_id, y.anfitrion_id, y.estado from private.salida_clubes y where y.club_id = p_club
        union all
        -- Las abiertas a las que voy por mi cuenta, sin que hayan invitado a mi club: solo me salen a mí.
        select v.salida_id, v.club_id, i.club_id, 'abierta'
          from private.visitas v join public.inscripciones i on i.id = v.inscripcion_id
         where v.club_id = p_club and i.usuario_id = (select auth.uid())
           and not exists (select 1 from private.salida_clubes y where y.salida_id = v.salida_id and y.club_id = v.club_id and y.estado = 'acepta')) x
  join public.salidas s on s.id = x.salida_id
  join public.clubes c on c.id = x.anfitrion_id
  where x.club_id = p_club and s.fecha > now() - interval '12 hours' and (s.estado <> 'cancelada'
         or exists (select 1 from public.inscripciones i where i.salida_id = s.id and i.usuario_id = (select auth.uid())))
    and (x.estado = 'abierta' or (x.estado = 'acepta' and (private.puede('salidas.apuntarse', p_club)
              -- La mía la veo siempre, aunque ya no pueda apuntarme a otras: es donde lleva el aviso y donde me borro.
              or exists (select 1 from private.visitas v join public.inscripciones i on i.id = v.inscripcion_id
                          where v.salida_id = s.id and v.club_id = p_club and i.usuario_id = (select auth.uid()))))
         or (x.estado = 'invitado' and private.puede('salidas.organizar', p_club)))
$function$;
