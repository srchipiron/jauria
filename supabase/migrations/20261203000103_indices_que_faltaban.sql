-- Migración 103: los cinco enlaces entre tablas que se quedaron sin índice (lo avisa el asesor de rendimiento de
-- Supabase el 3/12/2026). Regla de la casa: claves ajenas siempre con índice. Sin él, borrar una persona o un permiso
-- obliga a recorrer la tabla entera para ver si alguien lo usa.

create index if not exists laboratorio_creado_por_idx on private.laboratorio (creado_por);
create index if not exists registro_admin_usuario_id_idx on private.registro_admin (usuario_id);
create index if not exists ajustes_manada_cambiado_por_idx on public.ajustes_manada (cambiado_por);
create index if not exists permisos_miembro_permiso_idx on public.permisos_miembro (permiso);
create index if not exists permisos_rol_permiso_idx on public.permisos_rol (permiso);
