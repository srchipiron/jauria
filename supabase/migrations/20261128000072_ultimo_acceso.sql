-- Jauría · cuándo entró cada uno por última vez, para el correo de novedades (auditoría del 28/11/2026).
-- «Lo que se mueve en tu club» es solo para quien lleva días sin entrar. Para saberlo se miraban las métricas de uso y
-- el chat, pero quien apaga «Ayudar a mejorar Jauría» no deja métricas, y a un recién llegado le llegaba «hace días que
-- no te vemos». Ahora se mira también la sesión: cuándo entró y cuándo se renovó por última vez.
-- Solo la llama el servidor (clave de servicio); la app no puede.

create function public.correo_ultimos_accesos(p_usuarios uuid[])
returns table (usuario_id uuid, ultimo_acceso timestamptz)
language sql stable security definer set search_path = '' as $$
  select u.id,
         greatest(u.last_sign_in_at,
                  (select max(greatest(s.created_at, coalesce(s.refreshed_at at time zone 'utc', s.created_at), coalesce(s.updated_at, s.created_at)))
                     from auth.sessions s where s.user_id = u.id))
    from auth.users u
   where u.id = any (p_usuarios)
$$;
revoke all on function public.correo_ultimos_accesos(uuid[]) from public, anon, authenticated;
grant execute on function public.correo_ultimos_accesos(uuid[]) to service_role;
