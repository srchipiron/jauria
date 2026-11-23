-- Jauría · quién ve y toca qué (RLS en todas las tablas).
--
-- Tres miradas:
--   · sin sesión (anon): clubes activos, noticias públicas, salidas abiertas, y puede mandar «quiero unirme».
--   · con sesión: además, lo privado de los clubes donde su rol tiene `privado.ver`.
--   · escribir: según el permiso del club (`noticias.publicar`, `salidas.organizar`, `socios.gestionar`…).
-- Los permisos se comprueban con `club_id = any ((select private.clubes_con('permiso'))::uuid[])`.

alter table public.clubes enable row level security;
alter table public.perfiles enable row level security;
alter table public.miembros enable row level security;
alter table public.permisos enable row level security;
alter table public.permisos_rol enable row level security;
alter table public.permisos_miembro enable row level security;
alter table public.noticias enable row level security;
alter table public.salidas enable row level security;
alter table public.asistencias enable row level security;
alter table public.solicitudes enable row level security;

-- Supabase da todos los privilegios por defecto: se quitan y se conceden solo los necesarios.
revoke all on all tables in schema public from anon, authenticated;

grant select on public.clubes, public.noticias, public.salidas to anon;
grant insert on public.solicitudes to anon;

grant select on public.clubes, public.perfiles, public.miembros, public.permisos, public.permisos_rol,
                public.permisos_miembro, public.noticias, public.salidas, public.asistencias,
                public.solicitudes to authenticated;
grant update on public.clubes, public.perfiles, public.solicitudes to authenticated;
grant insert, update, delete on public.miembros, public.permisos_rol, public.permisos_miembro,
                                public.noticias, public.salidas to authenticated;
grant insert, delete on public.asistencias to authenticated;
grant insert on public.solicitudes to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Clubes
-- ---------------------------------------------------------------------------------------------
create policy "clubes activos, a la vista de todos" on public.clubes for select to anon, authenticated
  using (activo);
create policy "quien administra el club lo edita" on public.clubes for update to authenticated
  using (id = any ((select private.clubes_con('club.administrar'))::uuid[]))
  with check (id = any ((select private.clubes_con('club.administrar'))::uuid[]));

-- ---------------------------------------------------------------------------------------------
-- Perfiles
-- ---------------------------------------------------------------------------------------------
create policy "el propio y los de mis clubes" on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or private.comparte_club(id));
create policy "cada uno edita el suyo" on public.perfiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Pertenencia
-- ---------------------------------------------------------------------------------------------
create policy "mi ficha y la lista de mis clubes" on public.miembros for select to authenticated
  using (usuario_id = (select auth.uid()) or club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "altas" on public.miembros for insert to authenticated
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create policy "cambios" on public.miembros for update to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create policy "bajas" on public.miembros for delete to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));

-- ---------------------------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------------------------
create policy "catálogo a la vista" on public.permisos for select to authenticated using (true);

create policy "reparto de mis clubes" on public.permisos_rol for select to authenticated
  using (club_id = any ((select private.mis_clubes())::uuid[]));
create policy "reparto: altas" on public.permisos_rol for insert to authenticated
  with check (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "reparto: cambios" on public.permisos_rol for update to authenticated
  using (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "reparto: bajas" on public.permisos_rol for delete to authenticated
  using (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));

create policy "mis ajustes y los del club que administro" on public.permisos_miembro for select to authenticated
  using (usuario_id = (select auth.uid()) or club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "ajustes: altas" on public.permisos_miembro for insert to authenticated
  with check (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "ajustes: cambios" on public.permisos_miembro for update to authenticated
  using (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));
create policy "ajustes: bajas" on public.permisos_miembro for delete to authenticated
  using (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]));

-- ---------------------------------------------------------------------------------------------
-- Noticias
-- ---------------------------------------------------------------------------------------------
create policy "públicas, sin sesión" on public.noticias for select to anon
  using (visibilidad = 'publica' and exists (select 1 from public.clubes c where c.id = club_id and c.activo));
create policy "públicas y las de mis clubes" on public.noticias for select to authenticated
  using (
    (visibilidad = 'publica' and exists (select 1 from public.clubes c where c.id = club_id and c.activo))
    or club_id = any ((select private.clubes_con('privado.ver'))::uuid[])
    or club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[])
  );
create policy "publicar" on public.noticias for insert to authenticated
  with check (club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[])
              and autor_id = (select auth.uid()));
create policy "corregir" on public.noticias for update to authenticated
  using (club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[]));
create policy "retirar" on public.noticias for delete to authenticated
  using (club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[]));

-- ---------------------------------------------------------------------------------------------
-- Salidas
-- ---------------------------------------------------------------------------------------------
create policy "abiertas, sin sesión" on public.salidas for select to anon
  using (abierta and exists (select 1 from public.clubes c where c.id = club_id and c.activo));
create policy "abiertas y las de mis clubes" on public.salidas for select to authenticated
  using (
    (abierta and exists (select 1 from public.clubes c where c.id = club_id and c.activo))
    or club_id = any ((select private.clubes_con('privado.ver'))::uuid[])
    or club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[])
  );
create policy "crear" on public.salidas for insert to authenticated
  with check (club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[])
              and creado_por = (select auth.uid()));
create policy "editar" on public.salidas for update to authenticated
  using (club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[]));
create policy "borrar" on public.salidas for delete to authenticated
  using (club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[]));

-- ---------------------------------------------------------------------------------------------
-- Asistencias
-- ---------------------------------------------------------------------------------------------
create policy "la mía y las de mis clubes" on public.asistencias for select to authenticated
  using (usuario_id = (select auth.uid()) or club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
-- `club_id` lo pone el disparador antes de esta comprobación.
create policy "me apunto" on public.asistencias for insert to authenticated
  with check (usuario_id = (select auth.uid())
              and club_id = any ((select private.clubes_con('salidas.apuntarse'))::uuid[]));
create policy "ya no voy" on public.asistencias for delete to authenticated
  using (usuario_id = (select auth.uid()) or club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[]));

-- ---------------------------------------------------------------------------------------------
-- Solicitudes («quiero unirme»): cualquiera la manda; solo la lee quien gestiona socios.
-- ---------------------------------------------------------------------------------------------
create policy "mandar solicitud" on public.solicitudes for insert to anon, authenticated
  with check (estado = 'pendiente' and exists (select 1 from public.clubes c where c.id = club_id and c.activo));
create policy "leer solicitudes" on public.solicitudes for select to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create policy "resolver solicitudes" on public.solicitudes for update to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
