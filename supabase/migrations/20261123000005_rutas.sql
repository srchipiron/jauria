-- Jauría · punto de encuentro en el mapa y ruta de la salida.
--
-- La ruta se guarda dentro de la propia salida, como lista de puntos [latitud, longitud] (lo que se saca de
-- un GPX, ya aligerado por la app). No hace falta almacén de ficheros: el GPX se vuelve a generar al descargarlo.
-- Los kilómetros los calcula la base de datos a partir de los puntos.
--
-- Error nuevo (HINT):
--   JAU024  La ruta no tiene el formato esperado.

alter table public.salidas
  add column encuentro_lat double precision check (encuentro_lat between -90 and 90),
  add column encuentro_lon double precision check (encuentro_lon between -180 and 180),
  add column ruta jsonb,
  add column ruta_km numeric(7, 1),
  add column ruta_nombre text check (length(ruta_nombre) <= 120),
  add column ruta_enlace text check (ruta_enlace ~ '^https://[^\s]+$' and length(ruta_enlace) <= 500),
  add constraint salidas_encuentro_completo check ((encuentro_lat is null) = (encuentro_lon is null)),
  add constraint salidas_ruta_forma check (ruta is null or (jsonb_typeof(ruta) = 'array' and jsonb_array_length(ruta) between 2 and 5000));

comment on column public.salidas.encuentro_lat is 'Punto de encuentro en el mapa (latitud). Va siempre junto con la longitud.';
comment on column public.salidas.ruta is 'Ruta como lista de puntos [latitud, longitud], en orden. Máximo 5000 puntos.';
comment on column public.salidas.ruta_km is 'Longitud de la ruta. La calcula la base de datos; no se escribe a mano.';
comment on column public.salidas.ruta_enlace is 'Enlace a la ruta en otra app (Calimoto, Kurviger, Google Maps, Wikiloc…).';

create function private.salidas_ruta()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.ruta is null then
    new.ruta_km := null;
    new.ruta_nombre := null;
    return new;
  end if;
  if tg_op = 'UPDATE' and new.ruta = old.ruta then
    new.ruta_km := old.ruta_km;
    return new;
  end if;

  -- Cada punto: dos números, latitud y longitud, dentro de su rango.
  if exists (
    select 1 from jsonb_array_elements(new.ruta) p
    where jsonb_typeof(p) <> 'array'
       or jsonb_array_length(p) <> 2
       or jsonb_typeof(p -> 0) <> 'number'
       or jsonb_typeof(p -> 1) <> 'number'
       or case when jsonb_typeof(p -> 0) = 'number' then (p ->> 0)::double precision not between -90 and 90 else false end
       or case when jsonb_typeof(p -> 1) = 'number' then (p ->> 1)::double precision not between -180 and 180 else false end
  ) then
    raise exception 'La ruta no tiene el formato esperado. Vuelve a importar el GPX.' using hint = 'JAU024';
  end if;

  -- Kilómetros: suma de los tramos entre puntos consecutivos (fórmula del semiverseno, radio 6371 km).
  select round(coalesce(sum(
           2 * 6371 * asin(least(1, sqrt(
             power(sin(radians(lat2 - lat1) / 2), 2)
             + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
           )))
         ), 0)::numeric, 1)
  into new.ruta_km
  from (
    select (p ->> 0)::double precision as lat1, (p ->> 1)::double precision as lon1,
           (lead(p) over (order by n) ->> 0)::double precision as lat2,
           (lead(p) over (order by n) ->> 1)::double precision as lon2
    from jsonb_array_elements(new.ruta) with ordinality as e (p, n)
  ) tramos
  where lat2 is not null;
  return new;
end
$$;
create trigger c_ruta before insert or update on public.salidas
  for each row execute function private.salidas_ruta();
