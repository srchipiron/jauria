-- ¿Tiene contraseña mi cuenta? (auditoría del 19/12/2026)
--
-- Quien se da de alta con Google desde una invitación o un enlace (migración 160, PR #279) no tiene contraseña de
-- Jauría: la cuenta la crea el servidor sin ella. «Borrar mi cuenta» y «Cambiar contraseña» la pedían, así que esa
-- persona no podía borrar su cuenta (derecho de supresión) ni ponerse una contraseña. Con esta función la pantalla
-- sabe qué pedir: a quien no tiene contraseña se le pide haber entrado hace poco (lo comprueba el servidor).
--
-- Solo dice sí o no, y solo de la propia cuenta.

create or replace function public.tengo_contrasena()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select u.encrypted_password is not null and u.encrypted_password <> ''
       from auth.users u where u.id = (select auth.uid())),
    false)
$$;

comment on function public.tengo_contrasena() is
  'Verdadero si la cuenta de esta sesión tiene contraseña de Jauría (quien entró solo con Google no la tiene).';

revoke all on function public.tengo_contrasena() from public, anon;
grant execute on function public.tengo_contrasena() to authenticated, service_role;
