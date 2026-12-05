-- Paradas de una salida (pedido por el dueño el 5/12/2026): dónde se desayuna, se toma café, se reposta o se come, en
-- qué km de la ruta y cuánto se tarda. Con ellas la app calcula a qué hora se pasa por cada sitio y qué tiempo hará
-- (Open-Meteo, desde el servidor). Lo pone quien puede editar la salida (la regla de siempre de `salidas`).
-- Forma: lista de como mucho 4 `{ "tipo": "desayuno|cafe|repostaje|comida", "km": 0-2000, "minutos": 5-240, "sitio": "texto o null" }`.

alter table public.salidas add column paradas jsonb not null default '[]';
comment on column public.salidas.paradas is 'Paradas en la ruta: tipo (desayuno, cafe, repostaje, comida), km desde la salida, minutos y sitio. Para la hora de paso y el tiempo de cada tramo.';

create function private.paradas_validas(p jsonb) returns boolean
language sql immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'array'
     and jsonb_array_length(p) <= 4
     and not exists (
       select 1 from jsonb_array_elements(p) e
       where jsonb_typeof(e) <> 'object'
          or not (e ? 'tipo' and e ? 'km' and e ? 'minutos')
          or (e ->> 'tipo') not in ('desayuno', 'cafe', 'repostaje', 'comida')
          or jsonb_typeof(e -> 'km') <> 'number' or jsonb_typeof(e -> 'minutos') <> 'number'
          or (e ->> 'km')::numeric not between 0 and 2000
          or (e ->> 'minutos')::numeric not between 5 and 240
          or (e ? 'sitio' and jsonb_typeof(e -> 'sitio') not in ('string', 'null'))
          or char_length(coalesce(e ->> 'sitio', '')) > 120
          or exists (select 1 from jsonb_object_keys(e) k where k not in ('tipo', 'km', 'minutos', 'sitio'))
     )
$$;

-- Con un mensaje en español en vez del de la restricción.
create function private.comprobar_paradas() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.paradas_validas(new.paradas) then
    raise exception 'Las paradas no están bien: como mucho 4, cada una con su tipo, el km (0 a 2000) y entre 5 y 240 minutos.' using hint = 'JAU116';
  end if;
  return new;
end
$$;

create trigger a1_paradas_validas before insert or update of paradas on public.salidas
  for each row execute function private.comprobar_paradas();
