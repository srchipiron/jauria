-- Jauría · abrir la sede de madrugada (10/12/2026; lo vio Puri en las comprobaciones de las 02:50).
--
-- Sin hora, `sede_abrir` cerraba la sede «a las 3 de la madrugada que vienen». Abriendo entre las 2:45 y las 3:00
-- de Madrid, esas 3 quedaban a menos de 15 minutos y la propia función decía «Elige hasta qué hora estará abierta»
-- (JAU143), aunque nadie había elegido nada. Ahora, si las 3 que vienen están a menos de una hora, vale la noche
-- siguiente (con el tope de 18 horas de siempre).

-- Hora de cierre si nadie elige: las 3 de la madrugada que vienen, o la noche siguiente si quedan menos de una hora;
-- nunca más de 18 horas. Aparte para poder probarla a cualquier hora.
create function private.sede_cierre_por_defecto(p_ahora timestamptz)
returns timestamptz language plpgsql immutable set search_path = '' as $$
declare
  v_cierre timestamptz := (((p_ahora at time zone 'Europe/Madrid') - interval '3 hours')::date + 1 + time '03:00') at time zone 'Europe/Madrid';
begin
  if v_cierre < p_ahora + interval '1 hour' then
    v_cierre := v_cierre + interval '1 day';
  end if;
  return least(v_cierre, p_ahora + interval '18 hours');
end
$$;
revoke all on function private.sede_cierre_por_defecto(timestamptz) from public, anon, authenticated;

create or replace function public.sede_abrir(p_club uuid, p_hasta timestamptz default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_ap uuid;
begin
  perform private.sede_exigir(p_club);
  if p_hasta is null then
    p_hasta := private.sede_cierre_por_defecto(now());
  end if;
  if not private.sede_tiene_llave(p_club) then
    raise exception 'Solo abre y cierra la sede quien tiene llave o la junta.' using hint = 'JAU145';
  end if;
  if p_hasta is null or p_hasta < now() + interval '15 minutes' or p_hasta > now() + interval '18 hours' then
    raise exception 'Elige hasta qué hora estará abierta (de 15 minutos a 18 horas desde ahora).' using hint = 'JAU143';
  end if;
  select a.id into v_ap from public.sede_aperturas a where a.club_id = p_club and a.cerrada_en is null for update;
  if v_ap is null then
    insert into public.sede_aperturas (club_id, abierta_por, hasta) values (p_club, v_yo, p_hasta) returning id into v_ap;
  else
    update public.sede_aperturas set hasta = p_hasta where id = v_ap;
  end if;
end
$$;
revoke all on function public.sede_abrir(uuid, timestamptz) from public, anon;
grant execute on function public.sede_abrir(uuid, timestamptz) to authenticated;
