-- Jauría · el muro de pegatinas (15/12/2026, pedido por el dueño: «permite que cualquier club ponga su pegatina,
-- antes tengo yo que aceptarla»).
--
-- Cada club o grupo puede subir su pegatina (la imagen de la pegatina que lleváis en el casco o en la moto). No se ve
-- en ningún sitio hasta que la administración de Jauría la acepta; entonces sale en el «muro de pegatinas» de la
-- portada de Jauría. Una por club: si suben otra, vuelve a quedar pendiente hasta que se acepte.
--
-- - `pegatinas`: solo por funciones. La ve quien administra el club (para saber cómo va) y nadie más.
-- - `poner_pegatina` / `quitar_pegatina`: quien administra el club (`club.administrar`).
-- - `admin_pegatinas` / `admin_revisar_pegatina`: solo la administración. Al aceptar, el equipo deja un mensaje en el
--   chat general del club (como al revisar un club nuevo, migración 152).
-- - `muro_de_pegatinas`: lo público. Solo las aceptadas de clubes en marcha, revisados y no privados.
--
-- Error nuevo (HINT):
--   JAU158  La pegatina no vale (sin permiso, imagen que no es del club o motivo demasiado largo)

create table public.pegatinas (
  club_id uuid primary key references public.clubes (id) on delete cascade,
  ruta text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada')),
  enviada_en timestamptz not null default now(),
  revisada_en timestamptz,
  motivo text check (char_length(motivo) <= 200)
);
comment on table public.pegatinas is 'La pegatina de cada club para el muro de la portada. Solo se ve cuando la administración la acepta.';

alter table public.pegatinas enable row level security;
grant select on public.pegatinas to authenticated;
create policy "la ve quien administra el club" on public.pegatinas for select to authenticated
  using (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));

-- ---------------------------------------------------------------------------------------------- El club
-- Pone (o cambia) la pegatina: queda pendiente. Devuelve la imagen anterior para que el servidor la borre.
create function public.poner_pegatina(p_club uuid, p_ruta text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_antes text;
begin
  if (select auth.uid()) is null or not private.puede('club.administrar', p_club) then
    raise exception 'Solo quien lo lleva puede poner la pegatina.' using hint = 'JAU158';
  end if;
  if p_ruta is null or p_ruta not like p_club::text || '/%'
     or not exists (select 1 from public.imagenes i where i.ruta = p_ruta) then
    raise exception 'La imagen de la pegatina tiene que ser vuestra: súbela otra vez.' using hint = 'JAU158';
  end if;
  select p.ruta into v_antes from public.pegatinas p where p.club_id = p_club for update;
  insert into public.pegatinas (club_id, ruta) values (p_club, p_ruta)
  on conflict (club_id) do update
    set ruta = excluded.ruta, estado = 'pendiente', enviada_en = now(), revisada_en = null, motivo = null;
  return nullif(v_antes, p_ruta);
end
$$;
revoke all on function public.poner_pegatina(uuid, text) from public, anon;
grant execute on function public.poner_pegatina(uuid, text) to authenticated;

-- La quita del muro (y de la cola). Devuelve su imagen para borrarla.
create function public.quitar_pegatina(p_club uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_ruta text;
begin
  if (select auth.uid()) is null or not private.puede('club.administrar', p_club) then
    raise exception 'Solo quien lo lleva puede quitar la pegatina.' using hint = 'JAU158';
  end if;
  delete from public.pegatinas p where p.club_id = p_club returning p.ruta into v_ruta;
  return v_ruta;
end
$$;
revoke all on function public.quitar_pegatina(uuid) from public, anon;
grant execute on function public.quitar_pegatina(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------- La administración
-- Las pendientes primero (las más antiguas arriba), luego las demás.
create function public.admin_pegatinas()
returns table (club_id uuid, slug text, nombre text, tipo text, ruta text, estado text, enviada_en timestamptz, motivo text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.es_admin() then
    raise exception 'Solo la administración de Jauría puede hacer esto.' using hint = 'JAU090';
  end if;
  return query
  select p.club_id, c.slug, c.nombre, c.tipo::text, p.ruta, p.estado, p.enviada_en, p.motivo
  from public.pegatinas p join public.clubes c on c.id = p.club_id
  order by (p.estado = 'pendiente') desc, case when p.estado = 'pendiente' then p.enviada_en end, p.enviada_en desc;
end
$$;
revoke all on function public.admin_pegatinas() from public, anon;
grant execute on function public.admin_pegatinas() to authenticated;

create function public.admin_revisar_pegatina(p_club uuid, p_aceptar boolean, p_motivo text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_nombre text;
  v_tipo text;
  v_estado text;
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
begin
  select c.nombre, c.tipo::text, p.estado into v_nombre, v_tipo, v_estado
  from public.pegatinas p join public.clubes c on c.id = p.club_id where p.club_id = p_club for update of p;
  if v_estado is null then
    raise exception 'Esa pegatina ya no está: la han quitado.' using hint = 'JAU158';
  end if;
  if char_length(coalesce(v_motivo, '')) > 200 then
    raise exception 'El motivo no puede pasar de 200 letras.' using hint = 'JAU158';
  end if;
  update public.pegatinas
  set estado = case when p_aceptar then 'aceptada' else 'rechazada' end,
      revisada_en = now(),
      motivo = case when p_aceptar then null else v_motivo end
  where club_id = p_club;
  -- Al aceptarla (solo si no lo estaba ya: un doble toque no repite el mensaje), se lo dice el equipo por su chat.
  if p_aceptar and v_estado <> 'aceptada' then
    insert into public.chat_mensajes (club_id, canal, autor_id, texto)
    values (p_club, 'general', v_yo,
      'Hola, soy del equipo de Jauría. Vuestra pegatina ya está en el muro de pegatinas de la portada de Jauría. ¡Buenas rutas!');
  end if;
  perform private.anotar(v_yo, case when p_aceptar then 'Pegatina aceptada' else 'Pegatina rechazada' end,
    jsonb_build_object('club', v_nombre, 'motivo', v_motivo));
end
$$;
revoke all on function public.admin_revisar_pegatina(uuid, boolean, text) from public, anon;
grant execute on function public.admin_revisar_pegatina(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------------------------- Lo público
-- El muro: las aceptadas de clubes que se pueden ver (en marcha, revisados y no privados). Las últimas aceptadas, antes.
create function public.muro_de_pegatinas()
returns table (slug text, nombre text, ruta text)
language sql stable security definer set search_path = '' as $$
  select c.slug, c.nombre, p.ruta
  from public.pegatinas p join public.clubes c on c.id = p.club_id
  where p.estado = 'aceptada' and c.activo and c.revisado and not c.privado
  order by p.revisada_en desc nulls last
  limit 120
$$;
revoke all on function public.muro_de_pegatinas() from public;
grant execute on function public.muro_de_pegatinas() to anon, authenticated;
