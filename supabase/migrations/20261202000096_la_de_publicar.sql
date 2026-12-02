-- La de publicar (pedido por el dueño el 2/12/2026: «¿No deberíamos tener a un agente que se dedique a hacer las
-- publicaciones? Veo que dos agentes buscan publicar y se generan choques»). Puri Publica es la única que junta las
-- peticiones en desarrollo y publica en pruebas; los demás solo las dejan preparadas. Caben 10 en el taller.

insert into public.taller_agentes (id, apodo, nombre, color, que, estado, ahora) values
  ('publicador', 'Puri Publica', 'La de publicar', '#e63946',
   'Cada dos horas de día junta, de una en una y por orden, las peticiones que los demás dejan listas y las publica en pruebas.',
   'esperando', 'Recién contratada: empieza mañana a las 9:07.');

create or replace function public.taller_contratar(p_id text, p_apodo text, p_nombre text, p_color text, p_que text, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_apodo is null or p_nombre is null or p_que is null or p_motivo is null or char_length(p_motivo) < 5 then
    raise exception 'Para contratar hace falta nombre, puesto, qué hará y por qué.' using hint = 'JAU099';
  end if;
  if (select count(*) from public.taller_agentes where activo and id <> p_id) >= 10 then
    raise exception 'El taller está lleno: hay 10 mesas. Antes hay que despedir a alguien.' using hint = 'JAU099';
  end if;
  insert into public.taller_agentes (id, apodo, nombre, color, que, estado, ahora, activo, alta_en)
  values (p_id, p_apodo, p_nombre, coalesce(p_color, '#c8b8a6'), p_que, 'esperando', 'Recién contratado.', true, now())
  on conflict (id) do update set apodo = excluded.apodo, nombre = excluded.nombre, color = excluded.color, que = excluded.que,
    estado = 'esperando', ahora = 'Vuelve al taller.', activo = true, alta_en = now(), baja_en = null, baja_motivo = null, actualizado = now();
  insert into public.taller_registro (agente, texto) values (p_id, 'Contratado: ' || p_motivo);
end
$$;
revoke all on function public.taller_contratar(text, text, text, text, text, text) from public, anon, authenticated;
