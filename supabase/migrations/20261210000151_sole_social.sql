-- Sole Social, la de la gente (10/12/2026, dueño: «Currate un agente que haga de social y se encargue de ver estas
-- cosas»): mira cada día quién se da de alta y cómo arrancan los clubes y grupos nuevos, deja a Javi mensajes listos y
-- apunta lo que pide la gente de los foros (papel en `docs/auditoria/papeles/social.md`). Es la duodécima del taller:
-- se sube el tope de `taller_contratar` a 12 (`/admin/taller` ya es una lista, no hay mesas que dibujar).
-- En pruebas su fila ya existía (se dio de alta a mano con permiso del dueño): por eso «on conflict do nothing».

insert into public.taller_agentes (id, apodo, nombre, color, que, estado, ahora)
values ('social', 'Sole Social', 'La de la gente', '#e76f8a',
  'Cada día a las 11:19 y a las 19:19 mira quién se ha dado de alta y cómo arrancan los grupos nuevos, te deja mensajes de bienvenida listos para mandar y apunta lo que pide la gente de los foros. Nunca escribe a nadie: lo mandas tú.',
  'esperando', 'Recién contratada')
on conflict (id) do nothing;

create or replace function public.taller_contratar(p_id text, p_apodo text, p_nombre text, p_color text, p_que text, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_apodo is null or p_nombre is null or p_que is null or p_motivo is null or char_length(p_motivo) < 5 then
    raise exception 'Para contratar hace falta nombre, puesto, qué hará y por qué.' using hint = 'JAU099';
  end if;
  if (select count(*) from public.taller_agentes where activo and id <> p_id) >= 12 then
    raise exception 'El taller está lleno: caben 12. Antes hay que despedir a alguien.' using hint = 'JAU099';
  end if;
  insert into public.taller_agentes (id, apodo, nombre, color, que, estado, ahora, activo, alta_en)
  values (p_id, p_apodo, p_nombre, coalesce(p_color, '#c8b8a6'), p_que, 'esperando', 'Recién contratado.', true, now())
  on conflict (id) do update set apodo = excluded.apodo, nombre = excluded.nombre, color = excluded.color, que = excluded.que,
    estado = 'esperando', ahora = 'Vuelve al taller.', activo = true, alta_en = now(), baja_en = null, baja_motivo = null, actualizado = now();
  insert into public.taller_registro (agente, texto) values (p_id, 'Contratado: ' || p_motivo);
end
$$;
revoke all on function public.taller_contratar(text, text, text, text, text, text) from public, anon, authenticated;
