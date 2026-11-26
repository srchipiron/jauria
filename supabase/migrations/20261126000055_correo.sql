-- Jauría · correos que manda la propia app (26/11/2026, pedido por el dueño: «todo lo referente a correo electrónico»).
--
--   · `correos_enviados`: registro de lo mandado (o no) para no repetir el mismo correo (tipo + referencia + email) y
--     no pasar del tope diario del servicio de correo (Brevo gratis: 300 al día). Nadie lo lee desde la app: solo el
--     servidor con la clave de servicio. Se borra a los 90 días (pg_cron `jauria-borrar-correos`).
--   · `preferencias_correo`: qué correos quiere cada uno (salidas, recordatorios, cosas del club) o ninguno, y un
--     `token` para darse de baja desde el propio correo sin entrar. Sin fila, todo encendido.
--   · `public.correo_destinatarios(usuarios[])`: email, nombre y preferencias de cada uno. Solo para el servidor
--     (service_role): los emails no salen nunca hacia el navegador.
--   · `public.correo_baja(token, tipo)` y `public.correo_baja_ver(token)`: darse de baja sin sesión (enlace del correo).
-- Errores nuevos (HINT): ninguno.

create table public.correos_enviados (
  id bigint generated always as identity primary key,
  creado_en timestamptz not null default now(),
  tipo text not null check (char_length(tipo) between 1 and 40),
  ref text check (char_length(ref) <= 120),
  usuario_id uuid references public.perfiles (id) on delete set null,
  email text not null check (char_length(email) <= 200),
  estado text not null check (estado in ('enviado', 'error', 'omitido')),
  detalle text check (char_length(detalle) <= 300)
);
comment on table public.correos_enviados is 'Correos que ha mandado la app (o no, y por qué). Para no repetir y no pasar del tope diario. Se borra a los 90 días.';
create unique index correos_enviados_una_vez on public.correos_enviados (tipo, ref, email) where estado = 'enviado';
create index correos_enviados_creado_en_idx on public.correos_enviados (creado_en);
create index correos_enviados_usuario_id_idx on public.correos_enviados (usuario_id);
alter table public.correos_enviados enable row level security;
revoke all on public.correos_enviados from public, anon, authenticated;

create table public.preferencias_correo (
  usuario_id uuid primary key default auth.uid() references public.perfiles (id) on delete cascade,
  salidas boolean not null default true,
  recordatorios boolean not null default true,
  club boolean not null default true,
  todo boolean not null default true,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  cambiado_en timestamptz not null default now()
);
comment on table public.preferencias_correo is 'Qué correos quiere cada uno: salidas nuevas y canceladas, recordatorios del día antes, cosas del club (bienvenida, respuestas). `todo` = false apaga todos. Sin fila, todo encendido.';
alter table public.preferencias_correo enable row level security;
revoke all on public.preferencias_correo from public, anon, authenticated;
grant select, insert on public.preferencias_correo to authenticated;
grant update (salidas, recordatorios, club, todo, cambiado_en) on public.preferencias_correo to authenticated;
create policy "mis preferencias de correo" on public.preferencias_correo for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy "crear mis preferencias de correo" on public.preferencias_correo for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy "cambiar mis preferencias de correo" on public.preferencias_correo for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- Para el servidor: email, nombre visible y preferencias (crea la fila de preferencias si falta, para tener su token).
-- Quien está suspendido no recibe nada.
create function public.correo_destinatarios(p_usuarios uuid[])
returns table (usuario_id uuid, email text, nombre text, salidas boolean, recordatorios boolean, club boolean, todo boolean, token text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  insert into public.preferencias_correo (usuario_id)
  select p.id from public.perfiles p where p.id = any (p_usuarios)
  on conflict (usuario_id) do nothing;

  return query
  select u.id, u.email::text, coalesce(nullif(btrim(pe.mote), ''), pe.nombre), pc.salidas, pc.recordatorios, pc.club, pc.todo, pc.token
  from auth.users u
  join public.perfiles pe on pe.id = u.id
  join public.preferencias_correo pc on pc.usuario_id = u.id
  where u.id = any (p_usuarios) and u.email is not null and (u.banned_until is null or u.banned_until < now());
end
$$;
revoke execute on function public.correo_destinatarios(uuid[]) from public, anon, authenticated;
grant execute on function public.correo_destinatarios(uuid[]) to service_role;

-- Darse de baja desde el correo (sin sesión): con el token, apaga ese tipo (o todos con 'todo').
create function public.correo_baja(p_token text, p_tipo text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_n int;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{48}$' or p_tipo is null or p_tipo not in ('salidas', 'recordatorios', 'club', 'todo') then
    return false;
  end if;
  update public.preferencias_correo set
    salidas = case when p_tipo = 'salidas' then false else salidas end,
    recordatorios = case when p_tipo = 'recordatorios' then false else recordatorios end,
    club = case when p_tipo = 'club' then false else club end,
    todo = case when p_tipo = 'todo' then false else todo end,
    cambiado_en = now()
  where token = p_token;
  get diagnostics v_n = row_count;
  return v_n > 0;
end
$$;
revoke execute on function public.correo_baja(text, text) from public;
grant execute on function public.correo_baja(text, text) to anon, authenticated;

-- Lo que tiene puesto (para la pantalla de baja), sin decir de quién es.
create function public.correo_baja_ver(p_token text)
returns table (salidas boolean, recordatorios boolean, club boolean, todo boolean)
language sql stable security definer set search_path = '' as $$
  select pc.salidas, pc.recordatorios, pc.club, pc.todo from public.preferencias_correo pc
  where p_token ~ '^[0-9a-f]{48}$' and pc.token = p_token;
$$;
revoke execute on function public.correo_baja_ver(text) from public;
grant execute on function public.correo_baja_ver(text) to anon, authenticated;

-- Se guardan 90 días.
select cron.schedule('jauria-borrar-correos', '25 4 * * *',
  $$delete from public.correos_enviados where creado_en < now() - interval '90 days'$$);
