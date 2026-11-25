-- Jauría · mensajes de voz en la ruta (fase 1 de «hablar en grupo», pedido por el dueño el 25/11/2026).
--
-- Durante la salida, quien va mantiene pulsado un botón, habla unos segundos y a los demás les suena al momento (por
-- el casco, si el móvil está conectado al intercomunicador). Son mensajes del chat de dudas de la salida con su
-- audio: así valen las mismas reglas (quién escribe y lee, freno de mensajes seguidos, avisos, denuncias, bloqueos y
-- borrar). El fichero va al mismo almacén que las fotos, en la carpeta del club, con nombre al azar.
--
-- Errores nuevos (HINT):
--   JAU057  El audio tiene que estar en la carpeta de este club.

alter table public.chat_mensajes
  add column audio_ruta text
    check (audio_ruta ~ '^[0-9a-f-]{36}/v\.[0-9a-f-]{36}\.(webm|mp4|ogg)$'),
  add column audio_ms integer check (audio_ms between 300 and 31000),
  add constraint chat_audio_completo check ((audio_ruta is null) = (audio_ms is null)),
  add constraint chat_audio_en_salida check (audio_ruta is null or canal = 'salida');
comment on column public.chat_mensajes.audio_ruta is 'Mensaje de voz (solo en el chat de una salida): <club>/v.<uuid>.<webm|mp4|ogg> en el almacén.';

create function private.chat_audio_del_club()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.audio_ruta is not null and split_part(new.audio_ruta, '/', 1) <> new.club_id::text then
    raise exception 'El audio tiene que estar en la carpeta de este club.' using hint = 'JAU057';
  end if;
  return new;
end
$$;
create trigger a2_audio before insert on public.chat_mensajes
  for each row execute function private.chat_audio_del_club();

-- En el ordenador y en las comprobaciones automáticas el almacén es el cubo «club» del Supabase local: admite también
-- los audios. (En la nube van a R2, que no pone esta lista.)
update storage.buckets
set allowed_mime_types = array_cat(allowed_mime_types, array['audio/webm', 'audio/mp4', 'audio/ogg'])
where id = 'club' and not ('audio/webm' = any (allowed_mime_types));
