-- Jauría · chat del club.
--
-- Dos canales por club:
--   · `general`: lo leen y escriben quienes ven lo privado del club (socios, aspirantes, jefes de ruta, junta, presidente).
--   · `junta`: solo quienes gestionan socios (de partida, presidente y junta).
-- Cada uno borra sus mensajes; quien gestiona socios puede borrar cualquiera (moderación).
-- Pendiente para las tiendas de apps: denunciar mensajes y bloquear usuarios.

create table public.chat_mensajes (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  canal text not null default 'general' check (canal in ('general', 'junta')),
  autor_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  texto text not null check (btrim(texto) <> '' and length(texto) <= 2000),
  creado_en timestamptz not null default now()
);
comment on table public.chat_mensajes is 'Mensajes del chat de cada club. `canal`: general (socios) o junta (quien gestiona socios).';
create index chat_mensajes_orden_idx on public.chat_mensajes (club_id, canal, creado_en desc);

-- ¿Puede esta persona estar en ese canal de ese club?
create function private.puede_en_canal(p_club uuid, p_canal text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_canal
    when 'general' then private.puede('privado.ver', p_club)
    when 'junta' then private.puede('socios.gestionar', p_club)
    else false
  end
$$;
grant execute on function private.puede_en_canal(uuid, text) to authenticated, service_role;

-- La hora la pone la base de datos, y un mensaje no cambia de club, de canal ni de autor.
create function private.chat_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.creado_en := now();
    return new;
  end if;
  if new.club_id <> old.club_id or new.canal <> old.canal or new.autor_id <> old.autor_id then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert or update on public.chat_mensajes
  for each row execute function private.chat_reglas();

alter table public.chat_mensajes enable row level security;
revoke all on public.chat_mensajes from anon, authenticated;
grant select, insert, delete on public.chat_mensajes to authenticated;

create policy "leer mi canal" on public.chat_mensajes for select to authenticated
  using (private.puede_en_canal(club_id, canal));
create policy "escribir en mi canal" on public.chat_mensajes for insert to authenticated
  with check (autor_id = (select auth.uid()) and private.puede_en_canal(club_id, canal));
create policy "borrar lo mío o moderar" on public.chat_mensajes for delete to authenticated
  using (private.puede_en_canal(club_id, canal)
         and (autor_id = (select auth.uid()) or private.puede('socios.gestionar', club_id)));
