-- Jauría · dos cierres de la auditoría por roles (28/11/2026).
--   1. No se invita (con email) a quien ya está dentro del club: le llegaba un correo de invitación sin sentido.
--   2. Direcciones de club reservadas: nadie crea «/c/admin», «/c/api», «/c/www»… (el día que cada club tenga su
--      subdominio, esas direcciones serían las de la propia Jauría).
-- Errores nuevos (HINT): JAU036 (esa persona ya está dentro).

create function private.invitaciones_no_a_miembros()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is not null and exists (
    select 1 from public.miembros m join auth.users u on u.id = m.usuario_id
    where m.club_id = new.club_id and m.activo and lower(u.email) = lower(new.email)
  ) then
    raise exception 'Esa persona ya está en el club: no hace falta invitarla.' using hint = 'JAU036';
  end if;
  return new;
end
$$;
create trigger a01_no_a_miembros before insert on public.invitaciones
  for each row execute function private.invitaciones_no_a_miembros();

alter table public.clubes add constraint clubes_slug_no_reservado check (
  slug not in ('admin', 'api', 'app', 'auth', 'ayuda', 'aviso-legal', 'blog', 'c', 'carne', 'clubes', 'cookies', 'correo',
               'crear', 'entrar', 'fotos', 'fotos-pruebas', 'instalar', 'jauria', 'mail', 'mantenimiento', 'novedades',
               'privacidad', 'pruebas', 'recuperar', 'rutas', 'soporte', 'static', 'www')
) not valid;
