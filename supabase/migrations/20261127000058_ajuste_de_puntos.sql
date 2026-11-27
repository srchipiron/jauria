-- Jauría · ajustar los puntos de La Manada de una persona de verdad (pedido por el dueño el 27/11/2026).
--
-- Hasta ahora los puntos a mano (`puntos_extra`) eran solo para usuarios del laboratorio. La administración de Jauría
-- puede ya sumar o quitar puntos a cualquier miembro activo de un club, para corregir lo que la app no ve (alguien fue
-- y el móvil no le dejó marcar «Estoy aquí», un premio del club, una trampa). Condiciones:
--   - solo la administración (`exigir_admin`, con el segundo paso), nunca a sí misma;
--   - de 1 a 1.000 puntos por ajuste, en positivo o negativo, y siempre con motivo (5 a 120 letras);
--   - el motivo lo ve la persona en su historial («Puntos de la administración: …», ya lo hacía `mis_puntos`);
--   - cada ajuste y cada deshacer quedan en el registro de la administración.
-- La Manada ya suma `puntos_extra` en la temporada en que se pusieron (migraciones 36 y 51): no cambia nada más.
-- Ojo: el rango más alto (`miembros.rango_max`) solo sube; deshacer un ajuste no lo baja.
--
-- Error nuevo: JAU097  El ajuste de puntos no es válido.

comment on table public.puntos_extra is 'Puntos de La Manada puestos a mano por la administración: a usuarios del laboratorio (pruebas) o ajustes con motivo a miembros de verdad.';

create function public.admin_ajustar_puntos(p_club uuid, p_usuario uuid, p_puntos int, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_motivo text := btrim(coalesce(p_motivo, ''));
begin
  if p_usuario = v_yo then
    raise exception 'No puedes ajustar tus propios puntos.' using hint = 'JAU097';
  end if;
  if p_puntos is null or p_puntos = 0 or abs(p_puntos) > 1000 then
    raise exception 'Los puntos van de 1 a 1.000 (para quitar, en negativo).' using hint = 'JAU097';
  end if;
  if length(v_motivo) < 5 or length(v_motivo) > 120 then
    raise exception 'Escribe el motivo (de 5 a 120 letras): lo verá la persona.' using hint = 'JAU097';
  end if;
  if not exists (select 1 from public.miembros m where m.usuario_id = p_usuario and m.club_id = p_club and m.activo) then
    raise exception 'Esa persona no es de ese club.' using hint = 'JAU097';
  end if;
  insert into public.puntos_extra (club_id, usuario_id, puntos, motivo) values (p_club, p_usuario, p_puntos, v_motivo);
  perform private.anotar(v_yo, 'Ajuste de puntos',
    jsonb_build_object('usuario', p_usuario, 'club', p_club, 'puntos', p_puntos, 'motivo', v_motivo));
end
$$;

-- Deshacer un ajuste (también uno del laboratorio).
create function public.admin_quitar_ajuste(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v public.puntos_extra;
begin
  delete from public.puntos_extra where id = p_id returning * into v;
  if v.id is null then
    raise exception 'Ese ajuste ya no existe.' using hint = 'JAU097';
  end if;
  perform private.anotar(v_yo, 'Ajuste de puntos deshecho',
    jsonb_build_object('usuario', v.usuario_id, 'club', v.club_id, 'puntos', v.puntos, 'motivo', v.motivo));
end
$$;

-- Los clubes de una persona con sus ajustes (los 10 últimos de cada club) y lo que suman.
create function public.admin_ajustes_de(p_usuario uuid)
returns table (club_id uuid, nombre text, slug text, rol public.rol_club, suma int, ajustes jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select c.id, c.nombre, c.slug, m.rol,
         coalesce((select sum(e.puntos)::int from public.puntos_extra e where e.club_id = c.id and e.usuario_id = p_usuario), 0),
         coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'puntos', x.puntos, 'motivo', x.motivo, 'creado_en', x.creado_en)
                                    order by x.creado_en desc)
                   from (select e.id, e.puntos, e.motivo, e.creado_en from public.puntos_extra e
                         where e.club_id = c.id and e.usuario_id = p_usuario
                         order by e.creado_en desc limit 10) x), '[]'::jsonb)
  from public.miembros m join public.clubes c on c.id = m.club_id
  where m.usuario_id = p_usuario and m.activo
  order by c.nombre;
end
$$;

revoke all on function public.admin_ajustar_puntos(uuid, uuid, int, text) from public, anon;
revoke all on function public.admin_quitar_ajuste(uuid) from public, anon;
revoke all on function public.admin_ajustes_de(uuid) from public, anon;
grant execute on function public.admin_ajustar_puntos(uuid, uuid, int, text) to authenticated;
grant execute on function public.admin_quitar_ajuste(uuid) to authenticated;
grant execute on function public.admin_ajustes_de(uuid) to authenticated;
