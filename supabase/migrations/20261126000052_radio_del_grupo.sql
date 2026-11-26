-- Jauría · la radio del grupo en otra app (26/11/2026, pedido por el dueño: hablar gratis con el móvil bloqueado).
--
-- Una web no puede seguir con el micrófono y el sonido con el móvil bloqueado, pero WhatsApp sí. Quien lleva el grupo
-- crea en WhatsApp un enlace de llamada («Llamadas» → «Crear enlace de llamada») o un canal de Zello, Telegram o
-- Discord, y lo pega aquí una vez. En cada salida sale un botón grande que abre esa llamada. Gratis, con el móvil en el
-- bolsillo y por el intercomunicador del casco.
--
-- Va en una tabla aparte y no en `clubes` (que lee cualquiera): con el enlace, cualquiera podría entrar en la llamada.
--
-- Errores nuevos (HINT): ninguno (un enlace que no es de esas apps falla con el error de comprobación 23514).

create table public.radio_del_club (
  club_id uuid primary key references public.clubes (id) on delete cascade,
  enlace text not null check (
    length(enlace) <= 300 and enlace ~ '^https://(call\.whatsapp\.com|zello\.com|[a-z0-9-]+\.zello\.com|t\.me|telegram\.me|discord\.gg|discord\.com|meet\.google\.com)/[^\s]+$'
  ),
  cambiado_por uuid default auth.uid() references public.perfiles (id) on delete set null,
  cambiado_en timestamptz not null default now()
);
comment on table public.radio_del_club is 'Enlace a la llamada de grupo (WhatsApp, Zello, Telegram, Discord, Meet) que se abre en las salidas. Solo lo ven los del club.';
create index radio_del_club_cambiado_por_idx on public.radio_del_club (cambiado_por);

alter table public.radio_del_club enable row level security;
revoke all on public.radio_del_club from anon, authenticated;
grant select, insert, update, delete on public.radio_del_club to authenticated;

create policy "ver la radio de mi club" on public.radio_del_club for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "poner la radio" on public.radio_del_club for insert to authenticated
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
              or club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[]));
create policy "cambiar la radio" on public.radio_del_club for update to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
         or club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
              or club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[]));
create policy "quitar la radio" on public.radio_del_club for delete to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
         or club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[]));

-- Quién y cuándo lo cambió lo pone la base de datos.
create function private.radio_del_club_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.cambiado_por := (select auth.uid());
  new.cambiado_en := now();
  if tg_op = 'UPDATE' and new.club_id <> old.club_id then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert or update on public.radio_del_club
  for each row execute function private.radio_del_club_reglas();
