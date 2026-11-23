-- Jauría · chat de cada salida, para dudas.
--
-- Un tercer canal del chat, `salida`, uno por salida (`salida_id`). Lo leen y escriben los mismos que el
-- general (quien ve lo privado del club), estén apuntados o no: así puede preguntar quien todavía duda.
-- Moderan quien gestiona socios y quien organiza salidas. Al borrar la salida se borra su chat.

alter table public.chat_mensajes drop constraint if exists chat_mensajes_canal_check;
alter table public.chat_mensajes
  add column salida_id uuid references public.salidas (id) on delete cascade,
  add constraint chat_mensajes_canal_check check (canal in ('general', 'junta', 'salida')),
  add constraint chat_mensajes_salida_check check ((canal = 'salida') = (salida_id is not null));
comment on column public.chat_mensajes.salida_id is 'Solo en el canal `salida`: de qué salida es la conversación.';
create index chat_mensajes_salida_idx on public.chat_mensajes (salida_id, creado_en desc) where salida_id is not null;

create or replace function private.puede_en_canal(p_club uuid, p_canal text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_canal
    when 'general' then private.puede('privado.ver', p_club)
    when 'salida' then private.puede('privado.ver', p_club)
    when 'junta' then private.puede('socios.gestionar', p_club)
    else false
  end
$$;

-- La hora la pone la base de datos; el club de un mensaje de salida es el de la salida; un mensaje no cambia
-- de club, de canal, de salida ni de autor.
create or replace function private.chat_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.creado_en := now();
    if new.salida_id is not null then
      select s.club_id into new.club_id from public.salidas s where s.id = new.salida_id;
    end if;
    return new;
  end if;
  if new.club_id <> old.club_id or new.canal <> old.canal or new.autor_id <> old.autor_id
     or new.salida_id is distinct from old.salida_id then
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
              or (canal = 'salida' and private.puede('salidas.organizar', club_id))));
