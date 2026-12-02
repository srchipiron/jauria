-- Lista de espera también en las salidas con inscripción (auditoría completa del 1/12/2026).
--
-- Desde la v0.60.7 la salida y su inscripción comparten un solo cupo, pero «Avísame si queda sitio» seguía mirando solo
-- los apuntados: en una salida con inscripción llena no había lista de espera. Ahora una sola regla dice si una salida
-- está completa (`private.salida_completa`), contando la inscripción, y la usan la lista de espera, el aviso de hueco y
-- su correo. Quitarse una inscripción (o subir sus plazas) deja hueco igual que borrarse de la salida.

create or replace function private.salida_completa(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when s.inscripcion then
      (s.inscripcion_plazas is not null
         and coalesce((select sum(1 + i.acompanantes) from public.inscripciones i where i.salida_id = s.id), 0) >= s.inscripcion_plazas)
      or (s.plazas is not null and private.plazas_ocupadas(s.id) >= s.plazas)
    else s.plazas is not null and s.apuntados >= s.plazas
  end
  from public.salidas s where s.id = p_salida
$$;
revoke all on function private.salida_completa(uuid) from public, anon;
grant execute on function private.salida_completa(uuid) to authenticated, service_role;

-- Para el correo de hueco (lo manda el servidor con la clave de servicio).
create or replace function public.salida_completa(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.salida_completa(p_salida), false)
$$;
revoke all on function public.salida_completa(uuid) from public, anon, authenticated;
grant execute on function public.salida_completa(uuid) to service_role;

-- La lista de espera, para salidas completas según esa regla (antes solo miraba los apuntados).
create or replace function private.espera_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null
     or v_salida.estado <> 'programada'
     or v_salida.fecha <= now()
     or not coalesce(private.salida_completa(v_salida.id), false)
     or not private.puede('salidas.apuntarse', v_salida.club_id)
     or exists (select 1 from public.asistencias a where a.salida_id = new.salida_id and a.usuario_id = new.usuario_id) then
    raise exception 'La lista de espera es para las salidas completas: si hay sitio, apúntate directamente.' using hint = 'JAU085';
  end if;
  new.club_id := v_salida.club_id;
  new.creado_en := now();
  new.hueco_en := null;
  return new;
end
$$;

-- Quitarse una inscripción deja hueco; inscribirse saca de la lista de espera (también a quien no queda apuntado).
create or replace function private.inscripciones_hueco()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update public.salida_espera e set hueco_en = now() where e.salida_id = old.salida_id;
  elsif new.usuario_id is not null then
    delete from public.salida_espera e where e.salida_id = new.salida_id and e.usuario_id = new.usuario_id;
  end if;
  return null;
end
$$;
create trigger z_hueco after insert or delete on public.inscripciones
  for each row execute function private.inscripciones_hueco();

-- Subir las plazas de la inscripción también deja hueco.
create or replace function private.salidas_hueco_inscripcion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.inscripcion_plazas is null or new.inscripcion_plazas > coalesce(old.inscripcion_plazas, 0) then
    update public.salida_espera e set hueco_en = now() where e.salida_id = new.id;
  end if;
  return null;
end
$$;
create trigger z_hueco_inscripcion after update of inscripcion_plazas on public.salidas
  for each row when (new.inscripcion_plazas is distinct from old.inscripcion_plazas)
  execute function private.salidas_hueco_inscripcion();

-- `public.mis_avisos`: copia de la migración 78 con un solo cambio, el aviso de hueco usa `salida_completa`.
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
  -- Salidas en las que espero y en las que ha quedado sitio después de la última vez que abrí la salida.
  huecos as (
    select 'hueco'::text, s.id, s.titulo, 1, e.hueco_en
    from public.salida_espera e join public.salidas s on s.id = e.salida_id, yo
    where e.usuario_id = yo.id and s.club_id = p_club and s.estado = 'programada' and s.fecha > now()
      and e.hueco_en is not null
      and not private.salida_completa(s.id)
      and e.hueco_en > coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity')
  )
  select * from (
    select * from club
    union all select * from nuevas
    union all select * from canceladas
    union all select * from salidas
    union all select * from noticias
    union all select * from comentarios
    union all select * from solicitudes
    union all select * from altas
    union all select * from huecos
  ) todo
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc
$$;
