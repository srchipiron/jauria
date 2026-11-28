-- Jauría · una persona de fuera no se inscribe dos veces con el mismo teléfono (auditoría por roles del 28/11/2026).
-- `inscribirse` ya frenaba el mismo email; con el mismo teléfono (escrito con o sin espacios, con +34 o 0034) se
-- colaban dos inscripciones de la misma persona y ocupaban dos plazas. Sin errores nuevos: JAU112.

create function private.telefono_limpio(p_telefono text)
returns text language sql immutable set search_path = '' as $$
  select nullif(regexp_replace(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), '^(0034|34)(?=\d{9}$)', ''), '')
$$;

create function private.inscripciones_telefono()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.usuario_id is null and private.telefono_limpio(new.telefono) is not null
     and exists (select 1 from public.inscripciones i
                 where i.salida_id = new.salida_id and i.id is distinct from new.id
                   and private.telefono_limpio(i.telefono) = private.telefono_limpio(new.telefono)) then
    raise exception 'Ya hay una inscripción con ese teléfono en esta salida.' using hint = 'JAU112';
  end if;
  return new;
end
$$;
create trigger a_telefono before insert on public.inscripciones
  for each row execute function private.inscripciones_telefono();
