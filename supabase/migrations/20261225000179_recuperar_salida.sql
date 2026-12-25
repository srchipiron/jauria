-- Jauría · «Sí que la hicimos» (25/12/2026).
--
-- Una salida que nadie abre en el punto de encuentro se cancela sola a la hora (migración 81): así no quedan en la app
-- salidas que no se hicieron. Pero si se hizo y a alguien se le olvidó el botón, se perdían la ruta, las fotos y el
-- recuerdo. Ahora quien la creó, o quien organiza salidas, la puede recuperar en las dos semanas siguientes. No da puntos
-- ni cuenta para retos, logros o ligas: para eso hay que abrirla.
--
-- Errores: JAU160 (no se puede recuperar esa salida).

alter table public.salidas add column recuperada_en timestamptz;
comment on column public.salidas.recuperada_en is 'Se canceló sola y quien la llevaba dijo que sí se hizo. Se guarda, pero no da puntos (`private.salida_cuenta`).';
grant select (recuperada_en) on public.salidas to authenticated;

-- Lo recuperado nunca cuenta. (Igual que antes, con la primera condición.)
create or replace function private.salida_cuenta(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select s.recuperada_en is null and (
         (s.oficial and (
            -- En un club, oficial solo lo es lo que crea o da por buena («Hacer oficial») quien organiza salidas.
            (select c.tipo from public.clubes c where c.id = s.club_id) <> 'grupo'
            or s.con_organizador
            or s.fecha_puesta_en <= s.fecha - interval '24 hours'))
      or (s.fecha_puesta_en <= s.fecha - interval '24 hours'
          and (select count(*) from public.llegadas l
               join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
               where l.salida_id = s.id) >= 3))
  from public.salidas s where s.id = p_salida
$$;

create function public.recuperar_salida(p_salida uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_s public.salidas;
begin
  select * into v_s from public.salidas where id = p_salida for update;
  if v_s.id is null
     or not (private.puede('salidas.organizar', v_s.club_id)
             or (v_s.creado_por = (select auth.uid()) and private.puede('salidas.proponer', v_s.club_id))) then
    raise exception 'Solo quien lleva la salida puede decir que se hizo.' using hint = 'JAU160';
  end if;
  -- Solo las que canceló la app (después de la hora). Una que canceló una persona es que no se hizo.
  if v_s.estado <> 'cancelada' or not v_s.abrir_obligatorio or v_s.cancelada_en is null or v_s.cancelada_en <= v_s.fecha then
    raise exception 'Esta salida no se canceló sola: no hay nada que recuperar.' using hint = 'JAU160';
  end if;
  if v_s.fecha < now() - interval '14 days' then
    raise exception 'Una salida se recupera en las dos semanas siguientes.' using hint = 'JAU160';
  end if;
  perform set_config('jauria.recuperar', 'si', true);
  -- Deja de ser de las que se abren: la tarea no la vuelve a cancelar y la lista se pasa a mano.
  update public.salidas set estado = 'programada', abrir_obligatorio = false, recuperada_en = now() where id = p_salida;
  perform set_config('jauria.recuperar', '', true);
end
$$;
revoke all on function public.recuperar_salida(uuid) from public, anon;
grant execute on function public.recuperar_salida(uuid) to authenticated;

-- Los dos disparadores que no dejan tocar una salida ya empezada, igual que antes y con esa única excepción.
CREATE OR REPLACE FUNCTION private.salidas_abrir_obligatorio()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is null or coalesce(current_setting('jauria.recuperar', true), '') = 'si' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.abrir_obligatorio := true;
  else
    new.abrir_obligatorio := old.abrir_obligatorio;
  end if;
  return new;
end
$function$

;

CREATE OR REPLACE FUNCTION private.salidas_puntos_limpios()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  -- Al llegar, quien la creó puede poner el punto que faltaba (hasta 1 h después de la hora). Ponerlo no es moverlo.
  v_lo_pone boolean := old.encuentro_lat is null and new.encuentro_lat is not null and new.encuentro_lon is not null
                       and old.creado_por = (select auth.uid()) and now() <= old.fecha + interval '1 hour';
begin
  -- Cuándo se cancela: lo pone la base de datos.
  if new.estado = 'cancelada' and old.estado <> 'cancelada' then
    new.cancelada_en := now();
  elsif new.estado <> 'cancelada' then
    new.cancelada_en := null;
  end if;
  -- El sistema y la administración de Jauría (que actúa como sistema) pueden arreglar lo que haga falta.
  if (select auth.uid()) is null or private.es_admin() or coalesce(current_setting('jauria.recuperar', true), '') = 'si' then
    return new;
  end if;
  -- Lo recuperado se queda recuperado.
  new.recuperada_en := old.recuperada_en;
  if new.creado_por is distinct from old.creado_por then
    raise exception 'Quién organiza una salida no se cambia.' using hint = 'JAU026';
  end if;
  if date_trunc('minute', new.fecha) <> date_trunc('minute', old.fecha) and (old.fecha < now() or new.fecha < now()) then
    raise exception 'Una salida que ya ha empezado no cambia de fecha, y ninguna se puede poner en el pasado.' using hint = 'JAU027';
  end if;
  if old.fecha < now() and (new.estado is distinct from old.estado or new.ruta is distinct from old.ruta
                            or (v_lo_pone is not true and (new.encuentro_lat is distinct from old.encuentro_lat or new.encuentro_lon is distinct from old.encuentro_lon))) then
    raise exception 'Una salida que ya ha empezado no cambia de estado, de ruta ni de punto de encuentro.' using hint = 'JAU027';
  end if;
  if v_lo_pone is not true and (new.encuentro_lat is distinct from old.encuentro_lat or new.encuentro_lon is distinct from old.encuentro_lon)
     and exists (select 1 from public.llegadas l where l.salida_id = old.id) then
    raise exception 'El punto de encuentro no se mueve cuando ya ha llegado alguien.' using hint = 'JAU027';
  end if;
  return new;
end
$function$

;

-- La campana de quien la creó dice que puede recuperarla. Igual que antes, salvo el tipo en `canceladas`.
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
  ) todo
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc;
end
$function$

;

-- «Hacer oficial» tampoco vale para lo recuperado. Igual que antes, con esa condición.
CREATE OR REPLACE FUNCTION public.oficializar_salida(p_salida uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas where id = p_salida;
  if v_salida.id is null or not private.puede('salidas.organizar', v_salida.club_id) then
    raise exception 'Solo un jefe de ruta que fue a la salida la hace oficial.' using hint = 'JAU076';
  end if;
  if v_salida.estado <> 'programada' or v_salida.fecha > now() then
    raise exception 'Una salida se hace oficial cuando ya se ha celebrado.' using hint = 'JAU077';
  end if;
  if v_salida.recuperada_en is not null then
    raise exception 'Esta salida se guardó después de cancelarse sola: no da puntos.' using hint = 'JAU160';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = (select auth.uid()) and a.fue is not false) then
    raise exception 'Solo un jefe de ruta que fue a la salida la hace oficial.' using hint = 'JAU076';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.fue is not null) then
    raise exception 'Primero pasa lista: así cuentan solo los que fueron.' using hint = 'JAU077';
  end if;
  perform set_config('jauria.oficializar', 'si', true);
  update public.salidas set oficial = true where id = p_salida;
  perform set_config('jauria.oficializar', '', true);
end
$function$

;

-- La web pública enseña una recuperada solo cuando ya se ha pasado la lista (dos o más que fueron de verdad).
CREATE OR REPLACE FUNCTION public.rutas_hechas(p_slug text)
 RETURNS TABLE(id uuid, titulo text, fecha timestamp with time zone, km integer, ruta_nombre text, cartel_ruta text, motos integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select s.id, s.titulo, s.fecha, round(s.ruta_km)::int, s.ruta_nombre, case when s.abierta then s.cartel_ruta end, f.fueron::int
  from public.salidas s
  join public.clubes c on c.id = s.club_id
  cross join lateral (
    select count(*) as fueron from public.asistencias a where a.salida_id = s.id and case when s.recuperada_en is null then a.fue is not false else a.fue end
  ) f
  where c.slug = p_slug and c.activo and not c.privado
    and s.oficial and s.ruta_km > 0 and s.estado <> 'cancelada'
    and s.fecha < now() and s.fecha > now() - interval '12 months'
    and f.fueron >= 2
  order by s.fecha desc
  limit 6
$function$

;

-- Una recuperada ya está hecha: sin directo ni «Estoy aquí», y con su resumen desde el primer momento.
CREATE OR REPLACE FUNCTION public.salida_terminada(p_salida uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select s.recuperada_en is not null
      or s.fecha + interval '14 hours' < now()
      or (s.fecha < now() and exists (select 1 from public.vueltas v where v.salida_id = s.id)
          and not exists (
            select 1 from public.asistencias a
             where a.salida_id = s.id
               and (a.usuario_id in (select l.usuario_id from public.llegadas l where l.salida_id = s.id)
                    or not exists (select 1 from public.llegadas l where l.salida_id = s.id))
               and a.fue is not false
               and not exists (select 1 from public.vueltas v where v.salida_id = s.id and v.usuario_id = a.usuario_id)))
  from public.salidas s
  where s.id = p_salida and private.puede('privado.ver', s.club_id)
$function$

;
