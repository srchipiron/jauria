-- Jauría · tipos de moto.
--
-- Cada socio dice de qué tipo es su moto, y una salida puede limitarse a ciertos tipos (una ruta de pistas,
-- solo trail y enduro, por ejemplo). Si la salida no marca ninguno, vale cualquier moto.
--
-- Error nuevo (HINT):
--   JAU025  La salida es solo para ciertos tipos de moto y la tuya no está entre ellos (o no has dicho cuál es).

create type public.tipo_moto as enum ('trail', 'naked', 'deportiva', 'custom', 'turismo', 'scooter', 'enduro', 'clasica', 'otra');

alter table public.perfiles add column moto_tipo public.tipo_moto;
comment on column public.perfiles.moto_tipo is 'De qué tipo es su moto. Sin rellenar, no puede apuntarse a salidas limitadas por tipo.';

alter table public.salidas add column tipos_moto public.tipo_moto[] not null default '{}';
comment on column public.salidas.tipos_moto is 'Tipos de moto que pueden ir. Vacío: cualquiera.';

-- La regla va con las demás de «me apunto» (se repite la función entera, con la comprobación nueva al final).
create or replace function private.asistencias_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_tipo public.tipo_moto;
begin
  if tg_op = 'UPDATE' then
    if new.salida_id <> old.salida_id or new.usuario_id <> old.usuario_id or new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    select * into v_salida from public.salidas s where s.id = old.salida_id for update;
    -- Sin salida: se está borrando la salida entera (cascada).
    if v_salida.id is not null and v_salida.fecha < now() and (select auth.uid()) is not null then
      raise exception 'La salida ya ha pasado: la lista no se toca.' using hint = 'JAU022';
    end if;
    return old;
  end if;

  -- Bloquea la salida: dos personas no se llevan a la vez la última plaza.
  select * into v_salida from public.salidas s where s.id = new.salida_id for update;
  if v_salida.id is null then
    return new;  -- ya protestará la clave ajena
  end if;
  new.club_id := v_salida.club_id;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha < now() then
    raise exception 'La salida ya ha pasado.' using hint = 'JAU022';
  end if;
  if v_salida.plazas is not null and v_salida.apuntados >= v_salida.plazas then
    raise exception 'No quedan plazas en esta salida.' using hint = 'JAU020';
  end if;

  -- Tipos de moto. Con sesión de usuario; fuera de la app (datos de ejemplo, scripts) no se comprueba.
  if cardinality(v_salida.tipos_moto) > 0 and (select auth.uid()) is not null then
    select p.moto_tipo into v_tipo from public.perfiles p where p.id = new.usuario_id;
    if v_tipo is null then
      raise exception 'Esta salida es solo para ciertos tipos de moto. Pon el tipo de la tuya en tu perfil.' using hint = 'JAU025';
    end if;
    if not (v_tipo = any (v_salida.tipos_moto)) then
      raise exception 'Esta salida es solo para ciertos tipos de moto y la tuya no está entre ellos.' using hint = 'JAU025';
    end if;
  end if;
  return new;
end
$$;

-- La ficha del socio lleva también el tipo de moto (cambia lo que devuelve: hay que crearla de nuevo).
drop function public.ficha_socio(uuid, uuid);
create function public.ficha_socio(p_club uuid, p_usuario uuid)
returns table (
  usuario_id uuid, nombre text, moto text, moto_tipo public.tipo_moto, localidad text, sobre_mi text,
  foto_ruta text, moto_foto_ruta text,
  rol public.rol_club, cargo text, alta_en timestamptz,
  telefono text, emergencia_nombre text, emergencia_telefono text, ve_reservado boolean
)
language sql stable security definer set search_path = '' as $$
  with quien_mira as (
    select private.puede('privado.ver', p_club) as ve_el_club,
           (p_usuario = (select auth.uid())
            or private.puede('socios.gestionar', p_club)
            or private.puede('salidas.organizar', p_club)) as ve_reservado
  )
  select p.id, p.nombre, p.moto, p.moto_tipo, p.localidad, p.sobre_mi, p.foto_ruta, p.moto_foto_ruta,
         m.rol, m.cargo, m.alta_en,
         case when q.ve_reservado or r.telefono_visible then r.telefono end,
         case when q.ve_reservado then r.emergencia_nombre end,
         case when q.ve_reservado then r.emergencia_telefono end,
         q.ve_reservado
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  left join public.perfiles_reservados r on r.usuario_id = p.id
  cross join quien_mira q
  where m.club_id = p_club and m.usuario_id = p_usuario and m.activo
    and (q.ve_el_club or p_usuario = (select auth.uid()))
$$;
revoke execute on function public.ficha_socio(uuid, uuid) from public, anon;
grant execute on function public.ficha_socio(uuid, uuid) to authenticated;
