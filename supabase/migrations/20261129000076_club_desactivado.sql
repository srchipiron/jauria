-- Jauría · un club o grupo desactivado dice que lo está (auditoría por roles del 28/11/2026).
-- Antes, su web y sus pantallas daban «no existe», sin más: ni quien era de él ni quien llegaba por un enlace viejo
-- sabía qué había pasado. `club_desactivado(slug)` da lo justo para decirlo (nombre y si es club o grupo), y solo si
-- el club existe y está desactivado. No da nada más del club. Errores nuevos: ninguno.

create function public.club_desactivado(p_slug text)
returns table (nombre text, tipo text)
language sql stable security definer set search_path = '' as $$
  select c.nombre, c.tipo::text from public.clubes c where c.slug = p_slug and not c.activo
$$;
revoke all on function public.club_desactivado(text) from public;
grant execute on function public.club_desactivado(text) to anon, authenticated;
