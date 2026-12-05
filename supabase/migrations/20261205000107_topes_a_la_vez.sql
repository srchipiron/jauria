-- Topes que aguantan peticiones a la vez (5/12/2026, lo encontró Toni).
--
-- Los topes de motos (6 por persona, JAU037), avisos abiertos a la administración (10, JAU092) y denuncias abiertas
-- (20, JAU047) se contaban en el disparador `a_reglas` antes de insertar, sin candado: con muchas peticiones a la vez,
-- todas contaban lo mismo y entraban de más (11 motos, 11 avisos, 22 denuncias).
--
-- Arreglo: un disparador anterior (`a0_candado`, va antes que `a_reglas` por orden alfabético) coge un candado de la
-- transacción por persona y tabla. La segunda petición espera a que la primera termine; como cada consulta de una
-- función coge una foto nueva de la base, el recuento de `a_reglas` ya ve lo que la primera dejó guardado.
-- No cambia ningún tope ni ningún mensaje.

-- El argumento del disparador dice qué columna es la persona (`usuario_id` o `denunciante`).
create function private.candado_por_persona()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_quien text := to_jsonb(new) ->> tg_argv[0];
begin
  if v_quien is not null then
    perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || v_quien, 0));
  end if;
  return new;
end
$$;
revoke all on function private.candado_por_persona() from public;

create trigger a0_candado before insert on public.motos
  for each row execute function private.candado_por_persona('usuario_id');
create trigger a0_candado before insert on public.incidencias
  for each row execute function private.candado_por_persona('usuario_id');
create trigger a0_candado before insert on public.denuncias
  for each row execute function private.candado_por_persona('denunciante');
