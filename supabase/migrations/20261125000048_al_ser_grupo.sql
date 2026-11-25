-- Jauría · un club que pasa a ser grupo de amigos (repaso del 25/11/2026).
--
-- En un grupo, lo que propone un miembro nace oficial (migración 35). Si un club cambia a grupo en «Web del club», sus
-- rutas libres de antes pasan también a oficiales, como se hizo entonces con los grupos que ya había: si no, seguirían
-- saliendo como «Libre · no oficial», con el «Hacer oficial» de los clubes.

create function private.clubes_al_ser_grupo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- La misma marca que usa «Hacer oficial»: sin ella, la regla de las salidas no deja cambiar `oficial` (JAU028).
  perform set_config('jauria.oficializar', 'si', true);
  update public.salidas set oficial = true where club_id = new.id and not oficial;
  perform set_config('jauria.oficializar', '', true);
  return null;
end
$$;
create trigger z_al_ser_grupo after update of tipo on public.clubes
  for each row when (new.tipo = 'grupo' and old.tipo is distinct from 'grupo')
  execute function private.clubes_al_ser_grupo();
