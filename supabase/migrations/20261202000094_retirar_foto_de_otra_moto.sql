-- Migración 94: la junta retira también la foto de cualquiera de las motos de alguien, no solo la de la principal
-- (pendiente de la auditoría; encargado por el jefe de taller el 2/12/2026).
--   · `moderar_foto_moto(moto)`: las mismas reglas que `moderar_perfil` (la junta de un club donde esa persona sigue
--     activa, o la administración; JAU033). Quita la foto de esa moto, lo anota en `registro_moderacion` y devuelve la
--     ruta para que la app borre el fichero del almacén con la clave de servicio. Si es la principal, el disparador de
--     `motos` la quita también del perfil.

create function public.moderar_foto_moto(p_moto uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_moto public.motos;
  v_club uuid;
begin
  select * into v_moto from public.motos where id = p_moto;
  if v_moto.id is not null then
    select m.club_id into v_club from public.miembros m
     where m.usuario_id = v_moto.usuario_id and m.activo and private.puede('socios.gestionar', m.club_id)
     limit 1;
  end if;
  -- Sin decir si la moto existe a quien no puede: el mismo mensaje en los dos casos.
  if v_yo is null or v_moto.id is null or (v_club is null and not private.es_admin()) then
    raise exception 'Solo la junta de su club o la administración retiran lo de un perfil.' using hint = 'JAU033';
  end if;
  if v_moto.foto_ruta is null then
    return null;
  end if;
  update public.motos set foto_ruta = null where id = p_moto;
  insert into public.registro_moderacion (club_id, quien, que, sobre, detalle)
  values (v_club, v_yo, 'Retirar del perfil', v_moto.usuario_id,
          'foto de la moto' || coalesce(' «' || v_moto.nombre || '»', ''));
  return v_moto.foto_ruta;
end
$$;
revoke all on function public.moderar_foto_moto(uuid) from public, anon;
grant execute on function public.moderar_foto_moto(uuid) to authenticated;
