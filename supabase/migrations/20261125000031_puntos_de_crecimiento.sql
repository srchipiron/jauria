-- Jauría · Fases 3 y 4 de La Manada (docs/MANADA.md): llegar al punto de encuentro, traer a alguien, meta del club y
-- Liga de clubes.
--
--   · «Estoy aquí»: el día de la salida, al llegar al punto de encuentro (a menos de 300 m), quien va lo marca. Si llega
--     antes de la hora, +25 puntos de puntualidad. Los demás ven quién ha llegado.
--   · Traer a alguien: «Quiero unirme» guarda quién pasó el enlace (`traido_por`, solo si es del club). Cuando esa
--     persona entra y va a su primera salida, +200 para quien la trajo.
--   · Meta del club: «entre todos, N km este año» (`clubes.meta_km`, la pone quien administra el club).
--   · Liga de clubes: los clubes de Jauría ordenados por km por miembro en el mes. Solo el club, sin nombres de nadie,
--     y cada club puede salirse (`clubes.en_liga`).
--
-- Errores nuevos:
--   JAU082  Todavía no estás en el punto de encuentro
--   JAU083  «Estoy aquí» solo vale el día de la salida, alrededor de la hora
--   JAU084  Solo marca su llegada quien va a la salida

-- ---------------------------------------------------------------------------------------------
-- Llegadas al punto de encuentro
-- ---------------------------------------------------------------------------------------------
create table public.llegadas (
  salida_id uuid not null references public.salidas (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  llegado_en timestamptz not null default now(),
  primary key (salida_id, usuario_id)
);
comment on table public.llegadas is 'Quién marcó «Estoy aquí» en el punto de encuentro de cada salida, y cuándo. Solo la posición se comprueba; no se guarda.';
create index llegadas_club_idx on public.llegadas (club_id);
create index llegadas_usuario_idx on public.llegadas (usuario_id);
alter table public.llegadas enable row level security;
grant select on public.llegadas to authenticated;

create policy llegadas_ver on public.llegadas for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));

-- Marca la llegada. La posición se usa para comprobar la distancia y se olvida. Devuelve los metros al punto.
create function public.estoy_aqui(p_salida uuid, p_lat double precision, p_lon double precision)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_metros double precision;
begin
  select * into v_salida from public.salidas where id = p_salida;
  if v_salida.id is null or not private.puede('privado.ver', v_salida.club_id) then
    raise exception 'Esa salida no existe.' using hint = 'JAU084';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = (select auth.uid())) then
    raise exception 'Solo marca su llegada quien va a la salida: apúntate primero.' using hint = 'JAU084';
  end if;
  if v_salida.estado <> 'programada' or now() < v_salida.fecha - interval '2 hours' or now() > v_salida.fecha + interval '1 hour' then
    raise exception '«Estoy aquí» solo vale el día de la salida, desde 2 horas antes hasta 1 hora después de la hora.' using hint = 'JAU083';
  end if;
  if v_salida.encuentro_lat is null or v_salida.encuentro_lon is null then
    raise exception 'Esta salida no tiene el punto de encuentro en el mapa.' using hint = 'JAU082';
  end if;
  if p_lat is null or p_lon is null or abs(p_lat) > 90 or abs(p_lon) > 180 then
    raise exception 'No llega bien tu posición. Prueba otra vez.' using hint = 'JAU082';
  end if;
  -- Distancia sobre la Tierra (fórmula del haversine), en metros.
  v_metros := 2 * 6371000 * asin(sqrt(
    power(sin(radians(p_lat - v_salida.encuentro_lat) / 2), 2)
    + cos(radians(v_salida.encuentro_lat)) * cos(radians(p_lat)) * power(sin(radians(p_lon - v_salida.encuentro_lon) / 2), 2)
  ));
  if v_metros > 300 then
    raise exception 'Todavía no estás en el punto de encuentro: te faltan unos % m.', round(v_metros)::int using hint = 'JAU082';
  end if;
  insert into public.llegadas (salida_id, usuario_id, club_id)
  values (p_salida, (select auth.uid()), v_salida.club_id)
  on conflict (salida_id, usuario_id) do nothing;
  return round(v_metros)::int;
end
$$;
revoke all on function public.estoy_aqui(uuid, double precision, double precision) from public, anon;
grant execute on function public.estoy_aqui(uuid, double precision, double precision) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Traer a alguien
-- ---------------------------------------------------------------------------------------------
alter table public.solicitudes add column traido_por uuid references public.perfiles (id) on delete set null;
comment on column public.solicitudes.traido_por is 'Quién del club pasó el enlace de «Quiero unirme». Si no es del club, se queda vacío.';

-- Solo cuenta si quien lo trajo es del club (y no se puede falsear desde fuera: si no, se borra sin avisar).
create function private.solicitudes_traido_por()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.traido_por is not null and not exists (
    select 1 from public.miembros m where m.club_id = new.club_id and m.usuario_id = new.traido_por and m.activo
  ) then
    new.traido_por := null;
  end if;
  return new;
end
$$;
create trigger a_traido_por before insert on public.solicitudes
  for each row execute function private.solicitudes_traido_por();

-- A quién ha traído cada uno: personas que entraron por su enlace y ya han ido a una salida celebrada del club.
create function private.traidos(p_club uuid)
returns table (usuario_id uuid, n int)
language sql stable security definer set search_path = '' as $$
  select s.traido_por, count(distinct i.aceptada_por)::int
  from public.solicitudes s
  join public.invitaciones i on i.solicitud_id = s.id and i.estado = 'aceptada' and i.aceptada_por is not null
  where s.club_id = p_club and s.traido_por is not null and s.traido_por <> i.aceptada_por
    and exists (
      select 1 from public.asistencias a join public.salidas x on x.id = a.salida_id
      where a.usuario_id = i.aceptada_por and x.club_id = p_club and x.estado = 'programada' and x.fecha < now() and a.fue is not false
    )
  group by s.traido_por
$$;
revoke all on function private.traidos(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- La manada con puntualidad y fichajes
-- ---------------------------------------------------------------------------------------------
drop function public.manada(uuid, int);

create function public.manada(p_club uuid, p_anio int default null)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  puntos int, rutas int, km int, organizadas int, fotos int, motos_del_dia int, madrugadas int, meses text[],
  km_puntos int, organizar_puntos int, retos int, puntuales int, traidos int
)
language sql stable security definer set search_path = '' as $$
  with celebradas as (
    select s.id, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now()
      and (p_anio is null or extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio)
  ),
  fueron as (
    select a.usuario_id, c.id as salida_id, c.fecha, c.km
    from public.asistencias a join celebradas c on c.id = a.salida_id
    where a.fue is not false
  ),
  asistencia as (
    select f.usuario_id, count(*)::int as rutas, floor(sum(f.km))::int as km, floor(sum(least(f.km, 200)))::int as km_puntos,
           (count(*) filter (where extract(hour from f.fecha at time zone 'Europe/Madrid') < 9))::int as madrugadas,
           array_agg(distinct to_char(f.fecha at time zone 'Europe/Madrid', 'YYYY-MM')) as meses
    from fueron f group by f.usuario_id
  ),
  organizo as (
    select x.creado_por as usuario_id, count(*)::int as n, sum(150 + least(10 * x.otros, 100))::int as puntos
    from (
      select c.creado_por,
             (select count(*) from fueron f where f.salida_id = c.id) as van,
             (select count(*) from fueron f where f.salida_id = c.id and f.usuario_id <> c.creado_por) as otros
      from celebradas c where c.creado_por is not null
    ) x
    where x.van >= 2
    group by x.creado_por
  ),
  fotos as (
    select x.autor_id as usuario_id, sum(least(x.n, 5))::int as n
    from (select g.autor_id, g.salida_id, count(*) as n
          from public.salida_fotos g join celebradas c on c.id = g.salida_id
          group by g.autor_id, g.salida_id) x
    group by x.autor_id
  ),
  ganadoras as (
    select distinct on (v.salida_id) v.salida_id, v.elegido_id
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    group by v.salida_id, v.elegido_id
    order by v.salida_id, count(*) desc, min(v.votado_en)
  ),
  motos as (
    select g.elegido_id as usuario_id, count(*)::int as n from ganadoras g group by g.elegido_id
  ),
  retos as (
    select p.usuario_id, (count(*) filter (where p.n >= p.meta))::int as n
    from private.progreso_retos(p_club) p
    where p_anio is null or split_part(p.mes, '-', 1)::int = p_anio
    group by p.usuario_id
  ),
  puntuales as (
    select l.usuario_id, count(*)::int as n
    from public.llegadas l join celebradas c on c.id = l.salida_id
    where l.llegado_en <= c.fecha
    group by l.usuario_id
  ),
  -- Los fichajes cuentan en la clasificación de siempre; en la de una temporada, no (no tienen fecha propia).
  traidos as (
    select t.usuario_id, t.n from private.traidos(p_club) t where p_anio is null
  )
  select p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo,
         (coalesce(a.rutas, 0) * 100 + coalesce(a.km_puntos, 0) + coalesce(o.puntos, 0) + coalesce(f.n, 0) * 10
          + coalesce(mo.n, 0) * 50 + coalesce(r.n, 0) * 75 + coalesce(pu.n, 0) * 25 + coalesce(tr.n, 0) * 200)::int,
         coalesce(a.rutas, 0), coalesce(a.km, 0), coalesce(o.n, 0), coalesce(f.n, 0), coalesce(mo.n, 0), coalesce(a.madrugadas, 0),
         coalesce(a.meses, '{}'), coalesce(a.km_puntos, 0), coalesce(o.puntos, 0), coalesce(r.n, 0), coalesce(pu.n, 0), coalesce(tr.n, 0)
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  left join asistencia a on a.usuario_id = m.usuario_id
  left join organizo o on o.usuario_id = m.usuario_id
  left join fotos f on f.usuario_id = m.usuario_id
  left join motos mo on mo.usuario_id = m.usuario_id
  left join retos r on r.usuario_id = m.usuario_id
  left join puntuales pu on pu.usuario_id = m.usuario_id
  left join traidos tr on tr.usuario_id = m.usuario_id
  where m.club_id = p_club and m.activo and private.puede('privado.ver', p_club)
  order by 6 desc, coalesce(p.mote, p.nombre)
$$;
revoke all on function public.manada(uuid, int) from public, anon;
grant execute on function public.manada(uuid, int) to authenticated;

-- Historial de puntos, con las llegadas puntuales y los fichajes.
create or replace function public.mis_puntos(p_club uuid, p_limite int default 10)
returns table (fecha timestamptz, concepto text, detalle text, puntos int)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  celebradas as (
    select s.id, s.titulo, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now()
  ),
  fueron as (
    select a.usuario_id, a.salida_id from public.asistencias a join celebradas c on c.id = a.salida_id where a.fue is not false
  ),
  ganadoras as (
    select distinct on (v.salida_id) v.salida_id, v.elegido_id
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    group by v.salida_id, v.elegido_id
    order by v.salida_id, count(*) desc, min(v.votado_en)
  ),
  todo as (
    select c.fecha, 'salida' as concepto, c.titulo as detalle, (100 + floor(least(c.km, 200)))::int as puntos
    from fueron f join celebradas c on c.id = f.salida_id cross join yo
    where f.usuario_id = yo.id
    union all
    select c.fecha, 'organizar', c.titulo,
           (150 + least(10 * (select count(*) from fueron f where f.salida_id = c.id and f.usuario_id <> c.creado_por), 100))::int
    from celebradas c cross join yo
    where c.creado_por = yo.id and (select count(*) from fueron f where f.salida_id = c.id) >= 2
    union all
    select c.fecha, 'fotos', c.titulo, (least(count(*), 5) * 10)::int
    from public.salida_fotos g join celebradas c on c.id = g.salida_id cross join yo
    where g.autor_id = yo.id
    group by c.id, c.fecha, c.titulo
    union all
    select c.fecha, 'moto', c.titulo, 50
    from ganadoras g join celebradas c on c.id = g.salida_id cross join yo
    where g.elegido_id = yo.id
    union all
    select least(now(), (p.mes || '-01')::date + interval '1 month' - interval '1 minute'), 'reto', p.titulo, 75
    from private.progreso_retos(p_club, (select auth.uid())) p
    where p.n >= p.meta
    union all
    select l.llegado_en, 'puntual', c.titulo, 25
    from public.llegadas l join celebradas c on c.id = l.salida_id cross join yo
    where l.usuario_id = yo.id and l.llegado_en <= c.fecha
    union all
    select coalesce(i.aceptada_en, now()), 'traido', i.nombre, 200
    from public.solicitudes s
    join public.invitaciones i on i.solicitud_id = s.id and i.estado = 'aceptada' and i.aceptada_por is not null
    cross join yo
    where s.club_id = p_club and s.traido_por = yo.id and i.aceptada_por <> yo.id
      and exists (select 1 from fueron f where f.usuario_id = i.aceptada_por)
  )
  select t.fecha, t.concepto, t.detalle, t.puntos
  from todo t
  where private.puede('privado.ver', p_club)
  order by t.fecha desc
  limit greatest(1, least(p_limite, 50))
$$;

-- ---------------------------------------------------------------------------------------------
-- Meta del club y Liga de clubes
-- ---------------------------------------------------------------------------------------------
alter table public.clubes
  add column meta_km int check (meta_km is null or meta_km between 100 and 10000000),
  add column en_liga boolean not null default true;
comment on column public.clubes.meta_km is 'Meta del club para la temporada: km entre todos. La pone quien administra el club.';
comment on column public.clubes.en_liga is 'Si el club sale en la Liga de clubes de Jauría (solo el club y sus km por miembro).';

-- Km que ha hecho el club entre todos en un año (cada salida celebrada × los que fueron).
create function public.km_del_club(p_club uuid, p_anio int)
returns table (km bigint, salidas int, rodadores int)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(coalesce(s.ruta_km, 0)), 0)::bigint, count(distinct s.id)::int, count(distinct a.usuario_id)::int
  from public.salidas s
  join public.asistencias a on a.salida_id = s.id and a.fue is not false
  where s.club_id = p_club and s.estado = 'programada' and s.fecha < now()
    and extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio
    and private.puede('privado.ver', p_club)
$$;
revoke all on function public.km_del_club(uuid, int) from public, anon;
grant execute on function public.km_del_club(uuid, int) to authenticated;

-- La Liga de clubes de un mes («AAAA-MM»): km por miembro. Pública: solo datos del club, nunca de personas. Se cuentan
-- miembros que ven lo privado (no simpatizantes), y como mínimo 3, para que un club de dos no gane por ser pequeño.
create function public.liga_clubes(p_mes text default null)
returns table (slug text, nombre text, color text, logo_ruta text, tipo text, miembros int, km bigint, km_por_miembro numeric)
language sql stable security definer set search_path = '' as $$
  with mes as (
    select coalesce(nullif(p_mes, ''), to_char(now() at time zone 'Europe/Madrid', 'YYYY-MM')) as m
  ),
  km as (
    select s.club_id, sum(coalesce(s.ruta_km, 0))::bigint as km
    from public.salidas s
    join public.asistencias a on a.salida_id = s.id and a.fue is not false
    cross join mes
    where s.estado = 'programada' and s.fecha < now()
      and to_char(s.fecha at time zone 'Europe/Madrid', 'YYYY-MM') = mes.m
    group by s.club_id
  ),
  gente as (
    select m.club_id, count(*)::int as n
    from public.miembros m
    where m.activo and m.rol <> 'simpatizante'
    group by m.club_id
  )
  select c.slug, c.nombre, c.color, c.logo_ruta, c.tipo::text, coalesce(g.n, 0), k.km,
         round(k.km::numeric / greatest(coalesce(g.n, 0), 3), 1)
  from km k
  join public.clubes c on c.id = k.club_id
  left join gente g on g.club_id = c.id
  where c.activo and c.en_liga and k.km > 0
  order by 8 desc, c.nombre
  limit 20
$$;
revoke all on function public.liga_clubes(text) from public;
grant execute on function public.liga_clubes(text) to anon, authenticated;
