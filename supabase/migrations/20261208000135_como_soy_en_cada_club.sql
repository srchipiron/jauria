-- Dentro de un club o grupo, la administración de Jauría ve la app como es: con los permisos de su papel (el dueño,
-- 8/12/2026: «quiero ver los grupos como soy, y si entro en administrar, ahí sí puedo ver y tocar todo»).
-- `private.puede` sigue dándole todo (la base de datos le deja arreglar cualquier club); lo que cambia es lo que la
-- app le enseña: `mis_clubes()` reparte los permisos solo por papel y ajustes de la persona. El modo «arreglar» lo
-- pone la app al entrar desde la administración.

create or replace function private.puede_por_papel(p_permiso text, p_club uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select m.rol
    from public.miembros m join public.clubes c on c.id = m.club_id
    where m.usuario_id = (select auth.uid()) and m.club_id = p_club and m.activo and c.activo
  )
  select coalesce(
    (select pm.concedido from public.permisos_miembro pm, yo
     where pm.club_id = p_club and pm.usuario_id = (select auth.uid()) and pm.permiso = p_permiso),
    exists (
      select 1 from yo join public.permisos_rol pr
        on pr.club_id = p_club and pr.rol = yo.rol and pr.permiso = p_permiso
    )
  )
$$;

revoke all on function private.puede_por_papel(text, uuid) from public, anon;
grant execute on function private.puede_por_papel(text, uuid) to authenticated;

create or replace function public.mis_clubes()
returns table (club_id uuid, slug text, nombre text, color text, rol public.rol_club, cargo text, permisos text[])
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.slug, c.nombre, c.color, m.rol, m.cargo,
         coalesce((select array_agg(p.codigo order by p.orden) from public.permisos p where private.puede_por_papel(p.codigo, c.id)), '{}')
  from public.miembros m join public.clubes c on c.id = m.club_id
  where m.usuario_id = (select auth.uid()) and m.activo and c.activo
  order by c.nombre
$$;
