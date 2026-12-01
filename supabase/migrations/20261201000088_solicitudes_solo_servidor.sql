-- Auditoría completa del 1/12/2026: «Quiero unirme» y «Crea tu club o grupo» se podían mandar por la API con cualquier
-- cuenta (también una recién creada por un enlace abierto), sin el control antirrobots. La 78 solo se lo quitó a quien
-- no ha entrado. Ahora las dos las guarda solo el servidor (con la clave de servicio, tras el control antirrobots), salvo
-- «Quiero ser socio», que el simpatizante manda con su sesión y siempre a su nombre (lo comprueba además `a0_usuario`).
revoke insert on public.peticiones_alta from authenticated;
drop policy if exists "cualquiera la manda" on public.peticiones_alta;

drop policy if exists "mandar solicitud" on public.solicitudes;
create policy "quiero ser socio" on public.solicitudes for insert to authenticated
  with check (
    estado = 'pendiente'
    and usuario_id = (select auth.uid())
    and exists (select 1 from public.clubes c where c.id = club_id and c.activo)
  );

-- La tarea de cada noche que borra las solicitudes cerradas de más de 90 días fallaba entera si alguna tenía una
-- invitación ya usada: al borrarla, su `solicitud_id` se queda vacío y el disparador de invitaciones lo tomaba por un
-- cambio en una invitación cerrada (JAU041). Ahora ese dato se puede quedar vacío, como ya pasaba con quien invitó.
create or replace function private.invitaciones_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- Lo que no decide quien invita.
    new.token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    new.estado := 'pendiente';
    new.aceptada_por := null;
    new.aceptada_en := null;
    -- Desde la app, con sesión, nadie invita como presidente; la administración lo hace como sistema.
    if new.rol = 'presidente' and (select auth.uid()) is not null then
      raise exception 'Solo quien administra el club puede dar o quitar el cargo de presidente.' using hint = 'JAU030';
    end if;
    if new.solicitud_id is not null
       and not exists (select 1 from public.solicitudes s where s.id = new.solicitud_id and s.club_id = new.club_id) then
      raise exception 'Esa solicitud es de otro club.' using hint = 'JAU010';
    end if;
    return new;
  end if;

  if new.club_id <> old.club_id then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  if old.estado <> 'pendiente' then
    -- Lo único que se deja pasar: que se borre la cuenta de quien invitó o de quien aceptó, o la solicitud de la que
    -- salió (la base de datos deja entonces ese dato vacío).
    if (to_jsonb(new) - 'creada_por' - 'aceptada_por' - 'solicitud_id')
         = (to_jsonb(old) - 'creada_por' - 'aceptada_por' - 'solicitud_id')
       and (new.creada_por is null or new.creada_por = old.creada_por)
       and (new.aceptada_por is null or new.aceptada_por = old.aceptada_por)
       and (new.solicitud_id is null or new.solicitud_id = old.solicitud_id) then
      return new;
    end if;
    raise exception 'Esa invitación ya está cerrada y no se puede cambiar.' using hint = 'JAU041';
  end if;
  -- Solo `invitacion_aceptar` (que deja esta marca) puede darla por aceptada.
  if new.estado = 'aceptada' and coalesce(current_setting('jauria.canje', true), '') <> '1' then
    raise exception 'Una invitación solo la acepta la persona invitada.' using hint = 'JAU041';
  end if;
  if new.rol = 'presidente' and old.rol <> 'presidente' and (select auth.uid()) is not null then
    raise exception 'Solo quien administra el club puede dar o quitar el cargo de presidente.' using hint = 'JAU030';
  end if;
  new.token := old.token;
  return new;
end
$$;

-- El cargo de alguien de la junta o de la presidencia (también el propio) solo lo cambia quien administra el club,
-- como ya pasaba con su rol (JAU032). Antes, alguien de la junta podía ponerse «Presidente» de cargo, o cambiar el de
-- un compañero, por la API.
create or replace function private.miembros_cargo_de_la_junta()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null
     and new.cargo is distinct from old.cargo
     and old.rol in ('junta', 'presidente')
     and not private.puede('club.administrar', new.club_id) then
    raise exception 'A alguien de la junta solo lo cambia quien administra el club.' using hint = 'JAU032';
  end if;
  return new;
end
$$;
create trigger a_cargo_de_la_junta before update of cargo on public.miembros
  for each row execute function private.miembros_cargo_de_la_junta();
