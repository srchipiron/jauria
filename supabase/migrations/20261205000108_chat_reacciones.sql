-- Chat como los de siempre (5/12/2026, propuesta 7 de «Jauría, nueva cara», aprobada por el dueño).
--
-- 1. Reacciones a un mensaje (👍 🔥 😂 ❤️ 🏍️ 👏): una fila por mensaje, persona y emoji. Las ve y las pone quien ve el
--    mensaje (la regla de lectura de `chat_mensajes` decide); cada uno quita solo las suyas. Se van con el mensaje.
--    Sin tope aparte: la clave única ya deja como mucho 6 por mensaje y persona, y los mensajes tienen su freno (JAU046).
-- 2. La cita de una respuesta (`responde_a`, migración 84) se queda como estaba: clave ajena a `chat_mensajes` con
--    `on delete set null`, y el disparador `a3_responde` la quita si no es de la misma conversación (mismo club). No se
--    hace compuesta con el club: PostgREST deja de encontrar la relación `cita:responde_a(...)` y el chat se queda vacío.
-- 3. «Fulano está escribiendo…»: va por Realtime (broadcast) en un canal privado `chat:<club>:<canal>[:<salida o
--    noticia>]`, sin guardar nada. `private.puede_en_tema_de_chat` dice quién entra en cada canal (lo mismo que leer ese
--    chat) y, donde existe Realtime (pruebas y el sitio real; en el ordenador está apagado), sus reglas lo usan.

-- Para que la reacción apunte a un mensaje de su mismo club.
alter table public.chat_mensajes add constraint chat_mensajes_id_club_unico unique (id, club_id);

create table public.chat_reacciones (
  mensaje_id uuid not null,
  club_id uuid not null references public.clubes (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  emoji text not null check (emoji in ('👍', '🔥', '😂', '❤️', '🏍️', '👏')),
  creado_en timestamptz not null default now(),
  primary key (mensaje_id, usuario_id, emoji),
  foreign key (mensaje_id, club_id) references public.chat_mensajes (id, club_id) on delete cascade
);
create index chat_reacciones_mensaje_club_idx on public.chat_reacciones (mensaje_id, club_id);
create index chat_reacciones_club_idx on public.chat_reacciones (club_id);
create index chat_reacciones_usuario_idx on public.chat_reacciones (usuario_id);

-- El club lo pone la base de datos (el del mensaje): así no hay que mandarlo ni se puede mentir.
create function private.chat_reaccion_club()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select m.club_id into new.club_id from public.chat_mensajes m where m.id = new.mensaje_id;
  return new;
end
$$;
revoke all on function private.chat_reaccion_club() from public;
create trigger a0_club before insert on public.chat_reacciones
  for each row execute function private.chat_reaccion_club();

alter table public.chat_reacciones enable row level security;

-- Quien ve el mensaje ve sus reacciones (la subconsulta pasa por la regla de lectura de `chat_mensajes`).
create policy "ver las del chat que leo" on public.chat_reacciones for select to authenticated
  using (
    club_id = any ((select private.clubes_con('privado.ver'))::uuid[])
    and exists (select 1 from public.chat_mensajes m where m.id = mensaje_id)
  );
create policy "reaccionar a lo que leo" on public.chat_reacciones for insert to authenticated
  with check (
    usuario_id = (select auth.uid())
    and club_id = any ((select private.clubes_con('privado.ver'))::uuid[])
    and exists (select 1 from public.chat_mensajes m where m.id = mensaje_id)
  );
create policy "quitar las mías" on public.chat_reacciones for delete to authenticated
  using (usuario_id = (select auth.uid()));

grant select, insert, delete on public.chat_reacciones to authenticated;

-- ¿Puede esta persona entrar en este canal de Realtime? `chat:<club>:<canal>` o `chat:<club>:<canal>:<salida o noticia>`:
-- lo mismo que leer ese chat. Cualquier otro nombre, no.
create function private.puede_en_tema_de_chat(p_tema text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when p_tema is null
      or p_tema !~ '^chat:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:(general|junta|salida|noticia)(:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?$'
      then false
    else coalesce(private.puede_en_canal(split_part(p_tema, ':', 2)::uuid, split_part(p_tema, ':', 3)), false)
  end
$$;
revoke all on function private.puede_en_tema_de_chat(text) from public;
grant execute on function private.puede_en_tema_de_chat(text) to authenticated;

-- Las reglas de Realtime, solo donde está (en el ordenador, Realtime está apagado y no hay esquema `realtime`).
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute $p$
      create policy "jauria: oir quien escribe en el chat" on realtime.messages for select to authenticated
        using (realtime.messages.extension = 'broadcast' and private.puede_en_tema_de_chat((select realtime.topic())))
    $p$;
    execute $p$
      create policy "jauria: decir que escribo en el chat" on realtime.messages for insert to authenticated
        with check (realtime.messages.extension = 'broadcast' and private.puede_en_tema_de_chat((select realtime.topic())))
    $p$;
  end if;
end
$$;
