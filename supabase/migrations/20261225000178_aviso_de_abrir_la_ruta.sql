-- Jauría · «Es la hora: abre la ruta» (25/12/2026).
--
-- Una salida que hay que abrir se cancela sola si quien la organiza no toca «Estoy aquí» o no llegan dos (migración 81).
-- La regla sigue igual; lo que faltaba era decirlo a tiempo. Un cuarto de hora antes se le avisa (campana y móvil), otra
-- vez a la media hora si sigue sin abrir, y en cuanto la abre se avisa a quienes van para que toquen ellos también.

-- Lo que sale en la campana de quien mira. No se marca como visto: se va al tocar «Estoy aquí» o al pasar la hora.
create function private.avisos_de_la_hora(p_club uuid, p_ahora timestamptz default now())
returns table (tipo text, ref uuid, titulo text, cuantos int, ultimo timestamptz)
language sql stable security definer set search_path = '' as $$
  select case when s.creado_por = a.usuario_id then 'abrir' else 'llegar' end, s.id, s.titulo, 1,
         case when s.creado_por = a.usuario_id then s.fecha - interval '15 minutes' else abre.llegado_en end
  from public.salidas s
  join public.asistencias a on a.salida_id = s.id and a.usuario_id = (select auth.uid()) and a.fue is not false
  -- Si quien la creó se unió por el camino, ya no puede abrirla: no se le pide, ni se dice que está abierta.
  left join public.llegadas abre on abre.salida_id = s.id and abre.usuario_id = s.creado_por
  where s.club_id = p_club and s.estado = 'programada' and s.abrir_obligatorio
    and s.fecha > p_ahora - interval '1 hour' and s.fecha < p_ahora + interval '2 hours'
    and case when s.creado_por = a.usuario_id then abre.salida_id is null and s.fecha <= p_ahora + interval '15 minutes'
             else abre.donde = 'encuentro'
                  and not exists (select 1 from public.llegadas l where l.salida_id = s.id and l.usuario_id = a.usuario_id) end
$$;
revoke all on function private.avisos_de_la_hora(uuid, timestamptz) from public, anon;
grant execute on function private.avisos_de_la_hora(uuid, timestamptz) to authenticated, service_role;

-- El toque en el móvil de quien organiza: un cuarto de hora antes y media hora después. La tarea pasa cada 5 minutos y
-- cada salida cae en una sola vuelta (se cuenta por minutos enteros).
create function private.empujar_abrir_la_ruta(p_ahora timestamptz default now())
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_ahora timestamptz := date_trunc('minute', p_ahora);
  v_s record;
  v_n int := 0;
begin
  for v_s in
    select s.club_id, s.creado_por
    from public.salidas s
    join public.asistencias a on a.salida_id = s.id and a.usuario_id = s.creado_por and a.fue is not false
    where s.estado = 'programada' and s.abrir_obligatorio
      and ((s.fecha > v_ahora + interval '10 minutes' and s.fecha <= v_ahora + interval '15 minutes')
        or (s.fecha > v_ahora - interval '35 minutes' and s.fecha <= v_ahora - interval '30 minutes'))
      and not exists (select 1 from public.llegadas l where l.salida_id = s.id and l.usuario_id = s.creado_por)
  loop
    perform private.empujar(v_s.club_id, array[v_s.creado_por]);
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;
revoke all on function private.empujar_abrir_la_ruta(timestamptz) from public, anon, authenticated;
select cron.schedule('jauria-abrir-la-ruta', '*/5 * * * *', 'select private.empujar_abrir_la_ruta()');

-- Al abrirla, el toque a quienes van y aún no han llegado.
create function private.empujar_ruta_abierta()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_a uuid[];
begin
  if new.donde <> 'encuentro' or not exists (
    select 1 from public.salidas s where s.id = new.salida_id and s.creado_por = new.usuario_id
      and s.estado = 'programada' and s.abrir_obligatorio and s.fecha > now() - interval '1 hour') then
    return null;
  end if;
  select coalesce(array_agg(a.usuario_id), '{}') into v_a
  from public.asistencias a
  where a.salida_id = new.salida_id and a.usuario_id <> new.usuario_id and a.fue is not false
    and not exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id);
  if cardinality(v_a) > 0 then
    perform private.empujar(new.club_id, v_a);
  end if;
  return null;
end
$$;
create trigger zz_empujar_ruta_abierta after insert on public.llegadas
  for each row execute function private.empujar_ruta_abierta();

-- `mis_avisos`, igual que antes con estos dos al final.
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
    union all select * from private.avisos_de_la_hora(p_club)
  ) todo
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc;
end
$function$

;
