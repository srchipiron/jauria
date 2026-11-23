-- Jauría · refuerzos de seguridad tras la revisión del 23/11/2026.
--
--   1. Nadie entra en un club sin aceptar una invitación: una junta ya no puede meter a alguien de otro club
--      por su cuenta (y así ver su teléfono). Altas solo por `invitacion_aceptar` o la administración. JAU043.
--   2. Las invitaciones de presidente solo las ve y anula la administración: una junta no puede usar ese enlace.
--   3. Ubicación en directo: solo la comparte y la ve quien sigue en el club; las posiciones de más de un día se borran.
--   4. Galería: como mucho 40 fotos por persona y club (antes 200), para que nadie agote el tope del club.
--   5. «Quiero unirme» con freno: 3 pendientes por email y club, 200 por club. JAU044.
--   6. Los perfiles de quien se dio de baja dejan de verse en el club.
--   7. Permisos de tabla ajustados en las tablas nuevas, y sin sesión no se usa el esquema privado.

-- ---------------------------------------------------------------------------------------------
-- 1. Altas en un club, solo por invitación
-- ---------------------------------------------------------------------------------------------
create or replace function private.miembros_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_club uuid;
  v_toca_presidente boolean;
  v_canje boolean := coalesce(current_setting('jauria.canje', true), '') = '1';
begin
  if tg_op = 'UPDATE' and (new.club_id <> old.club_id or new.usuario_id <> old.usuario_id) then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  -- Con sesión, solo se entra aceptando una invitación (la marca la pone `invitacion_aceptar`).
  if tg_op = 'INSERT' and (select auth.uid()) is not null and not v_canje then
    raise exception 'Para entrar en el club hace falta una invitación.' using hint = 'JAU043';
  end if;
  if tg_op = 'INSERT' then
    v_club := new.club_id;
    v_toca_presidente := new.rol = 'presidente';
  elsif tg_op = 'DELETE' then
    v_club := old.club_id;
    v_toca_presidente := old.rol = 'presidente';
  else
    v_club := new.club_id;
    v_toca_presidente := (new.rol = 'presidente') <> (old.rol = 'presidente')
                         or (old.rol = 'presidente' and new.activo <> old.activo);
  end if;
  if v_toca_presidente and (select auth.uid()) is not null and not v_canje
     and not private.puede('club.administrar', v_club) then
    raise exception 'Solo quien administra el club puede dar o quitar el cargo de presidente.' using hint = 'JAU030';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Invitaciones de presidente: fuera de la vista de las juntas
-- ---------------------------------------------------------------------------------------------
drop policy "ver invitaciones" on public.invitaciones;
create policy "ver invitaciones" on public.invitaciones for select to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
         and (rol <> 'presidente' or (select private.es_admin())));
drop policy "anular" on public.invitaciones;
create policy "anular" on public.invitaciones for update to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
         and (rol <> 'presidente' or (select private.es_admin())))
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));

-- ---------------------------------------------------------------------------------------------
-- 3. Ubicación en directo: solo quien sigue en el club; limpieza de lo viejo
-- ---------------------------------------------------------------------------------------------
create or replace function private.veo_ubicaciones_de(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.salidas s
    where s.id = p_salida
      and private.puede('privado.ver', s.club_id)
      and (exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = (select auth.uid()))
           or private.puede('salidas.organizar', s.club_id))
  )
$$;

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
  -- De paso, fuera lo que tenga más de un día: no se guarda por dónde anduvo nadie.
  delete from public.ubicaciones u where u.actualizada_en < now() - interval '1 day';
  return new;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Galería: 40 fotos por persona y club
-- ---------------------------------------------------------------------------------------------
create or replace function private.me_caben_fotos_de_galeria(p_nombre text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from storage.objects o
          where o.bucket_id = 'club'
            and o.name like split_part(p_nombre, '/', 1) || '/g.' || (select auth.uid())::text || '.%') < 40
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. «Quiero unirme» con freno
-- ---------------------------------------------------------------------------------------------
create function private.solicitudes_freno()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.solicitudes s
      where s.club_id = new.club_id and lower(s.email) = lower(new.email) and s.estado = 'pendiente') >= 3
     or (select count(*) from public.solicitudes s where s.club_id = new.club_id and s.estado = 'pendiente') >= 200 then
    raise exception 'Ya hemos recibido tu solicitud. La junta del club te contestará.' using hint = 'JAU044';
  end if;
  return new;
end
$$;
create trigger a_freno before insert on public.solicitudes for each row execute function private.solicitudes_freno();

-- ---------------------------------------------------------------------------------------------
-- 6. Perfiles: solo de quien sigue en un club conmigo
-- ---------------------------------------------------------------------------------------------
create or replace function private.comparte_club(p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.miembros m
    where m.usuario_id = p_usuario and m.activo and m.club_id = any (private.clubes_con('privado.ver'))
  )
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Permisos de tabla justos
-- ---------------------------------------------------------------------------------------------
revoke all on public.salida_fotos, public.votos_moto_del_dia, public.ubicaciones, public.incidencias from anon, authenticated;
grant select, insert, delete on public.salida_fotos to authenticated;
grant select, insert, update, delete on public.votos_moto_del_dia, public.ubicaciones to authenticated;
grant select, insert on public.incidencias to authenticated;
-- Las tablas que se creen a partir de ahora empiezan cerradas; cada migración concede lo que haga falta.
alter default privileges in schema public revoke all on tables from anon, authenticated;
-- Sin sesión no hace falta nada del esquema privado (las reglas públicas no lo usan).
revoke usage on schema private from anon;
