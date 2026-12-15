-- El código del móvil no se pide al entrar con Google (15/12/2026, el dueño: «No se si quitar lo de authenticator o
-- dejarlo solo para cuando se entra en administracion. Valoralo. Tambien, ponlo como opcion»).
--
-- Decidido: la verificación en dos pasos sigue siendo opcional (cada uno la activa o no en «Tu cuenta») y protege la
-- contraseña de Jauría. Quien entra con Google ya pasa la seguridad de Google (su propia verificación en dos pasos, si
-- la tiene), y quien roba la contraseña de Jauría no puede entrar por Google: pedir además el código no protege nada
-- más. La administración de Jauría sigue pidiéndolo siempre (`private.es_admin()` exige `aal2`, no se toca).
--
-- La sesión dice cómo se entró en `amr` (Supabase pone `oauth` al entrar con Google, por el botón de Google o por el
-- salto clásico).

create or replace function private.entro_con_google()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) a
    where a ->> 'method' = 'oauth'
  )
$$;

comment on function private.entro_con_google() is
  'Verdadero si esta sesión entró con Google (amr con el método oauth).';

revoke all on function private.entro_con_google() from public;
grant execute on function private.entro_con_google() to authenticated, service_role;

create or replace function private.falta_el_codigo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
     and coalesce((select auth.jwt()) ->> 'aal', '') <> 'aal2'
     and not private.entro_con_google()
     and exists (
       select 1 from auth.mfa_factors f
       where f.user_id = (select auth.uid()) and f.status = 'verified'
     )
$$;

comment on function private.falta_el_codigo() is
  'Verdadero si la persona tiene la verificación en dos pasos y esta sesión entró solo con la contraseña (con Google, no).';
