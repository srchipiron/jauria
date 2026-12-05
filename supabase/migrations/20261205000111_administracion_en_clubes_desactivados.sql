-- La administración de Jauría también entra en los clubes desactivados, para arreglarlos (antes, solo en los activos:
-- un club apagado no se podía ni mirar). Sus miembros siguen sin verlo: esto solo cambia lo de la administración.

create or replace function private.puede(p_permiso text, p_club uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  with yo as (
    select m.rol
    from public.miembros m join public.clubes c on c.id = m.club_id
    where m.usuario_id = (select auth.uid()) and m.club_id = p_club and m.activo and c.activo
  )
  select
    -- La administración de Jauría: todo menos apuntarse, en cualquier club (también desactivado).
    (p_permiso <> 'salidas.apuntarse' and private.es_admin()
     and exists (select 1 from public.clubes c where c.id = p_club))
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
    where p_permiso <> 'salidas.apuntarse' and private.es_admin()
  ) x
$$;

drop policy "activos: los públicos, los míos y la administración" on public.clubes;
create policy "activos: los públicos, los míos y la administración" on public.clubes
  for select to authenticated
  using ((activo and (not privado or id = any ((select private.mis_clubes())::uuid[]))) or (select private.es_admin()));
