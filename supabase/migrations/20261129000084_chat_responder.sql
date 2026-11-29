-- Chat: responder a un mensaje (29/11/2026, mejoras del chat pedidas por el dueño: «aplica mejoras al chat»).
-- Un mensaje puede citar a otro de la misma conversación (mismo club, canal y salida o noticia). Si el citado se borra,
-- la respuesta se queda («mensaje borrado»).

alter table public.chat_mensajes add column responde_a uuid references public.chat_mensajes (id) on delete set null;
create index chat_mensajes_responde_idx on public.chat_mensajes (responde_a);

create function private.chat_responde_a()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Solo a un mensaje de la misma conversación; si no, se guarda sin cita (no se avisa: no hay nada que corregir).
  if new.responde_a is not null and not exists (
    select 1 from public.chat_mensajes r
     where r.id = new.responde_a and r.club_id = new.club_id and r.canal = new.canal
       and r.salida_id is not distinct from new.salida_id and r.noticia_id is not distinct from new.noticia_id
  ) then
    new.responde_a := null;
  end if;
  return new;
end
$$;
create trigger a3_responde before insert on public.chat_mensajes
  for each row execute function private.chat_responde_a();
