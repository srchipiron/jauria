-- Jauría · la trampa de puntos de los grupos (auditoría por roles del 27/11/2026, reproducida por un probador).
--
-- Un miembro raso de un grupo proponía una salida para dentro de dos minutos (en un grupo nace oficial), con una ruta
-- inventada, y al pasar lista añadía a todo el grupo con «¿Vino alguien sin apuntarse?»: puntos para todos y el grupo
-- primero en la Liga. Dos cierres:
--   1. Pasar lista: solo quien organiza salidas (`salidas.organizar`) añade a quien no estaba apuntado. Quien solo
--      lleva la suya (`salidas.proponer`) marca quién fue de entre los apuntados.
--   2. En un grupo (donde lo que propone un miembro nace oficial), una salida cuenta para puntos si la creó alguien
--      que organiza salidas, o si se propuso con 24 horas de antelación. La improvisada de un miembro («en una hora, café») se puede hacer, pero no da puntos (salvo que
--      tres de los que fueron marquen «Estoy aquí» y se propusiera el día antes: lo de siempre para las libres).
-- Errores nuevos (HINT): ninguno.

create or replace function private.salida_cuenta(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (s.oficial and (
            -- En un club, oficial solo lo es lo que crea o da por buena («Hacer oficial») quien organiza salidas.
            (select c.tipo from public.clubes c where c.id = s.club_id) <> 'grupo'
            or s.creado_por is null
            or s.creado_en <= s.fecha - interval '24 hours'
            or exists (select 1 from public.miembros m
                       join public.permisos_rol pr on pr.club_id = m.club_id and pr.rol = m.rol and pr.permiso = 'salidas.organizar'
                       where m.club_id = s.club_id and m.usuario_id = s.creado_por and m.activo)))
      or (s.creado_en <= s.fecha - interval '24 hours'
          and (select count(*) from public.llegadas l
               join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
               where l.salida_id = s.id) >= 3)
  from public.salidas s where s.id = p_salida
$$;

create or replace function public.pasar_lista(p_salida uuid, p_fueron uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_nuevos int;
  v_fueron int;
  v_organiza boolean;
begin
  select * into v_salida from public.salidas s where s.id = p_salida;
  v_organiza := v_salida.id is not null and private.puede('salidas.organizar', v_salida.club_id);
  if v_salida.id is null
     or not (v_organiza
             or (v_salida.creado_por = (select auth.uid()) and private.puede('salidas.proponer', v_salida.club_id))) then
    raise exception 'Solo quien organiza salidas pasa lista.' using hint = 'JAU074';
  end if;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha > now() then
    raise exception 'La lista se pasa cuando la salida ya ha empezado.' using hint = 'JAU075';
  end if;
  if v_salida.fecha < now() - interval '14 days' and not private.es_admin() then
    raise exception 'La lista se pasa en las dos semanas siguientes a la salida.' using hint = 'JAU078';
  end if;

  -- Quien vino sin apuntarse (y es del club): lo añade solo quien organiza salidas. Si no caben, las plazas crecen.
  if v_organiza then
    select count(*) into v_nuevos from unnest(coalesce(p_fueron, '{}')) u
    where not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = u)
      and exists (select 1 from public.miembros m where m.club_id = v_salida.club_id and m.usuario_id = u and m.activo and m.rol <> 'simpatizante');
    if v_nuevos > 0 then
      if v_salida.plazas is not null and v_salida.apuntados + v_nuevos > v_salida.plazas then
        update public.salidas set plazas = v_salida.apuntados + v_nuevos where id = p_salida;
      end if;
      perform set_config('jauria.lista', 'si', true);
      insert into public.asistencias (salida_id, usuario_id, club_id)
      select p_salida, u, v_salida.club_id from unnest(coalesce(p_fueron, '{}')) u
      where exists (select 1 from public.miembros m where m.club_id = v_salida.club_id and m.usuario_id = u and m.activo and m.rol <> 'simpatizante')
      on conflict do nothing;
      perform set_config('jauria.lista', '', true);
    end if;
  end if;

  update public.asistencias a
  set fue = (a.usuario_id = any (coalesce(p_fueron, '{}'))
             or exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id))
  where a.salida_id = p_salida;
  select count(*) into v_fueron from public.asistencias a where a.salida_id = p_salida and a.fue;
  return v_fueron;
end
$$;
