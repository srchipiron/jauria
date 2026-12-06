-- 115: avisos con la app cerrada (avisos push, v0.65.0; pedido por el dueño el 6/12/2026: «arregla esto», de la APK).
--
-- Quien marca «Aviso en la pantalla del móvil» (`preferencias_avisos.en_pantalla`) y lo permite en el móvil deja aquí su
-- suscripción (la da el navegador: una dirección del servicio de avisos de Google, Apple o Mozilla y dos claves). Cuando
-- pasa algo en un club (mensaje, noticia, salida nueva o anulada, solicitud, hueco en la lista de espera), un
-- disparador apunta a quién hay que avisar en `private.empujes` (una fila por persona y club, se juntan) y llama a la
-- app (`/api/avisos/empujar`, con pg_net, después de guardar). La app saca la cola y manda a cada móvil solo el club:
-- el aviso no lleva el texto. El móvil pregunta entonces a Jauría qué hay sin ver (`mis_avisos`, con su sesión), así
-- que lo que se ve lo siguen decidiendo las mismas reglas de siempre.
--
-- Dónde llamar a la app y las claves del servicio de avisos (VAPID) están en la caja fuerte (Vault): `avisos_url` y
-- `avisos_vapid`. Sin `avisos_url` (en el ordenador) no se llama a nadie y la cola se queda para las pruebas.

create extension if not exists pg_net with schema extensions;

-- Las suscripciones: una por móvil (o navegador). Si en un móvil entra otra cuenta, la suscripción pasa a ella.
create table public.suscripciones_avisos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 1 and 200),
  auth text not null check (length(auth) between 1 and 100),
  creada_en timestamptz not null default now()
);
comment on table public.suscripciones_avisos is 'Móviles que reciben avisos con la app cerrada. Las pone `guardar_suscripcion_avisos`; las quita uno mismo o la app si el servicio dice que ya no existe.';
create index suscripciones_avisos_usuario_idx on public.suscripciones_avisos (usuario_id);

alter table public.suscripciones_avisos enable row level security;
revoke all on public.suscripciones_avisos from anon, authenticated;
grant select, delete on public.suscripciones_avisos to authenticated;
create policy "las mías" on public.suscripciones_avisos for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy "las quito yo" on public.suscripciones_avisos for delete to authenticated
  using (usuario_id = (select auth.uid()));

-- Guardar (o pasar a mí) la suscripción de este móvil. Como mucho 10 por persona: se quitan las más viejas.
create function public.guardar_suscripcion_avisos(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
begin
  if v_yo is null then
    raise exception 'Tienes que entrar en tu cuenta.' using hint = 'JAU120';
  end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000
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
$$;
revoke all on function public.guardar_suscripcion_avisos(text, text, text) from public, anon;
grant execute on function public.guardar_suscripcion_avisos(text, text, text) to authenticated;

-- La cola: a quién hay que avisar de qué club. Se juntan: diez mensajes seguidos, un aviso.
create table private.empujes (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  en timestamptz not null default now(),
  primary key (usuario_id, club_id)
);
create index empujes_club_idx on private.empujes (club_id);
comment on table private.empujes is 'Avisos con la app cerrada por mandar (persona y club). La saca `public.sacar_empujes` (solo la app, con su clave de servicio).';

-- ¿Puede esta persona (no quien está conectado) esto en este club? Como `puede_como_miembro`, pero para otro.
create function private.miembro_puede(p_usuario uuid, p_permiso text, p_club uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  with m as (
    select m.rol
    from public.miembros m join public.clubes c on c.id = m.club_id
    where m.usuario_id = p_usuario and m.club_id = p_club and m.activo and c.activo
  )
  select coalesce(
    (select pm.concedido from public.permisos_miembro pm, m
     where pm.club_id = p_club and pm.usuario_id = p_usuario and pm.permiso = p_permiso),
    exists (select 1 from m join public.permisos_rol pr on pr.club_id = p_club and pr.rol = m.rol and pr.permiso = p_permiso),
    false
  )
$$;
revoke execute on function private.miembro_puede(uuid, text, uuid) from public, anon, authenticated;

-- Apuntar en la cola a esas personas (solo a quien tiene un móvil suscrito y el aviso en pantalla encendido, y nunca a
-- quien lo ha provocado) y llamar a la app para que los mande.
create function private.empujar(p_club uuid, p_usuarios uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_cuantos int;
begin
  insert into private.empujes (usuario_id, club_id)
  select distinct u, p_club
  from unnest(p_usuarios) u
  where u is not null and u is distinct from (select auth.uid())
    and exists (select 1 from public.suscripciones_avisos s where s.usuario_id = u)
    and exists (select 1 from public.preferencias_avisos p where p.usuario_id = u and p.en_pantalla)
  on conflict (usuario_id, club_id) do update set en = now();
  get diagnostics v_cuantos = row_count;
  if v_cuantos = 0 then
    return;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'avisos_url';
  if v_url is not null then
    -- pg_net manda la llamada después de guardar, sin esperar: si la app no contesta, la cola se vacía en la siguiente.
    perform net.http_post(url := v_url, body := '{}'::jsonb, headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 5000);
  end if;
exception
  -- Un aviso que no sale nunca impide guardar el mensaje o la salida.
  when others then
    raise warning 'Avisos con la app cerrada: %', sqlerrm;
end
$$;
revoke execute on function private.empujar(uuid, uuid[]) from public, anon, authenticated;

-- Los miembros activos de un club (con o sin un permiso).
create function private.miembros_de(p_club uuid, p_permiso text default null)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.usuario_id), '{}')
  from public.miembros m
  where m.club_id = p_club and m.activo
    and (p_permiso is null or private.miembro_puede(m.usuario_id, p_permiso, p_club))
$$;
revoke execute on function private.miembros_de(uuid, text) from public, anon, authenticated;

-- Quién quiere saber de qué (lo mismo que mira `mis_avisos`; allí se vuelve a mirar todo antes de enseñarlo).
create function private.empujar_por_cambio()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_a uuid[];
begin
  if tg_table_name = 'chat_mensajes' then
    if new.canal = 'general' then
      select coalesce(array_agg(u), '{}') into v_a from unnest(private.miembros_de(new.club_id, 'privado.ver')) u
      where not exists (select 1 from public.preferencias_avisos p where p.usuario_id = u and not p.chat_general);
    elsif new.canal = 'junta' then
      select coalesce(array_agg(u), '{}') into v_a from unnest(private.miembros_de(new.club_id, 'socios.gestionar')) u
      where not exists (select 1 from public.preferencias_avisos p where p.usuario_id = u and not p.chat_junta);
    elsif new.canal = 'salida' then
      select coalesce(array_agg(distinct u), '{}') into v_a from (
        select s.creado_por as u from public.salidas s where s.id = new.salida_id
        union select a.usuario_id from public.asistencias a where a.salida_id = new.salida_id
        union select m.autor_id from public.chat_mensajes m where m.salida_id = new.salida_id
      ) x
      where not exists (select 1 from public.preferencias_avisos p where p.usuario_id = x.u and not p.chat_salidas);
    elsif new.canal = 'noticia' then
      select coalesce(array_agg(distinct u), '{}') into v_a from (
        select n.autor_id as u from public.noticias n where n.id = new.noticia_id
        union select m.autor_id from public.chat_mensajes m where m.noticia_id = new.noticia_id
        union select v.usuario_id from public.chat_vistos v where v.canal = 'noticia' and v.ref = new.noticia_id
      ) x
      where not exists (select 1 from public.preferencias_avisos p where p.usuario_id = x.u and not p.comentarios);
    end if;
  elsif tg_table_name = 'noticias' then
    select coalesce(array_agg(u), '{}') into v_a from unnest(private.miembros_de(new.club_id, 'privado.ver')) u
    where not exists (select 1 from public.preferencias_avisos p where p.usuario_id = u and not p.noticias);
  elsif tg_table_name = 'salidas' then
    if tg_op = 'INSERT' and new.estado = 'programada' then
      v_a := private.miembros_de(new.club_id, 'salidas.apuntarse');
    elsif tg_op = 'UPDATE' and new.estado = 'cancelada' and old.estado is distinct from 'cancelada' then
      select coalesce(array_agg(a.usuario_id), '{}') into v_a from public.asistencias a where a.salida_id = new.id;
    end if;
  elsif tg_table_name = 'solicitudes' then
    v_a := private.miembros_de(new.club_id, 'socios.gestionar');
  elsif tg_table_name = 'salida_espera' then
    if new.hueco_en is not null and old.hueco_en is distinct from new.hueco_en then
      v_a := array[new.usuario_id];
    end if;
  end if;
  if coalesce(cardinality(v_a), 0) > 0 then
    perform private.empujar(new.club_id, v_a);
  end if;
  return null;
end
$$;
revoke execute on function private.empujar_por_cambio() from public, anon, authenticated;

create trigger zz_empujar after insert on public.chat_mensajes
  for each row execute function private.empujar_por_cambio();
create trigger zz_empujar after insert on public.noticias
  for each row execute function private.empujar_por_cambio();
create trigger zz_empujar after insert or update of estado on public.salidas
  for each row execute function private.empujar_por_cambio();
create trigger zz_empujar after insert on public.solicitudes
  for each row execute function private.empujar_por_cambio();
create trigger zz_empujar after update of hueco_en on public.salida_espera
  for each row execute function private.empujar_por_cambio();

-- Para la app (clave de servicio): sacar la cola con las suscripciones de cada uno y la dirección del club.
create function public.sacar_empujes()
returns table (club text, endpoint text, p256dh text, auth text)
language sql security definer set search_path = '' as $$
  with fuera as (
    delete from private.empujes e
    where (e.usuario_id, e.club_id) in (select usuario_id, club_id from private.empujes order by en limit 500 for update skip locked)
    returning e.usuario_id, e.club_id
  )
  select c.slug, s.endpoint, s.p256dh, s.auth
  from fuera f
  join public.clubes c on c.id = f.club_id
  join public.suscripciones_avisos s on s.usuario_id = f.usuario_id
$$;
revoke all on function public.sacar_empujes() from public, anon, authenticated;
grant execute on function public.sacar_empujes() to service_role;

-- Para la app: el servicio dice que esa suscripción ya no existe (el móvil la quitó o desinstaló la app).
create function public.quitar_suscripcion_avisos(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from public.suscripciones_avisos where endpoint = p_endpoint
$$;
revoke all on function public.quitar_suscripcion_avisos(text) from public, anon, authenticated;
grant execute on function public.quitar_suscripcion_avisos(text) to service_role;

-- Para la app: las claves del servicio de avisos (VAPID). La primera vez las crea la app y las guarda aquí.
create function public.claves_de_avisos()
returns jsonb language sql security definer set search_path = '' as $$
  select decrypted_secret::jsonb from vault.decrypted_secrets where name = 'avisos_vapid' limit 1
$$;
revoke all on function public.claves_de_avisos() from public, anon, authenticated;
grant execute on function public.claves_de_avisos() to service_role;

create function public.guardar_claves_de_avisos(p_claves jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_hay jsonb;
begin
  -- Solo una vez: si ya hay, se quedan las que había (y se devuelven), para no dejar sin avisos a los ya suscritos.
  perform pg_advisory_xact_lock(hashtext('avisos_vapid'));
  select decrypted_secret::jsonb into v_hay from vault.decrypted_secrets where name = 'avisos_vapid' limit 1;
  if v_hay is not null then
    return v_hay;
  end if;
  if p_claves ->> 'publica' is null or p_claves ->> 'privada' is null then
    raise exception 'Faltan las claves de los avisos.' using hint = 'JAU120';
  end if;
  perform vault.create_secret(p_claves::text, 'avisos_vapid', 'Claves de los avisos con la app cerrada (VAPID). No borrar: sin ellas nadie recibe avisos hasta volver a permitirlos.');
  return p_claves;
end
$$;
revoke all on function public.guardar_claves_de_avisos(jsonb) from public, anon, authenticated;
grant execute on function public.guardar_claves_de_avisos(jsonb) to service_role;
