-- Migración 42: el listado de socios para la junta (sacarlo a Excel y recordar cuotas por WhatsApp).
--
-- Quien gestiona socios ya ve el teléfono de cada uno en su ficha (`ficha_socio`). Esto le da la lista entera de
-- una vez, con las mismas reglas: sin contacto de emergencia (eso solo en la ficha) y solo socios activos.

create function public.listado_socios(p_club uuid)
returns table (
  usuario_id uuid, nombre text, mote text, moto text, moto_tipo public.tipo_moto, localidad text,
  rol public.rol_club, cargo text, alta_en timestamptz, telefono text
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nombre, p.mote, p.moto, p.moto_tipo, p.localidad, m.rol, m.cargo, m.alta_en, r.telefono
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  left join public.perfiles_reservados r on r.usuario_id = p.id
  where m.club_id = p_club and m.activo and private.puede('socios.gestionar', p_club)
  order by p.nombre
$$;
comment on function public.listado_socios(uuid) is 'Socios activos del club con su teléfono. Solo para quien gestiona socios (vacío para los demás).';
revoke execute on function public.listado_socios(uuid) from public, anon;
grant execute on function public.listado_socios(uuid) to authenticated;
