-- Jauría · la sede del club (10/12/2026; pedido de Javi a partir de lo que le enseñó otro club).
--
-- Para los clubes que tienen local. Lo enciende quien administra el club en «Web del club» (`clubes.sede_activa`).
--
-- Como pidió Javi: «llevar un registro y que en la app aparezca que la sede está abierta o cerrada».
-- - **Abrir y cerrar con un toque:** quien tiene llave (`sede_llaves`, la da la junta) o la junta. Queda apuntado
--   quién abrió y cuándo, y quién cerró y cuándo (`sede_aperturas`, el registro).
-- - **Si nadie cierra,** se cierra sola a su hora: la que se elija o, si no, a las 3 de la madrugada (como mucho 18 h).
--   Lo hace `private.sede_cerrar_caducadas`, que llaman todas las funciones y un cron cada 10 minutos.
-- - Los del club ven «Sede abierta» o «Sede cerrada» en la app; si el club quiere (`clubes.sede_en_la_web`), su web
--   pública enseña «Abierto ahora».
-- - El registro se borra al año.
--
-- Sin cerradura de verdad: si un club pone un relé en la puerta, se engancha a `sede_abrir` más adelante.
--
-- Errores nuevos (HINT):
--   JAU142  El club no tiene encendida la sede
--   JAU143  Hora de cierre fuera de lo normal (de 15 minutos a 18 horas desde ahora)
--   JAU145  Solo abre y cierra quien tiene llave o la junta

alter table public.clubes
  add column sede_activa boolean not null default false,
  add column sede_en_la_web boolean not null default false;
comment on column public.clubes.sede_activa is 'El club usa «Sede»: abrir y cerrar el local, con su registro.';
comment on column public.clubes.sede_en_la_web is 'La web pública del club enseña «Abierto ahora» cuando la sede está abierta.';
grant select (sede_activa, sede_en_la_web) on public.clubes to anon;

-- ---------------------------------------------------------------------------------------------- Tablas
create table public.sede_llaves (
  club_id uuid not null references public.clubes (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  dada_en timestamptz not null default now(),
  primary key (club_id, usuario_id)
);
comment on table public.sede_llaves is 'Quién tiene llave de la sede del club (abre y cierra). La da y la quita la junta.';
create index sede_llaves_usuario_idx on public.sede_llaves (usuario_id);

create table public.sede_aperturas (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  abierta_por uuid references public.perfiles (id) on delete set null,
  abierta_en timestamptz not null default now(),
  hasta timestamptz not null,
  cerrada_en timestamptz,
  cerrada_por uuid references public.perfiles (id) on delete set null
);
comment on table public.sede_aperturas is 'Cada vez que se abre la sede: quién, hasta cuándo y cuándo se cerró (solo por sede_abrir y sede_cerrar).';
create index sede_aperturas_club_idx on public.sede_aperturas (club_id, abierta_en desc);
create unique index sede_aperturas_una_abierta on public.sede_aperturas (club_id) where cerrada_en is null;
create index sede_aperturas_abierta_por_idx on public.sede_aperturas (abierta_por);
create index sede_aperturas_cerrada_por_idx on public.sede_aperturas (cerrada_por);


-- ---------------------------------------------------------------------------------------------- Quién ve y toca qué
alter table public.sede_llaves enable row level security;
alter table public.sede_aperturas enable row level security;
grant select, delete on public.sede_llaves to authenticated;
grant insert (club_id, usuario_id) on public.sede_llaves to authenticated;
grant select on public.sede_aperturas to authenticated;

create policy "las ven los del club" on public.sede_llaves for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]) or (select private.es_admin()));
create policy "las da la junta" on public.sede_llaves for insert to authenticated
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
              and exists (select 1 from public.miembros m where m.club_id = sede_llaves.club_id and m.usuario_id = sede_llaves.usuario_id));
create policy "las quita la junta" on public.sede_llaves for delete to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]) or (select private.es_admin()));
create policy "las ven los del club" on public.sede_aperturas for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]) or (select private.es_admin()));

create trigger zz_registro_admin after insert or delete on public.sede_llaves
  for each row execute function private.anotar_admin_en_club('llave de la sede', 'socios.gestionar');

-- ---------------------------------------------------------------------------------------------- Ayudas
-- Cierra lo que ha pasado de su hora (de un club o de todos): se queda como cerrada a esa hora, sin nadie.
create function private.sede_cerrar_caducadas(p_club uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.sede_aperturas a set cerrada_en = a.hasta
  where a.cerrada_en is null and a.hasta <= now() and (p_club is null or a.club_id = p_club);
end
$$;
revoke all on function private.sede_cerrar_caducadas(uuid) from public;

create function private.sede_tiene_llave(p_club uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.puede('socios.gestionar', p_club)
      or (private.puede('privado.ver', p_club)
          and exists (select 1 from public.sede_llaves l where l.club_id = p_club and l.usuario_id = (select auth.uid())))
$$;
revoke all on function private.sede_tiene_llave(uuid) from public;

create function private.sede_exigir(p_club uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not private.puede('privado.ver', p_club) then
    raise exception 'No tienes acceso a este club.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.clubes c where c.id = p_club and c.sede_activa and c.tipo = 'club') then
    raise exception 'Este club no tiene encendida la sede. Se enciende en «Lo que usa el club».' using hint = 'JAU142';
  end if;
  perform private.sede_cerrar_caducadas(p_club);
end
$$;
revoke all on function private.sede_exigir(uuid) from public;

-- ---------------------------------------------------------------------------------------------- Abrir y cerrar
-- Abre la sede hasta `p_hasta` (sin hora: las 3 de la madrugada que vienen). Si ya estaba abierta, cambia la hora.
create function public.sede_abrir(p_club uuid, p_hasta timestamptz default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_ap uuid;
  v_madrid timestamp := now() at time zone 'Europe/Madrid';
begin
  perform private.sede_exigir(p_club);
  if p_hasta is null then
    p_hasta := least(((v_madrid - interval '3 hours')::date + 1 + time '03:00') at time zone 'Europe/Madrid', now() + interval '18 hours');
  end if;
  if not private.sede_tiene_llave(p_club) then
    raise exception 'Solo abre y cierra la sede quien tiene llave o la junta.' using hint = 'JAU145';
  end if;
  if p_hasta is null or p_hasta < now() + interval '15 minutes' or p_hasta > now() + interval '18 hours' then
    raise exception 'Elige hasta qué hora estará abierta (de 15 minutos a 18 horas desde ahora).' using hint = 'JAU143';
  end if;
  select a.id into v_ap from public.sede_aperturas a where a.club_id = p_club and a.cerrada_en is null for update;
  if v_ap is null then
    insert into public.sede_aperturas (club_id, abierta_por, hasta) values (p_club, v_yo, p_hasta) returning id into v_ap;
  else
    update public.sede_aperturas set hasta = p_hasta where id = v_ap;
  end if;
end
$$;
revoke all on function public.sede_abrir(uuid, timestamptz) from public, anon;
grant execute on function public.sede_abrir(uuid, timestamptz) to authenticated;

create function public.sede_cerrar(p_club uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.sede_exigir(p_club);
  if not private.sede_tiene_llave(p_club) then
    raise exception 'Solo abre y cierra la sede quien tiene llave o la junta.' using hint = 'JAU145';
  end if;
  update public.sede_aperturas set cerrada_en = now(), cerrada_por = (select auth.uid())
  where club_id = p_club and cerrada_en is null;
end
$$;
revoke all on function public.sede_cerrar(uuid) from public, anon;
grant execute on function public.sede_cerrar(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------- Cómo está
-- Para los del club: si está abierta, quién la abrió, desde cuándo, hasta cuándo y si tengo llave.
create function public.sede_estado(p_club uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_ap public.sede_aperturas;
begin
  perform private.sede_exigir(p_club);
  select * into v_ap from public.sede_aperturas a where a.club_id = p_club and a.cerrada_en is null;
  return jsonb_build_object(
    'abierta', v_ap.id is not null,
    'abierta_por', v_ap.abierta_por,
    'abierta_en', v_ap.abierta_en,
    'hasta', v_ap.hasta,
    'tengo_llave', private.sede_tiene_llave(p_club)
  );
end
$$;
revoke all on function public.sede_estado(uuid) from public, anon;
grant execute on function public.sede_estado(uuid) to authenticated;

-- Para la web pública: hasta qué hora está abierta (o nada), solo si el club lo enseña y no es privado.
create function public.sede_abierta_hasta(p_club uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select a.hasta from public.sede_aperturas a join public.clubes c on c.id = a.club_id
  where a.club_id = p_club and a.cerrada_en is null and a.hasta > now()
    and c.activo and c.sede_activa and c.sede_en_la_web and not c.privado
$$;
revoke all on function public.sede_abierta_hasta(uuid) from public;
grant execute on function public.sede_abierta_hasta(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------- Limpieza
select cron.schedule('jauria-cerrar-sedes', '*/10 * * * *', $c$select private.sede_cerrar_caducadas()$c$);
select cron.schedule('jauria-borrar-sede', '50 3 * * *',
  $c$delete from public.sede_aperturas where abierta_en < now() - interval '1 year'$c$);

-- ---------------------------------------------------------------------------------------------- Llévate tus datos
create or replace function public.mis_datos()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.mis_datos_base() || jsonb_build_object('antirrobo', coalesce((
    select jsonb_agg(jsonb_build_object('moto', m.nombre, 'bastidor', a.bastidor, 'color', a.color, 'senas', a.senas,
                                        'robada_en', a.robada_en, 'robada_donde', a.robada_donde, 'contacto', a.contacto))
    from public.motos_antirrobo a join public.motos m on m.id = a.moto_id
    where a.usuario_id = (select auth.uid())), '[]'::jsonb))
  || jsonb_build_object('peligros', coalesce((
    select jsonb_agg(jsonb_build_object('club', c.nombre, 'tipo', p.tipo, 'nota', p.nota, 'lat', p.lat, 'lon', p.lon,
                                        'foto', p.foto, 'creado_en', p.creado_en, 'caduca_en', p.caduca_en)
                     order by p.creado_en desc)
    from public.peligros p join public.clubes c on c.id = p.club_id
    where p.usuario_id = (select auth.uid())), '[]'::jsonb))
  || jsonb_build_object('sede', coalesce((
    select jsonb_agg(jsonb_build_object('club', c.nombre, 'abierta_en', a.abierta_en,
                                        'cerrada_en', case when a.cerrada_por = (select auth.uid()) then a.cerrada_en end)
                     order by a.abierta_en desc)
    from public.sede_aperturas a join public.clubes c on c.id = a.club_id
    where a.abierta_por = (select auth.uid()) or a.cerrada_por = (select auth.uid())), '[]'::jsonb))
$$;
revoke execute on function public.mis_datos() from public, anon;
grant execute on function public.mis_datos() to authenticated;

-- ---------------------------------------------------------------------------------------------- Aviso al abrirse
-- Como pidió Javi: un aviso en la app (campana y, a quien lo tenga encendido, en la pantalla del móvil), nunca por
-- correo. Cada uno lo apaga en «Avisos» (`preferencias_avisos.sede`). Se da por visto al mirar la sede o al cerrarse.
alter table public.preferencias_avisos add column sede boolean not null default true;

alter table public.chat_vistos drop constraint chat_vistos_canal_check;
alter table public.chat_vistos add constraint chat_vistos_canal_check
  check (canal in ('general', 'junta', 'salida', 'noticia', 'gente', 'socio', 'sede'));

create or replace function public.marcar_visto(p_canal text, p_ref uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.chat_vistos (usuario_id, canal, ref, visto_en)
  select (select auth.uid()), p_canal, p_ref, now()
  where (select auth.uid()) is not null and p_ref is not null
    and case p_canal
      when 'general' then private.puede('privado.ver', p_ref)
      when 'junta' then private.puede('socios.gestionar', p_ref)
      when 'gente' then private.puede('socios.gestionar', p_ref)
      when 'socio' then p_ref = any (private.mis_clubes())
      when 'sede' then private.puede('privado.ver', p_ref)
      when 'salida' then exists (select 1 from public.salidas s where s.id = p_ref and private.puede('privado.ver', s.club_id))
      when 'noticia' then exists (select 1 from public.noticias n
                                  where n.id = p_ref and (n.club_id = any (private.mis_clubes()) or private.puede('privado.ver', n.club_id)))
      else false
    end
  on conflict (usuario_id, canal, ref) do update set visto_en = excluded.visto_en
$$;

create or replace function public.mis_avisos(p_club uuid)
returns table (tipo text, ref uuid, titulo text, cuantos int, ultimo timestamptz)
language sql stable set search_path = '' as $$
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
    union all select * from socio
    union all select * from sin_punto
    union all select * from sede
  ) todo
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc
$$;

-- Al abrirse (no al cambiar la hora): a los del club que lo quieren, menos a quien la abre.
create function private.empujar_sede()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_a uuid[];
begin
  select coalesce(array_agg(u), '{}') into v_a from unnest(private.miembros_de(new.club_id, 'privado.ver')) u
  where u is distinct from new.abierta_por
    and not exists (select 1 from public.preferencias_avisos p where p.usuario_id = u and not p.sede);
  if cardinality(v_a) > 0 then
    perform private.empujar(new.club_id, v_a);
  end if;
  return null;
end
$$;
revoke execute on function private.empujar_sede() from public, anon, authenticated;
create trigger zz_empujar after insert on public.sede_aperturas
  for each row execute function private.empujar_sede();
