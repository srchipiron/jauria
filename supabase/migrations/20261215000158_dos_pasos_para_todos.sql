-- Verificación en dos pasos para todo el que quiera (15/12/2026, pedido por el dueño: «Me gustaría mejorar la seguridad
-- de Jauría»). Hasta ahora solo la administración pedía el código del móvil. Desde aquí cualquiera la activa en «Tu cuenta»
-- (pensado sobre todo para quien lleva el club: socios, teléfonos, cuotas).
--
-- Quien la tiene activada y entra solo con la contraseña (sesión `aal1`) no puede leer ni cambiar nada hasta escribir el
-- código: si alguien le roba la contraseña, no ve nada. Se frena en dos sitios:
--   1. Antes de cada petición a la base (`pgrst.db_pre_request`): tablas y funciones, todo.
--   2. En `private.clubes_con`, que usan las normas de casi todas las tablas: también para lo que no pasa por ahí (el
--      chat en directo).
-- La app lleva a esa persona a `/entrar/codigo` antes de enseñarle nada.

create or replace function private.falta_el_codigo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
     and coalesce((select auth.jwt()) ->> 'aal', '') <> 'aal2'
     and exists (
       select 1 from auth.mfa_factors f
       where f.user_id = (select auth.uid()) and f.status = 'verified'
     )
$$;

comment on function private.falta_el_codigo() is
  'Verdadero si la persona tiene la verificación en dos pasos y esta sesión entró solo con la contraseña.';

revoke all on function private.falta_el_codigo() from public;
grant execute on function private.falta_el_codigo() to authenticated, service_role;

-- Antes de cada petición a la base desde la app. En `public` porque corre también sin sesión (`anon` no usa `private`);
-- no devuelve nada ni enseña nada de nadie. (`auth.mfa_factors` ya tiene índice por `user_id`.)
create or replace function public.antes_de_cada_peticion()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.falta_el_codigo() then
    raise exception 'Falta el código del móvil: escríbelo para seguir.' using hint = 'JAU157', errcode = '42501';
  end if;
end;
$$;

comment on function public.antes_de_cada_peticion() is
  'Corre antes de cada petición de la app (pgrst.db_pre_request). Frena a quien le falta el código del móvil.';

revoke all on function public.antes_de_cada_peticion() from public;
grant execute on function public.antes_de_cada_peticion() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'public.antes_de_cada_peticion';
notify pgrst, 'reload config';

-- Y en las normas de los clubes: sin el código, ningún club.
create or replace function private.clubes_con(p_permiso text)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select case when private.falta_el_codigo() then '{}'::uuid[] else (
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
  ) end
$$;
