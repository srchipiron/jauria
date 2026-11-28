-- Jauría · un grupo que pasa a ser club (28/11/2026, lo encontró la pasada de pruebas por roles).
-- En un grupo, lo que propone un miembro nace oficial, pero si se propone con menos de un día no da puntos (migración
-- 65). Esa regla solo se mira en los grupos: al pasar a club, esas salidas de última hora empezaban a puntuar.
-- Ahora, al pasar de grupo a club, las salidas oficiales que propuso alguien que no organiza y con menos de un día
-- pasan a ser rutas libres, que es lo que serían en un club (y una ruta libre de un club no es abierta).

create function private.clubes_al_ser_club()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('jauria.oficializar', 'si', true);
  update public.salidas s set oficial = false, abierta = false
   where s.club_id = new.id and s.oficial and s.creado_por is not null
     and s.creado_en > s.fecha - interval '24 hours'
     and not exists (select 1 from public.miembros m
                     join public.permisos_rol pr on pr.club_id = m.club_id and pr.rol = m.rol and pr.permiso = 'salidas.organizar'
                     where m.club_id = s.club_id and m.usuario_id = s.creado_por and m.activo);
  perform set_config('jauria.oficializar', '', true);
  return null;
end
$$;
create trigger z_al_ser_club after update of tipo on public.clubes
  for each row when (new.tipo = 'club' and old.tipo = 'grupo')
  execute function private.clubes_al_ser_club();
