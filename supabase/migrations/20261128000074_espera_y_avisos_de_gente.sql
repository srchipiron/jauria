-- Jauría · lista de espera, avisos de gente nueva para quien lleva el club y «Quiero unirme» sin repetidos
-- (auditoría por roles del 28/11/2026; pedido por el dueño: «avisar a la junta cuando alguien pide entrar o entra por
-- el enlace» y «lista de espera en las salidas completas»).
--
--   1. `salida_espera`: en una salida completa, «Avísame si queda sitio». Al apuntarse se sale sola de la lista. El
--      aviso de que hay hueco lo calcula `mis_avisos` (tipo `hueco`) y la app manda además un correo al quedar sitio.
--   2. `mis_avisos` da a quien gestiona la gente (`socios.gestionar`) dos avisos nuevos: `solicitud` (alguien ha
--      pedido entrar desde la web) y `altas` (gente que ha entrado, por ejemplo con el enlace abierto). Se dan por
--      vistos al abrir el panel (canal `gente` de `chat_vistos`, con el club como referencia).
--   3. «Quiero unirme» dos veces con el mismo email: la segunda no se guarda (sin error: quien la manda ve lo mismo).
-- Errores nuevos (HINT): JAU085 (lista de espera solo en salidas completas y futuras, para quien puede apuntarse).

-- ---------------------------------------------------------------------------------------------
-- 1. Lista de espera
-- ---------------------------------------------------------------------------------------------
create table public.salida_espera (
  salida_id uuid not null references public.salidas (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  creado_en timestamptz not null default now(),
  -- Cuándo quedó sitio por última vez desde que espera (lo pone la base de datos al borrarse alguien).
  hueco_en timestamptz,
  primary key (salida_id, usuario_id)
);
comment on table public.salida_espera is 'Lista de espera de las salidas completas. El club y `hueco_en` los pone la base de datos; al apuntarse se quita solo.';
create index salida_espera_usuario_idx on public.salida_espera (usuario_id);
create index salida_espera_club_idx on public.salida_espera (club_id);

create function private.espera_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null
     or v_salida.estado <> 'programada'
     or v_salida.fecha <= now()
     or v_salida.plazas is null
     or v_salida.apuntados < v_salida.plazas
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
create trigger a0_reglas before insert on public.salida_espera for each row execute function private.espera_reglas();

-- Quien se apunta deja de esperar.
create function private.asistencias_quita_espera()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.salida_espera e where e.salida_id = new.salida_id and e.usuario_id = new.usuario_id;
  return null;
end
$$;
create trigger z_quita_espera after insert on public.asistencias for each row execute function private.asistencias_quita_espera();

-- Alguien se borra: a quien espera se le apunta que ha quedado sitio (de ahí sale el aviso, hasta que lo vea).
create function private.asistencias_hueco()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.salida_espera e set hueco_en = now() where e.salida_id = old.salida_id;
  return null;
end
$$;
create trigger z_hueco after delete on public.asistencias for each row execute function private.asistencias_hueco();

-- Y si quien organiza sube las plazas (o las quita), también queda sitio.
create function private.salidas_hueco()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.plazas is null or new.plazas > old.plazas then
    update public.salida_espera e set hueco_en = now() where e.salida_id = new.id;
  end if;
  return null;
end
$$;
create trigger z_hueco after update of plazas on public.salidas
  for each row when (new.plazas is distinct from old.plazas) execute function private.salidas_hueco();

alter table public.salida_espera enable row level security;
revoke all on public.salida_espera from anon, authenticated;
grant select, insert, delete on public.salida_espera to authenticated;
-- La ve cada uno la suya, y quien organiza la salida o las salidas del club (para saber cuánta gente se queda fuera).
create policy "la mía y la de quien organiza" on public.salida_espera for select to authenticated
  using (usuario_id = (select auth.uid())
         or club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[])
         or exists (select 1 from public.salidas s where s.id = salida_id and s.creado_por = (select auth.uid())));
create policy "me apunto a esperar" on public.salida_espera for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy "dejo de esperar" on public.salida_espera for delete to authenticated
  using (usuario_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- 2. Avisos de gente nueva: canal `gente` en lo visto
-- ---------------------------------------------------------------------------------------------
alter table public.chat_vistos drop constraint chat_vistos_canal_check;
alter table public.chat_vistos add constraint chat_vistos_canal_check check (canal in ('general', 'junta', 'salida', 'noticia', 'gente'));

create or replace function public.marcar_visto(p_canal text, p_ref uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.chat_vistos (usuario_id, canal, ref, visto_en)
  select (select auth.uid()), p_canal, p_ref, now()
  where (select auth.uid()) is not null and p_ref is not null
    and case p_canal
      when 'general' then private.puede('privado.ver', p_ref)
      when 'junta' then private.puede('socios.gestionar', p_ref)
      when 'gente' then private.puede('socios.gestionar', p_ref)
      when 'salida' then exists (select 1 from public.salidas s where s.id = p_ref and private.puede('privado.ver', s.club_id))
      when 'noticia' then exists (select 1 from public.noticias n
                                  where n.id = p_ref and (n.club_id = any (private.mis_clubes()) or private.puede('privado.ver', n.club_id)))
      else false
    end
  on conflict (usuario_id, canal, ref) do update set visto_en = excluded.visto_en
$$;

-- Copia de `public.mis_avisos` de la migración 57 con tres partes nuevas: `solicitudes`, `altas` y `huecos`.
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
      and (s.plazas is null or s.apuntados < s.plazas)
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

-- ---------------------------------------------------------------------------------------------
-- 3. «Quiero unirme» sin repetidos
-- ---------------------------------------------------------------------------------------------
create or replace function private.solicitudes_freno()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- La misma persona (mismo email) que ya está esperando respuesta: no se guarda otra, y quien la manda no lo nota.
  -- Si esta vez llega con quién la trajo y la primera no, se le apunta a la primera (son sus puntos).
  if exists (select 1 from public.solicitudes s
             where s.club_id = new.club_id and lower(s.email) = lower(new.email) and s.estado = 'pendiente') then
    -- (Este freno va antes que `a_traido_por`, que comprueba que quien la trajo es del club: se mira aquí también.)
    if new.traido_por is not null
       and exists (select 1 from public.miembros m where m.club_id = new.club_id and m.usuario_id = new.traido_por and m.activo) then
      update public.solicitudes s set traido_por = new.traido_por
       where s.club_id = new.club_id and lower(s.email) = lower(new.email) and s.estado = 'pendiente' and s.traido_por is null;
    end if;
    return null;
  end if;
  -- Freno por club: muchas de golpe son un abuso (y cada una avisa a quien lleva la gente).
  if (select count(*) from public.solicitudes s where s.club_id = new.club_id and s.estado = 'pendiente') >= 200
     or (select count(*) from public.solicitudes s where s.club_id = new.club_id and s.creado_en > now() - interval '1 hour') >= 20 then
    raise exception 'Ya hemos recibido tu solicitud. La junta del club te contestará.' using hint = 'JAU044';
  end if;
  return new;
end
$$;
