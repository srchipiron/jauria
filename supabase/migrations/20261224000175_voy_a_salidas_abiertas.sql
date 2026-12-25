-- Migración 175: «Voy» de un toque en una salida abierta, para quien ya está en otro club o grupo de Jauría.
--
-- Hasta ahora, quien abría la página pública de una salida abierta con su cuenta solo tenía «Quiero ir», que le mandaba
-- a pedir entrar en el club. Ahora se apunta «de visita» (migración 121) desde su club, sin que inviten a su club:
-- cuenta en las plazas, le sale a quien organiza y no da puntos. Solo en salidas abiertas y oficiales de clubes activos
-- y no privados, sin inscripción propia (esas tienen su formulario), y solo a quien no es ya del club que organiza.
-- Si el club de quien va es privado, su nombre no se dice a nadie.
--
-- Sin errores nuevos: vale JAU131.

create function private.salida_para_todos(p_salida uuid, p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.salidas s join public.clubes c on c.id = s.club_id
                  where s.id = p_salida and s.abierta and s.oficial and not s.inscripcion and c.activo and not c.privado
                    and not exists (select 1 from public.miembros m where m.club_id = s.club_id and m.usuario_id = p_usuario and m.activo))
$$;
revoke all on function private.salida_para_todos(uuid, uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.ir_de_visita(p_club uuid, p_salida uuid, p_voy boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_yo uuid := (select auth.uid());
  v_s public.salidas;
  v_id uuid;
begin
  if not p_voy then
    delete from public.inscripciones i using private.visitas v
    where v.inscripcion_id = i.id and v.salida_id = p_salida and i.usuario_id = v_yo and not i.pagada;
    return;
  end if;
  if v_yo is null or not private.puede('salidas.apuntarse', p_club)
     or not (exists (select 1 from private.salida_clubes x where x.salida_id = p_salida and x.club_id = p_club and x.estado = 'acepta')
             or private.salida_para_todos(p_salida, v_yo)) then
    raise exception 'Esa salida no está abierta a tu club.' using hint = 'JAU131';
  end if;
  select * into v_s from public.salidas s where s.id = p_salida for update;
  if v_s.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_s.fecha < now() then
    raise exception 'La salida ya ha pasado.' using hint = 'JAU022';
  end if;
  if exists (select 1 from public.inscripciones i where i.salida_id = p_salida and i.usuario_id = v_yo) then
    return;
  end if;
  if (v_s.plazas is not null and private.plazas_ocupadas(p_salida) >= v_s.plazas)
     or (v_s.inscripcion and v_s.inscripcion_plazas is not null
         and coalesce((select sum(1 + i.acompanantes) from public.inscripciones i where i.salida_id = p_salida), 0) >= v_s.inscripcion_plazas) then
    raise exception 'No quedan plazas en esta salida.' using hint = 'JAU020';
  end if;
  insert into public.inscripciones (salida_id, club_id, usuario_id, nombre, club_de_origen, moto)
  select p_salida, v_s.club_id, v_yo, p.nombre, case when c.privado then null else c.nombre end,
         (select m.nombre from public.motos m where m.usuario_id = v_yo order by m.principal desc, m.creado_en limit 1)
  from public.perfiles p, public.clubes c
  where p.id = v_yo and c.id = p_club
  returning id into v_id;
  insert into private.visitas (inscripcion_id, salida_id, club_id) values (v_id, p_salida, p_club);
end
$function$;

CREATE OR REPLACE FUNCTION public.salidas_conjuntas(p_club uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', s.id, 'titulo', s.titulo, 'fecha', s.fecha, 'punto_encuentro', s.punto_encuentro,
           'encuentro_lat', s.encuentro_lat, 'encuentro_lon', s.encuentro_lon, 'ruta', s.ruta, 'ruta_km', s.ruta_km,
           'descripcion', s.descripcion, 'plazas', s.plazas, 'estado', s.estado,
           'precio', case when s.inscripcion then s.inscripcion_precio end, 'pago', case when s.inscripcion then s.inscripcion_pago end,
           'invitacion', x.estado,
           'anfitrion', jsonb_build_object('nombre', c.nombre, 'slug', c.slug, 'color', c.color, 'logo', c.logo_ruta),
           'van', (select count(*) from private.visitas v where v.salida_id = s.id and v.club_id = p_club),
           'ocupadas', case when s.plazas is null then null else private.plazas_ocupadas(s.id) end,
           'voy', exists (select 1 from public.inscripciones i where i.salida_id = s.id and i.usuario_id = (select auth.uid())))
         order by s.fecha), '[]'::jsonb)
  from (select y.salida_id, y.club_id, y.anfitrion_id, y.estado from private.salida_clubes y where y.club_id = p_club
        union all
        -- Las abiertas a las que voy por mi cuenta, sin que hayan invitado a mi club: solo me salen a mí.
        select v.salida_id, v.club_id, i.club_id, 'abierta'
          from private.visitas v join public.inscripciones i on i.id = v.inscripcion_id
         where v.club_id = p_club and i.usuario_id = (select auth.uid())
           and not exists (select 1 from private.salida_clubes y where y.salida_id = v.salida_id and y.club_id = v.club_id and y.estado = 'acepta')) x
  join public.salidas s on s.id = x.salida_id
  join public.clubes c on c.id = x.anfitrion_id
  where x.club_id = p_club and s.fecha > now() - interval '12 hours' and (s.estado <> 'cancelada'
         or exists (select 1 from public.inscripciones i where i.salida_id = s.id and i.usuario_id = (select auth.uid())))
    and (x.estado = 'abierta' or (x.estado = 'acepta' and private.puede('salidas.apuntarse', p_club))
         or (x.estado = 'invitado' and private.puede('salidas.organizar', p_club)))
$function$;

-- Para quien organiza: además de los clubes invitados, los de quien viene por su cuenta a una salida abierta.
create or replace function public.invitados_de_salida(p_salida uuid)
returns table (club_id uuid, nombre text, estado text, vienen text[])
language sql stable security definer set search_path = '' as $$
  select t.club_id, t.nombre, t.estado, t.vienen from (
    select x.club_id, c.nombre, x.estado, x.creada_en as orden,
           coalesce((select array_agg(i.nombre order by i.creada_en)
                     from private.visitas v join public.inscripciones i on i.id = v.inscripcion_id
                     where v.salida_id = x.salida_id and v.club_id = x.club_id), '{}') as vienen
    from private.salida_clubes x
    join public.clubes c on c.id = x.club_id
    where x.salida_id = p_salida and private.puede('salidas.organizar', x.anfitrion_id)
    union all
    -- De los privados no se dice cuál es (ni su nombre ni su identificador).
    select case when c.privado then null else c.id end, case when c.privado then null else c.nombre end, 'abierta',
           max(i.creada_en), array_agg(i.nombre order by i.creada_en)
    from private.visitas v
    join public.inscripciones i on i.id = v.inscripcion_id
    join public.salidas s on s.id = v.salida_id
    join public.clubes c on c.id = v.club_id
    where v.salida_id = p_salida and private.puede('salidas.organizar', s.club_id)
      and not exists (select 1 from private.salida_clubes x where x.salida_id = v.salida_id and x.club_id = v.club_id)
    group by 1, 2
  ) t
  order by t.estado = 'abierta', t.orden
$$;
