-- ¿Ha abierto ya la invitación? (15/12/2026, mejora de la auditoría nocturna; pedida en los informes del 9 al 14/12)
--
-- La junta manda el enlace y no sabe si la persona lo ha mirado. Ahora la invitación guarda solo si se ha abierto (sí o
-- no; ni la hora ni desde dónde), y la junta ve «Abierta» o «Sin abrir» en sus invitaciones sin usar.
--
-- La marca la pone `invitacion_abierta(token)`, que llama el móvil de quien abre el enlace (desde la pantalla, no al pedir
-- la página: así la vista previa que saca WhatsApp al mandar el enlace no cuenta como abierta). Nadie más la cambia.

alter table public.invitaciones add column abierta boolean not null default false;
comment on column public.invitaciones.abierta is 'Si la persona invitada ha abierto ya el enlace (solo sí o no).';

-- Solo la función de abajo (que deja la marca `jauria.abrir`) la pone; al crearla, siempre sin abrir.
create function private.invitaciones_abierta()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.abierta := false;
  elsif new.abierta is distinct from old.abierta and coalesce(current_setting('jauria.abrir', true), '') <> '1' then
    new.abierta := old.abierta;
  end if;
  return new;
end
$$;
revoke all on function private.invitaciones_abierta() from public;
create trigger a02_abierta before insert or update on public.invitaciones
  for each row execute function private.invitaciones_abierta();

-- La llama la pantalla de la invitación al abrirse. Solo marca invitaciones que siguen pendientes y sin caducar.
-- No devuelve nada: con un enlace malo no se sabe si existe.
create function public.invitacion_abierta(p_token text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('jauria.abrir', '1', true);
  update public.invitaciones i set abierta = true
  where i.token = p_token and not i.abierta and i.estado = 'pendiente' and i.caduca_en > now();
  perform set_config('jauria.abrir', '', true);
end
$$;
revoke execute on function public.invitacion_abierta(text) from public;
grant execute on function public.invitacion_abierta(text) to anon, authenticated;
