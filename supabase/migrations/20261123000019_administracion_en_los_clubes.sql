-- Jauría · la administración puede entrar en cualquier club y arreglar lo que haga falta.
--
-- Quien administra Jauría tiene, en todos los clubes (activos), todos los permisos menos apuntarse a salidas:
-- ve lo privado, edita y cancela salidas, corrige o borra noticias, modera el chat, cambia roles y retoca la web
-- del club. En los clubes donde además es socio, se suma a lo que ya tuviera (allí sí se apunta).
-- Como todas las reglas de acceso pasan por `private.puede` y `private.clubes_con`, basta con cambiar esas dos.

create or replace function private.puede(p_permiso text, p_club uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  with yo as (
    select m.rol
    from public.miembros m join public.clubes c on c.id = m.club_id
    where m.usuario_id = (select auth.uid()) and m.club_id = p_club and m.activo and c.activo
  )
  select
    -- La administración de Jauría: todo menos apuntarse, en cualquier club activo.
    (p_permiso <> 'salidas.apuntarse' and private.es_admin()
     and exists (select 1 from public.clubes c where c.id = p_club and c.activo))
    or coalesce(
      (select pm.concedido from public.permisos_miembro pm, yo
       where pm.club_id = p_club and pm.usuario_id = (select auth.uid()) and pm.permiso = p_permiso),
      exists (
        select 1 from yo join public.permisos_rol pr
          on pr.club_id = p_club and pr.rol = yo.rol and pr.permiso = p_permiso
      )
    )
$$;

create or replace function private.clubes_con(p_permiso text)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct x.club_id), '{}')
  from (
    select m.club_id
    from public.miembros m
    where m.usuario_id = (select auth.uid()) and private.puede(p_permiso, m.club_id)
    union
    select c.id
    from public.clubes c
    where c.activo and p_permiso <> 'salidas.apuntarse' and private.es_admin()
  ) x
$$;
