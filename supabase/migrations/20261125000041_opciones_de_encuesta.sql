-- Migración 41: más opciones en las encuestas (pedido por el dueño el 25/11/2026).
--
-- · Hasta 12 opciones (antes 8).
-- · Una encuesta abierta admite opciones nuevas, siempre al final: se vota por la posición (1, 2…), así que los votos
--   que ya hay no se mueven. Las añade quien puede cerrarla o borrarla (quien la creó o la junta: la regla de
--   actualizar que ya tenía). Las de antes no se cambian ni se quitan, y no se repiten.
-- · `public.anadir_opcion_encuesta(encuesta, texto)`: la forma de añadirla (con las reglas de quien llama).

alter table public.encuestas drop constraint encuestas_opciones_check;
alter table public.encuestas add constraint encuestas_opciones_check check (cardinality(opciones) between 2 and 12);

create or replace function private.encuestas_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.club_id <> old.club_id then
    raise exception 'Una encuesta no cambia de club.' using hint = 'JAU010';
  end if;
  if tg_op = 'UPDATE' and new.opciones <> old.opciones then
    -- Solo se añaden al final: las que había siguen igual y en su sitio (los votos van por la posición).
    if cardinality(new.opciones) <= cardinality(old.opciones)
       or new.opciones[1:cardinality(old.opciones)] <> old.opciones then
      raise exception 'Las opciones de una encuesta no se cambian ni se quitan: solo se añaden al final.' using hint = 'JAU105';
    end if;
    if old.cierra_en is not null and old.cierra_en <= now() then
      raise exception 'La encuesta está cerrada.' using hint = 'JAU100';
    end if;
  end if;
  if exists (select 1 from unnest(new.opciones) o where btrim(o) = '' or length(o) > 80) then
    raise exception 'Cada opción tiene que tener texto (80 letras como mucho).' using hint = 'JAU101';
  end if;
  if cardinality(new.opciones) > 12 then
    raise exception 'Como mucho, 12 opciones.' using hint = 'JAU106';
  end if;
  if (select count(distinct lower(btrim(o))) from unnest(new.opciones) o) <> cardinality(new.opciones) then
    raise exception 'Esa opción ya está en la encuesta.' using hint = 'JAU106';
  end if;
  if tg_op = 'INSERT' then
    new.creada_en := now();
  end if;
  return new;
end
$$;

-- Con los permisos de quien llama (la regla «la cierra quien la creó o la junta» decide si puede).
create function public.anadir_opcion_encuesta(p_encuesta uuid, p_texto text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  update public.encuestas set opciones = opciones || btrim(coalesce(p_texto, '')) where id = p_encuesta;
  if not found then
    raise exception 'Solo quien creó la encuesta o la junta añaden opciones.' using hint = 'JAU107';
  end if;
end
$$;
revoke all on function public.anadir_opcion_encuesta(uuid, text) from public, anon;
grant execute on function public.anadir_opcion_encuesta(uuid, text) to authenticated;
