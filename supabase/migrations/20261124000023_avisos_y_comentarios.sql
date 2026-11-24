-- Jauría · avisos de lo que no has visto y comentarios en las noticias.
--
-- · Comentarios en las noticias: un canal más del chat, `noticia` (uno por noticia, `noticia_id`). Lo leen y
--   escriben quienes ven lo privado del club. Moderan quien gestiona socios y quien publica noticias.
-- · `chat_vistos`: hasta cuándo ha visto cada uno cada conversación (chat general, junta, dudas de una salida,
--   una noticia y sus comentarios). Lo pone `public.marcar_visto` al abrir la pantalla.
-- · `preferencias_avisos`: qué avisos quiere cada uno (todo encendido de partida), si quiere el número en el
--   icono de la app y si quiere aviso en la pantalla del móvil.
-- · `public.mis_avisos(club)`: la lista de lo que hay sin ver en un club, según sus preferencias.

-- ---------------------------------------------------------------------------------------------
-- Comentarios en las noticias: canal `noticia`
-- ---------------------------------------------------------------------------------------------
alter table public.chat_mensajes drop constraint if exists chat_mensajes_canal_check;
alter table public.chat_mensajes
  add column noticia_id uuid references public.noticias (id) on delete cascade,
  add constraint chat_mensajes_canal_check check (canal in ('general', 'junta', 'salida', 'noticia')),
  add constraint chat_mensajes_noticia_check check ((canal = 'noticia') = (noticia_id is not null));
comment on column public.chat_mensajes.noticia_id is 'Solo en el canal `noticia`: de qué noticia es el comentario.';
create index chat_mensajes_noticia_idx on public.chat_mensajes (noticia_id, creado_en desc) where noticia_id is not null;

create or replace function private.puede_en_canal(p_club uuid, p_canal text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_canal
    when 'general' then private.puede('privado.ver', p_club)
    when 'salida' then private.puede('privado.ver', p_club)
    when 'noticia' then private.puede('privado.ver', p_club)
    when 'junta' then private.puede('socios.gestionar', p_club)
    else false
  end
$$;

-- El club de un comentario es el de su noticia (como el de un mensaje de salida es el de la salida).
create or replace function private.chat_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.creado_en := now();
    if new.salida_id is not null then
      select s.club_id into new.club_id from public.salidas s where s.id = new.salida_id;
    elsif new.noticia_id is not null then
      select n.club_id into new.club_id from public.noticias n where n.id = new.noticia_id;
    end if;
    return new;
  end if;
  if new.club_id <> old.club_id or new.canal <> old.canal or new.autor_id <> old.autor_id
     or new.salida_id is distinct from old.salida_id or new.noticia_id is distinct from old.noticia_id then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  return new;
end
$$;

drop policy "borrar lo mío o moderar" on public.chat_mensajes;
create policy "borrar lo mío o moderar" on public.chat_mensajes for delete to authenticated
  using (private.puede_en_canal(club_id, canal)
         and (autor_id = (select auth.uid())
              or private.puede('socios.gestionar', club_id)
              or (canal = 'salida' and private.puede('salidas.organizar', club_id))
              or (canal = 'noticia' and private.puede('noticias.publicar', club_id))));

-- ---------------------------------------------------------------------------------------------
-- Hasta dónde ha visto cada uno
-- ---------------------------------------------------------------------------------------------
create table public.chat_vistos (
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  canal text not null check (canal in ('general', 'junta', 'salida', 'noticia')),
  -- general y junta: el club · salida: la salida · noticia: la noticia.
  ref uuid not null,
  visto_en timestamptz not null default now(),
  primary key (usuario_id, canal, ref)
);
comment on table public.chat_vistos is 'Hasta cuándo ha visto cada uno cada conversación. `ref`: el club (general, junta), la salida o la noticia.';

alter table public.chat_vistos enable row level security;
revoke all on public.chat_vistos from anon, authenticated;
grant select on public.chat_vistos to authenticated;
create policy "las mías" on public.chat_vistos for select to authenticated
  using (usuario_id = (select auth.uid()));

-- Marca una conversación como vista ahora. Solo toca las marcas propias, y solo de conversaciones que existen y que
-- quien llama puede ver (no se llena la tabla con referencias inventadas). Sin sesión no hace nada.
create function public.marcar_visto(p_canal text, p_ref uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.chat_vistos (usuario_id, canal, ref, visto_en)
  select (select auth.uid()), p_canal, p_ref, now()
  where (select auth.uid()) is not null and p_ref is not null
    and case p_canal
      when 'general' then private.puede('privado.ver', p_ref)
      when 'junta' then private.puede('socios.gestionar', p_ref)
      when 'salida' then exists (select 1 from public.salidas s where s.id = p_ref and private.puede('privado.ver', s.club_id))
      when 'noticia' then exists (select 1 from public.noticias n
                                  where n.id = p_ref and (n.club_id = any (private.mis_clubes()) or private.puede('privado.ver', n.club_id)))
      else false
    end
  on conflict (usuario_id, canal, ref) do update set visto_en = excluded.visto_en
$$;
revoke all on function public.marcar_visto(text, uuid) from public, anon;
grant execute on function public.marcar_visto(text, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Qué avisos quiere cada uno
-- ---------------------------------------------------------------------------------------------
create table public.preferencias_avisos (
  usuario_id uuid primary key default auth.uid() references public.perfiles (id) on delete cascade,
  chat_general boolean not null default true,
  chat_junta boolean not null default true,
  chat_salidas boolean not null default true,
  noticias boolean not null default true,
  comentarios boolean not null default true,
  en_el_icono boolean not null default true,
  en_pantalla boolean not null default false,
  actualizado_en timestamptz not null default now()
);
comment on table public.preferencias_avisos is 'Qué avisos quiere cada uno. Sin fila: todo encendido menos el aviso en la pantalla del móvil.';

alter table public.preferencias_avisos enable row level security;
revoke all on public.preferencias_avisos from anon, authenticated;
grant select, insert, update on public.preferencias_avisos to authenticated;
create policy "las mías" on public.preferencias_avisos for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy "las pongo yo" on public.preferencias_avisos for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy "las cambio yo" on public.preferencias_avisos for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Lo que hay sin ver en un club
-- ---------------------------------------------------------------------------------------------
-- Una fila por conversación con algo nuevo de otros. Lo que no puede leer lo quita la RLS (se ejecuta con los
-- permisos de quien pregunta). Solo cuenta lo de los últimos 30 días y, en los chats, lo de después de su alta.
--   tipo general | junta     mensajes nuevos en el chat del club
--   tipo salida              dudas nuevas de una salida que sigue (va, la organiza o ha escrito en ella)
--   tipo noticia             noticia que no ha abierto ni marcado como leída
--   tipo comentarios         comentarios nuevos en una noticia que sigue (la abrió, la escribió o comentó)
create function public.mis_avisos(p_club uuid)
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
revoke all on function public.mis_avisos(uuid) from public, anon;
grant execute on function public.mis_avisos(uuid) to authenticated;
