-- Quien se da de alta con Google se queda de verdad sin contraseña (auditoría de seguridad y uso del 20/12/2026).
--
-- La migración 166 (`tengo_contrasena`) mira si `auth.users.encrypted_password` está vacía. Pero el alta con Google la
-- hace el servidor con `auth.admin.createUser` sin contraseña, y Supabase (GoTrue 2.19x) le pone entonces una
-- contraseña al azar que nadie conoce: `tengo_contrasena` decía «sí» y esa persona seguía sin poder borrar su cuenta ni
-- ponerse contraseña. Con esta función el servidor se la quita justo después de crearla.
--
-- Solo la llama el servidor (service_role), solo para una cuenta recién creada (5 minutos) y que aún no ha entrado
-- nunca con contraseña. Con la contraseña vacía no se puede entrar con email y contraseña (nunca coincide); se entra
-- con Google, y desde «Tu cuenta» se puede poner una.

create or replace function public.quitar_contrasena_de_alta(p_usuario uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_filas integer;
begin
  update auth.users
     set encrypted_password = ''
   where id = p_usuario
     and created_at > now() - interval '5 minutes'
     and last_sign_in_at is null;
  get diagnostics v_filas = row_count;
  return v_filas > 0;
end
$$;

comment on function public.quitar_contrasena_de_alta(uuid) is
  'Deja sin contraseña una cuenta recién creada por el servidor para el alta con Google (Supabase le pone una al azar).';

revoke all on function public.quitar_contrasena_de_alta(uuid) from public, anon, authenticated;
grant execute on function public.quitar_contrasena_de_alta(uuid) to service_role;
