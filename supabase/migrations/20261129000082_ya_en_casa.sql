-- «Ya estoy en casa» (29/11/2026, pedido por el dueño: «hacer algo para finalizar la ruta… que cada persona haga un
-- "ya en casa" y así se cierre, aunque se cierre también por tiempo»).
--   · Cada uno de los que van, cuando la salida ya ha empezado, pulsa «Ya estoy en casa»: deja de compartir su
--     ubicación (se borra) y los demás lo ven en la lista («🏠 en casa»). Tranquilidad para el grupo.
--   · La ruta termina cuando han vuelto todos los que llegaron al punto de encuentro (o, si nadie marcó «Estoy aquí»,
--     todos los apuntados) o, si no, sola a las 14 horas de la hora de salida (lo de siempre). Terminada: se acaba el
--     directo (mapa, radio, problemas en ruta) para todos. Lo calcula `public.salida_terminada`.
-- Error nuevo: JAU087 (ya en casa).

create table public.vueltas (
  salida_id uuid not null references public.salidas (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  vuelto_en timestamptz not null default now(),
  primary key (salida_id, usuario_id)
);
comment on table public.vueltas is 'Quién ha pulsado «Ya estoy en casa» en cada salida, y cuándo. Solo se marca con public.ya_en_casa.';
create index vueltas_club_idx on public.vueltas (club_id);
create index vueltas_usuario_idx on public.vueltas (usuario_id);
alter table public.vueltas enable row level security;
grant select on public.vueltas to authenticated;
grant all on public.vueltas to service_role;
create policy vueltas_ver on public.vueltas for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));

create function public.ya_en_casa(p_salida uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_cuando timestamptz;
begin
  select * into v_salida from public.salidas where id = p_salida;
  if v_salida.id is null or not private.puede('privado.ver', v_salida.club_id) then
    raise exception 'Esa salida no existe.' using hint = 'JAU087';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = (select auth.uid())) then
    raise exception 'Solo marca que ha vuelto quien va a la salida.' using hint = 'JAU087';
  end if;
  if v_salida.estado <> 'programada' or now() < v_salida.fecha or now() > v_salida.fecha + interval '1 day' then
    raise exception '«Ya estoy en casa» vale desde la hora de salida hasta el día siguiente.' using hint = 'JAU087';
  end if;
  insert into public.vueltas (salida_id, usuario_id, club_id) values (p_salida, (select auth.uid()), v_salida.club_id)
  on conflict (salida_id, usuario_id) do nothing;
  delete from public.ubicaciones u where u.salida_id = p_salida and u.usuario_id = (select auth.uid());
  select v.vuelto_en into v_cuando from public.vueltas v where v.salida_id = p_salida and v.usuario_id = (select auth.uid());
  return v_cuando;
end
$$;
revoke all on function public.ya_en_casa(uuid) from public, anon;
grant execute on function public.ya_en_casa(uuid) to authenticated;

-- Si la ruta ha terminado: todos en casa (los que llegaron al punto, o si nadie llegó, los apuntados) o 14 h después.
create function public.salida_terminada(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select s.fecha + interval '14 hours' < now()
      or (s.fecha < now() and exists (select 1 from public.vueltas v where v.salida_id = s.id)
          and not exists (
            select 1 from public.asistencias a
             where a.salida_id = s.id
               and (a.usuario_id in (select l.usuario_id from public.llegadas l where l.salida_id = s.id)
                    or not exists (select 1 from public.llegadas l where l.salida_id = s.id))
               and a.fue is not false
               and not exists (select 1 from public.vueltas v where v.salida_id = s.id and v.usuario_id = a.usuario_id)))
  from public.salidas s
  where s.id = p_salida and private.puede('privado.ver', s.club_id)
$$;
revoke all on function public.salida_terminada(uuid) from public, anon;
grant execute on function public.salida_terminada(uuid) to authenticated;

-- La ubicación: quien ya está en casa no la vuelve a mandar (la misma función de la migración 20, con eso).
create or replace function private.ubicaciones_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  if tg_op = 'UPDATE' and (new.salida_id <> old.salida_id or new.usuario_id <> old.usuario_id) then
    raise exception 'Una ubicación no se pasa a otra salida ni a otra persona.' using hint = 'JAU010';
  end if;
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null then
    return new;  -- ya protestará la clave ajena
  end if;
  new.club_id := v_salida.club_id;
  new.actualizada_en := now();
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if now() < v_salida.fecha - interval '2 hours' or now() > v_salida.fecha + interval '14 hours' then
    raise exception 'La ubicación solo se comparte el día de la salida: desde 2 horas antes de la hora de quedar.' using hint = 'JAU080';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = new.salida_id and a.usuario_id = new.usuario_id)
     or ((select auth.uid()) is not null and not private.puede('privado.ver', v_salida.club_id)) then
    raise exception 'Solo comparte su ubicación quien está apuntado a la salida.' using hint = 'JAU081';
  end if;
  -- Quien ya está en casa (o la ruta ya ha terminado: todos en casa) deja de compartir.
  if exists (select 1 from public.vueltas v where v.salida_id = new.salida_id and v.usuario_id = new.usuario_id) then
    raise exception 'Ya estás en casa: tu ubicación ya no se comparte en esta salida.' using hint = 'JAU087';
  end if;
  -- De paso, fuera lo que tenga más de un día: no se guarda por dónde anduvo nadie.
  delete from public.ubicaciones u where u.actualizada_en < now() - interval '1 day';
  return new;
end
$$;

-- Resumen de la ruta (pedido por el dueño: «quién asistió, cuántos puntos se llevó… y que lo vean los demás»).
-- Una fila por cada persona que fue a una salida ya celebrada, con los puntos que le dio ESA salida, calculados con las
-- mismas reglas que La Manada (`private.puntos_de`): ir (con km si es oficial), organizarla, fotos, moto del día y
-- puntualidad. Lo ve la gente del club o grupo (`privado.ver`), no la web pública.
create function public.resumen_de_salida(p_salida uuid)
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
  -- Como en La Manada: una salida por persona y día (si ese día fue a otra que cuenta antes, esta no le da los puntos de ir).
  fueron as (
    select v.usuario_id from van v cross join s
    where (select si from cuenta)
      and not exists (
        select 1 from public.asistencias a2 join public.salidas s2 on s2.id = a2.salida_id
        where a2.usuario_id = v.usuario_id and a2.fue is not false and s2.id <> s.id and s2.club_id = s.club_id
          and s2.estado = 'programada' and s2.fecha < now()
          and (s2.fecha at time zone 'Europe/Madrid')::date = (s.fecha at time zone 'Europe/Madrid')::date
          and (s2.oficial::int > s.oficial::int or (s2.oficial = s.oficial and s2.fecha < s.fecha))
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
revoke all on function public.resumen_de_salida(uuid) from public, anon;
grant execute on function public.resumen_de_salida(uuid) to authenticated;
