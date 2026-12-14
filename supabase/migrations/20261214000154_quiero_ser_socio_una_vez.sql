-- «Quiero ser socio», una sola vez (14/12/2026, auditoría nocturna; lo encontró Toni).
--
-- `private.solicitudes_usuario` (migración 79) deja una sola solicitud pendiente por persona y club, pero lo miraba sin
-- candado: varias a la vez podían dejar más de una. Como en la migración 107, un disparador anterior (`a00_candado`, va
-- antes que `a0_usuario` por orden alfabético) coge un candado de la transacción por persona: la segunda espera a que
-- la primera termine y ya la ve.
--
-- Y la solicitud de alguien con cuenta lleva siempre el email de su cuenta (la junta le escribe ahí), aunque llegue
-- otro escrito a mano.

create trigger a00_candado before insert on public.solicitudes
  for each row execute function private.candado_por_persona('usuario_id');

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
  -- El email, el de su cuenta.
  new.email := coalesce((select u.email from auth.users u where u.id = new.usuario_id), new.email);
  return new;
end
$$;
