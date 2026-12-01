-- Mejoras de la auditoría completa del 1/12/2026 (las decide Claude por el dueño: «No preguntar: decidir»).

-- 1. La Liga pública (el escaparate entre clubes) solo cuenta salidas que creó quien organiza (`con_organizador`).
--    Desde una web no se puede comprobar que la posición del móvil sea de verdad: tres amigos de un grupo, falseando
--    «Estoy aquí» desde casa, confirmaban una salida propuesta y subían su grupo al primer puesto. Dentro del club todo
--    sigue igual (La Manada), pero la comparación entre clubes ya no se gana así.
create or replace function public.liga_clubes(p_mes text default null)
returns table (slug text, nombre text, color text, logo_ruta text, tipo text, miembros int, km bigint, km_por_miembro numeric)
language sql stable security definer set search_path = '' as $$
  with mes as (
    select coalesce(nullif(p_mes, ''), to_char(now() at time zone 'Europe/Madrid', 'YYYY-MM')) as m
  ),
  -- Cada persona cuenta como mucho 300 km al día (aunque haga varias salidas ese día).
  por_dia as (
    select s.club_id, a.usuario_id, (s.fecha at time zone 'Europe/Madrid')::date as dia,
           least(300, sum(least(coalesce(s.ruta_km, 0), (select (j.puntos->>'km_tope')::int from public.ajustes_manada j where j.id = 1)))) as km
    from public.salidas s
    join public.asistencias a on a.salida_id = s.id and a.fue is not false
    join public.miembros mm on mm.club_id = s.club_id and mm.usuario_id = a.usuario_id and mm.activo and mm.rol <> 'simpatizante'
    cross join mes
    where s.estado = 'programada' and s.fecha < now() and s.oficial and s.con_organizador and private.salida_cuenta(s.id)
      and to_char(s.fecha at time zone 'Europe/Madrid', 'YYYY-MM') = mes.m
    group by s.club_id, a.usuario_id, (s.fecha at time zone 'Europe/Madrid')::date
  ),
  km as (
    select d.club_id, sum(d.km)::bigint as km from por_dia d group by d.club_id
  ),
  gente as (
    select m.club_id, count(*)::int as n
    from public.miembros m
    where m.activo and m.rol <> 'simpatizante'
    group by m.club_id
  )
  select c.slug, c.nombre, c.color, c.logo_ruta, c.tipo::text, coalesce(g.n, 0), k.km,
         round(k.km::numeric / greatest(coalesce(g.n, 0), 3), 1)
  from km k
  join public.clubes c on c.id = k.club_id
  left join gente g on g.club_id = c.id
  where c.activo and c.en_liga and k.km > 0
  order by 8 desc, c.nombre
  limit 20
$$;

-- 2. Nombrar a alguien de la junta (al cambiarle el rol o al invitarle) es solo de quien administra el club, como ya
--    lo era quitarle de ella (JAU032). Antes la junta podía subir a otros a la junta y repartir así el acceso a
--    teléfonos y contactos de emergencia sin la presidencia.
create or replace function private.miembros_nombrar_junta()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null
     and new.rol = 'junta' and old.rol is distinct from 'junta'
     -- Al aceptar una invitación (de la presidencia) quien vuelve recupera el rol de la invitación.
     and coalesce(current_setting('jauria.canje', true), '') <> '1'
     and not private.puede('club.administrar', new.club_id) then
    raise exception 'A la junta solo la nombra quien administra el club.' using hint = 'JAU032';
  end if;
  return new;
end
$$;
create trigger a_nombrar_junta before update of rol on public.miembros
  for each row execute function private.miembros_nombrar_junta();

create or replace function private.invitaciones_a_la_junta()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null
     and new.rol = 'junta' and (tg_op = 'INSERT' or old.rol is distinct from 'junta')
     and not private.puede('club.administrar', new.club_id) then
    raise exception 'A la junta solo la nombra quien administra el club.' using hint = 'JAU032';
  end if;
  return new;
end
$$;
create trigger a_invitar_a_la_junta before insert or update of rol on public.invitaciones
  for each row execute function private.invitaciones_a_la_junta();

-- 3. Salidas con inscripción: un solo cupo. Las plazas de la salida y las de la inscripción iban por separado (con una
--    salida de 3 plazas se inscribían 5). Ahora la inscripción cuenta con quienes ya van (apuntados), la gente de fuera
--    y los acompañantes, y el tope es el menor de los dos números.
create or replace function private.plazas_ocupadas(p_salida uuid)
returns int language sql stable security definer set search_path = '' as $$
  select (
    (select s.apuntados from public.salidas s where s.id = p_salida)
    + coalesce((select sum(case when exists (select 1 from public.asistencias a
                                             where a.salida_id = i.salida_id and a.usuario_id = i.usuario_id)
                                then i.acompanantes else 1 + i.acompanantes end)
                from public.inscripciones i where i.salida_id = p_salida), 0)
  )::int
$$;
revoke all on function private.plazas_ocupadas(uuid) from public, anon, authenticated;

create or replace function public.inscripcion_estado(p_salida uuid)
returns table (abierta boolean, ocupadas int, plazas int, mia uuid)
language sql stable security definer set search_path = '' as $$
  select s.inscripcion and s.estado = 'programada' and s.fecha > now()
           and (s.inscripcion_hasta is null or s.inscripcion_hasta > now()),
         case when s.plazas is null
              then coalesce((select sum(1 + i.acompanantes) from public.inscripciones i where i.salida_id = s.id), 0)::int
              else private.plazas_ocupadas(s.id) end,
         case when s.plazas is null then s.inscripcion_plazas
              when s.inscripcion_plazas is null then s.plazas
              else least(s.plazas, s.inscripcion_plazas) end,
         (select i.id from public.inscripciones i where i.salida_id = s.id and i.usuario_id = (select auth.uid()))
  from public.salidas s
  where s.id = p_salida
    and (s.abierta and exists (select 1 from public.clubes c where c.id = s.club_id and c.activo)
         or private.puede('privado.ver', s.club_id))
$$;

create or replace function public.inscribirse(
  p_salida uuid, p_nombre text, p_telefono text, p_email text, p_moto text, p_club_de_origen text,
  p_talla text, p_comida boolean, p_acompanantes int, p_nota text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_s public.salidas;
  v_yo uuid := (select auth.uid());
  v_socio boolean;
  v_miembro boolean;
  v_ocupadas int;
  v_ya_va boolean;
  v_id uuid;
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_telefono text := nullif(btrim(coalesce(p_telefono, '')), '');
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_acomp int := coalesce(p_acompanantes, 0);
begin
  select * into v_s from public.salidas s where s.id = p_salida for update;
  if v_s.id is null or not v_s.inscripcion or v_s.estado <> 'programada' or v_s.fecha <= now()
     or (v_s.inscripcion_hasta is not null and v_s.inscripcion_hasta <= now())
     or not exists (select 1 from public.clubes c where c.id = v_s.club_id and c.activo) then
    raise exception 'La inscripción de esta salida no está abierta.' using hint = 'JAU110';
  end if;
  v_socio := v_yo is not null and private.puede('privado.ver', v_s.club_id);
  v_miembro := v_socio or (v_yo is not null and exists (select 1 from public.miembros m
                                                        where m.club_id = v_s.club_id and m.usuario_id = v_yo and m.activo));
  if not v_socio and not v_s.abierta then
    raise exception 'La inscripción de esta salida no está abierta.' using hint = 'JAU110';
  end if;
  if length(v_nombre) < 2 or length(v_nombre) > 100 or v_acomp not between 0 and 3
     or (p_talla is not null and p_talla not in ('XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'))
     or (v_s.inscripcion_talla and p_talla is null)
     or (not v_miembro and v_telefono is null and v_email is null) then
    raise exception 'Faltan datos de la inscripción: nombre, un teléfono o un email y, si se pide, la talla.' using hint = 'JAU113';
  end if;
  if v_miembro and exists (select 1 from public.inscripciones i where i.salida_id = p_salida and i.usuario_id = v_yo) then
    raise exception 'Ya estás inscrito en esta salida.' using hint = 'JAU112';
  end if;
  if v_email is not null and exists (select 1 from public.inscripciones i where i.salida_id = p_salida and lower(i.email) = v_email) then
    raise exception 'Ya hay una inscripción con ese email en esta salida.' using hint = 'JAU112';
  end if;
  if not v_miembro and (select count(*) from public.inscripciones i where i.salida_id = p_salida and i.usuario_id is null
                      and i.creada_en > now() - interval '10 minutes') >= 20 then
    raise exception 'Demasiadas inscripciones seguidas. Espera unos minutos y vuelve a intentarlo.' using hint = 'JAU114';
  end if;
  -- El cupo de la inscripción.
  select coalesce(sum(1 + i.acompanantes), 0) into v_ocupadas from public.inscripciones i where i.salida_id = p_salida;
  if v_s.inscripcion_plazas is not null and v_ocupadas + 1 + v_acomp > v_s.inscripcion_plazas then
    raise exception 'No quedan plazas en la inscripción.' using hint = 'JAU111';
  end if;
  -- Y el de la salida: quien ya va (apuntado) no ocupa otra plaza, sus acompañantes sí.
  if v_s.plazas is not null then
    v_ya_va := v_yo is not null and exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = v_yo);
    if private.plazas_ocupadas(p_salida) + (case when v_ya_va then 0 else 1 end) + v_acomp > v_s.plazas then
      raise exception 'No quedan plazas en la inscripción.' using hint = 'JAU111';
    end if;
  end if;

  insert into public.inscripciones (salida_id, club_id, usuario_id, nombre, telefono, email, moto, club_de_origen, talla, comida, acompanantes, nota)
  values (p_salida, v_s.club_id, case when v_miembro then v_yo end, v_nombre, left(v_telefono, 30), v_email,
          nullif(left(btrim(coalesce(p_moto, '')), 80), ''), nullif(left(btrim(coalesce(p_club_de_origen, '')), 100), ''),
          case when v_s.inscripcion_talla then p_talla end, v_s.inscripcion_comida and coalesce(p_comida, false), v_acomp,
          nullif(left(btrim(coalesce(p_nota, '')), 300), ''))
  returning id into v_id;
  if v_socio and private.puede('salidas.apuntarse', v_s.club_id) then
    insert into public.asistencias (salida_id, usuario_id, club_id) values (p_salida, v_yo, v_s.club_id)
    on conflict (salida_id, usuario_id) do nothing;
  end if;
  return v_id;
end
$$;

-- 4. El resumen de la ruta, con «una salida por persona y día» también cuando dos salidas son a la misma hora (antes
--    las dos daban los puntos de ir).
create or replace function public.resumen_de_salida(p_salida uuid)
returns table (usuario_id uuid, donde text, puntos int, organiza boolean, moto_del_dia boolean)
language sql stable security definer set search_path = '' as $$
  with s as (
    select x.* from public.salidas x
    where x.id = p_salida and x.estado = 'programada' and x.fecha < now() and private.puede('privado.ver', x.club_id)
  ),
  aj as (
    select (p.puntos->>'salida')::int as salida, (p.puntos->>'km_tope')::int as km_tope, (p.puntos->>'organizar')::int as organizar,
           (p.puntos->>'por_asistente')::int as por_asistente, (p.puntos->>'tope_asistentes')::int as tope_asistentes,
           (p.puntos->>'foto')::int as foto, (p.puntos->>'fotos_por_salida')::int as fotos_por_salida,
           (p.puntos->>'moto_del_dia')::int as moto_del_dia, (p.puntos->>'puntual')::int as puntual
    from public.ajustes_manada p where p.id = 1
  ),
  cuenta as (select private.salida_cuenta(p_salida) as si),
  van as (
    select a.usuario_id from public.asistencias a join s on s.id = a.salida_id where a.fue is not false
  ),
  fueron as (
    select v.usuario_id from van v cross join s
    where (select si from cuenta)
      and not exists (
        select 1 from public.asistencias a2 join public.salidas s2 on s2.id = a2.salida_id
        where a2.usuario_id = v.usuario_id and a2.fue is not false and s2.id <> s.id and s2.club_id = s.club_id
          and s2.estado = 'programada' and s2.fecha < now()
          and (s2.fecha at time zone 'Europe/Madrid')::date = (s.fecha at time zone 'Europe/Madrid')::date
          and (s2.oficial::int > s.oficial::int
               or (s2.oficial = s.oficial and s2.fecha < s.fecha)
               or (s2.oficial = s.oficial and s2.fecha = s.fecha and s2.id < s.id))
          and private.salida_cuenta(s2.id))
  ),
  recuento as (
    select vo.elegido_id, count(*) as n
    from public.votos_moto_del_dia vo
    where vo.salida_id = p_salida and vo.votante_id in (select usuario_id from van) and vo.elegido_id in (select usuario_id from van)
    group by vo.elegido_id
  ),
  ganadora as (
    select r.elegido_id from recuento r
    where (select si from cuenta) and r.n >= 2
      and r.n > coalesce((select max(r2.n) from recuento r2 where r2.elegido_id <> r.elegido_id), 0)
  )
  select v.usuario_id,
         coalesce((select l.donde from public.llegadas l where l.salida_id = p_salida and l.usuario_id = v.usuario_id), 'sin_marcar'),
         (case when v.usuario_id in (select usuario_id from fueron)
               then (select aj.salida from aj) + case when s.oficial then floor(least(coalesce(s.ruta_km, 0), (select aj.km_tope from aj)))::int else 0 end
               else 0 end
          + case when (select si from cuenta) and v.usuario_id = s.creado_por and (select count(*) from fueron) >= 2
                 then (select aj.organizar from aj) + least((select aj.por_asistente from aj) * (select count(*) from fueron f where f.usuario_id <> s.creado_por), (select aj.tope_asistentes from aj))
                 else 0 end
          + case when (select si from cuenta)
                 then least((select count(*) from public.salida_fotos g where g.salida_id = p_salida and g.autor_id = v.usuario_id), (select aj.fotos_por_salida from aj)) * (select aj.foto from aj)
                 else 0 end
          + case when v.usuario_id in (select elegido_id from ganadora) then (select aj.moto_del_dia from aj) else 0 end
          + case when (select si from cuenta) and exists (select 1 from public.llegadas l where l.salida_id = p_salida and l.usuario_id = v.usuario_id and l.llegado_en <= s.fecha)
                 then (select aj.puntual from aj) else 0 end)::int,
         v.usuario_id = s.creado_por,
         v.usuario_id in (select elegido_id from ganadora)
  from van v cross join s
  order by 3 desc
$$;
