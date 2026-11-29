-- «Quiero ser socio»: el simpatizante de un club pide pasar a socio desde la app, sin rellenar nada.
-- Va como una solicitud más (la junta la ve con las de la web, en la campana y por correo), con `usuario_id`:
-- así la junta sabe que ya tiene cuenta y lo resuelve cambiándole el rol en su ficha (no hace falta invitarlo).

alter table public.solicitudes add column usuario_id uuid references auth.users (id) on delete cascade;
create index solicitudes_usuario_idx on public.solicitudes (usuario_id);

-- Solo la manda uno mismo, siendo simpatizante activo del club; y no se cambia después.
create or replace function private.solicitudes_usuario()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.usuario_id is distinct from old.usuario_id then
      raise exception 'Quién pidió ser socio no se cambia.' using hint = 'JAU086';
    end if;
    return new;
  end if;
  if new.usuario_id is null then
    return new;
  end if;
  if (auth.uid() is not null and new.usuario_id <> auth.uid())
     or not exists (select 1 from public.miembros m
                    where m.club_id = new.club_id and m.usuario_id = new.usuario_id
                      and m.activo and m.rol = 'simpatizante') then
    raise exception 'Solo un simpatizante del club pide ser socio, y por sí mismo.' using hint = 'JAU086';
  end if;
  -- Una sola pendiente por persona y club (sin error: ya está pedido).
  if exists (select 1 from public.solicitudes s
             where s.club_id = new.club_id and s.usuario_id = new.usuario_id and s.estado = 'pendiente') then
    return null;
  end if;
  return new;
end
$$;

-- Va antes que el freno por email (`a_freno`… los disparadores se ordenan por nombre).
create trigger a0_usuario before insert or update on public.solicitudes
  for each row execute function private.solicitudes_usuario();

-- Al dejar de ser simpatizante (pasa a otro rol o se va), su petición se cierra sola.
create or replace function private.cerrar_peticion_de_socio()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.rol = 'simpatizante' and (new.rol <> 'simpatizante' or not new.activo) then
    update public.solicitudes s
       set estado = case when new.activo then 'aceptada' else 'rechazada' end
     where s.club_id = new.club_id and s.usuario_id = new.usuario_id and s.estado = 'pendiente';
  end if;
  return null;
end
$$;

create trigger z_cierra_peticion after update of rol, activo on public.miembros
  for each row execute function private.cerrar_peticion_de_socio();

-- Para la pantalla del simpatizante: si ya lo ha pedido (la tabla de solicitudes no la lee él).
create or replace function public.he_pedido_ser_socio(p_club uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.solicitudes s
                 where s.club_id = p_club and s.usuario_id = (select auth.uid()) and s.estado = 'pendiente');
$$;
revoke execute on function public.he_pedido_ser_socio(uuid) from public, anon;
grant execute on function public.he_pedido_ser_socio(uuid) to authenticated;
