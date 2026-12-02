-- Competir en toda Jauría (3/12/2026, pedido por el dueño: «una cosa es conseguir un logro dentro del club y otra
-- dentro de Jauría entero compitiendo contra gente de otros clubs… una liga de clubes y otra de grupos»). Primera parte:
--
-- 1. La Liga se parte en dos: clubes contra clubes y grupos contra grupos. Los km se reparten entre los miembros, pero
--    al menos entre 10 en un club y entre 5 en un grupo (antes, 3), para que tres amigos no ganen a un club entero.
--    Devuelve también la provincia, para filtrar la Liga por provincias más adelante.
-- 2. La rareza de cada logro en toda Jauría: cada vez que el servidor calcula los logros de un club guarda cuántos lo
--    tienen (`logros_recuento`, solo cifras, sin personas) y `rareza_jauria()` las suma.
-- 3. La clasificación de toda Jauría (`clasificacion_jauria`): solo salidas que no se pueden falsear (oficiales, con
--    quien las organiza, que cuentan y con 4 o más «Estoy aquí»), una por día. Solo sale quien lo activa en su perfil
--    (`perfiles.en_jauria`), con su mote (o nombre e inicial) y su club, sin foto. A cada uno se le dice su puesto.

-- 1. Liga de clubes y Liga de grupos ---------------------------------------------------------------------------------
drop function if exists public.liga_clubes(text);

create or replace function public.liga_clubes(p_mes text default null, p_tipo text default null)
returns table (slug text, nombre text, color text, logo_ruta text, tipo text, miembros int, km bigint, km_por_miembro numeric, provincia text)
language sql stable security definer set search_path = '' as $$
  with mes as (
    select coalesce(nullif(p_mes, ''), to_char(now() at time zone 'Europe/Madrid', 'YYYY-MM')) as m
  ),
  -- Cada persona cuenta como mucho 300 km al día (aunque haga varias salidas ese día).
  por_dia as (
    select s.club_id, a.usuario_id, (s.fecha at time zone 'Europe/Madrid')::date as dia,
           least(300, sum(least(coalesce(s.ruta_km, 0), (select (j.puntos->>'km_tope')::int from public.ajustes_manada j where j.id = 1)))) as km
    from public.salidas s
    join public.asistencias a on a.salida_id = s.id and a.fue is not false
    join public.miembros mm on mm.club_id = s.club_id and mm.usuario_id = a.usuario_id and mm.activo and mm.rol <> 'simpatizante'
    cross join mes
    where s.estado = 'programada' and s.fecha < now() and s.oficial and s.con_organizador and private.salida_cuenta(s.id)
      and to_char(s.fecha at time zone 'Europe/Madrid', 'YYYY-MM') = mes.m
    group by s.club_id, a.usuario_id, (s.fecha at time zone 'Europe/Madrid')::date
  ),
  km as (
    select d.club_id, sum(d.km)::bigint as km from por_dia d group by d.club_id
  ),
  gente as (
    select m.club_id, count(*)::int as n
    from public.miembros m
    where m.activo and m.rol <> 'simpatizante'
    group by m.club_id
  )
  select c.slug, c.nombre, c.color, c.logo_ruta, c.tipo::text, coalesce(g.n, 0), k.km,
         round(k.km::numeric / greatest(coalesce(g.n, 0), case when c.tipo::text = 'grupo' then 5 else 10 end), 1),
         c.provincia
  from km k
  join public.clubes c on c.id = k.club_id
  left join gente g on g.club_id = c.id
  where c.activo and c.en_liga and k.km > 0
    and (p_tipo is null or c.tipo::text = p_tipo)
  order by 8 desc, c.nombre
  limit 20
$$;
revoke all on function public.liga_clubes(text, text) from public;
grant execute on function public.liga_clubes(text, text) to anon, authenticated;

-- 2. Rareza de los logros en toda Jauría ------------------------------------------------------------------------------
create table public.logros_recuento (
  club_id uuid not null references public.clubes (id) on delete cascade,
  clave text not null check (clave ~ '^[a-z0-9-]{1,40}$'),
  tienen int not null check (tienen >= 0),
  de int not null check (de >= 0 and tienen <= de),
  actualizado timestamptz not null default now(),
  primary key (club_id, clave)
);
comment on table public.logros_recuento is 'Cuántos miembros de cada club tienen cada logro (solo cifras). Lo escribe el servidor al calcular los logros de un club; nadie lo lee directamente: rareza_jauria() da la suma.';
alter table public.logros_recuento enable row level security;
revoke all on public.logros_recuento from anon, authenticated;
grant select, insert, update, delete on public.logros_recuento to service_role;

-- Suma de todos los clubes activos con cifras de los últimos 60 días. Solo para quien ha entrado.
create or replace function public.rareza_jauria()
returns table (clave text, tienen bigint, de bigint)
language sql stable security definer set search_path = '' as $$
  with vivos as (
    select r.* from public.logros_recuento r join public.clubes c on c.id = r.club_id
    where c.activo and r.actualizado > now() - interval '60 days'
  ),
  total as (
    select coalesce(sum(x.de), 0)::bigint as de from (select distinct on (v.club_id) v.club_id, v.de from vivos v order by v.club_id, v.actualizado desc) x
  )
  select v.clave, sum(v.tienen)::bigint, (select t.de from total t)
  from vivos v
  where (select auth.uid()) is not null
  group by v.clave
$$;
revoke all on function public.rareza_jauria() from public, anon;
grant execute on function public.rareza_jauria() to authenticated;

-- 3. Clasificación de toda Jauría ------------------------------------------------------------------------------------
alter table public.perfiles add column en_jauria boolean not null default false;
comment on column public.perfiles.en_jauria is 'Quiere salir en la clasificación de toda Jauría (con su mote o nombre e inicial y su club, sin foto).';

create or replace function public.clasificacion_jauria(p_anio int default null)
returns table (puesto int, nombre text, club text, club_slug text, color text, salidas int, km int, puntos int, soy_yo boolean, visible boolean)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  anio as (select coalesce(p_anio, extract(year from now() at time zone 'Europe/Madrid')::int) as a),
  tope as (select coalesce((j.puntos->>'km_tope')::int, 200) as km from public.ajustes_manada j where j.id = 1),
  -- Solo salidas que no se pueden falsear: oficiales, con quien las organiza, que cuentan y con 4 o más «Estoy aquí».
  buenas as (
    select s.id, s.club_id, s.fecha, coalesce(s.ruta_km, 0) as km
    from public.salidas s join public.clubes c on c.id = s.club_id and c.activo
    cross join anio
    where s.estado = 'programada' and s.fecha < now() and s.oficial and s.con_organizador
      and extract(year from s.fecha at time zone 'Europe/Madrid')::int = anio.a
      and (select count(*) from public.llegadas l where l.salida_id = s.id) >= 4
      and private.salida_cuenta(s.id)
  ),
  -- Una salida por persona y día (la más larga), y solo de quien sigue en ese club sin ser simpatizante.
  idas as (
    select distinct on (a.usuario_id, (b.fecha at time zone 'Europe/Madrid')::date)
           a.usuario_id, b.club_id, least(b.km, (select t.km from tope t))::int as km
    from buenas b
    join public.asistencias a on a.salida_id = b.id and a.fue is not false
    join public.miembros m on m.club_id = b.club_id and m.usuario_id = a.usuario_id and m.activo and m.rol <> 'simpatizante'
    order by a.usuario_id, (b.fecha at time zone 'Europe/Madrid')::date, b.km desc
  ),
  suma as (
    select i.usuario_id, count(*)::int as salidas, sum(i.km)::int as km, (count(*) * 100 + sum(i.km))::int as puntos,
           (array_agg(i.club_id order by i.club_id))[1] as cualquiera
    from idas i group by i.usuario_id
  ),
  -- Su club: donde más salidas ha hecho.
  su_club as (
    select distinct on (i.usuario_id) i.usuario_id, i.club_id
    from idas i group by i.usuario_id, i.club_id
    order by i.usuario_id, count(*) desc, i.club_id
  ),
  con as (
    select s.*, p.en_jauria, (s.usuario_id = (select y.id from yo y)) as es_yo,
           coalesce(nullif(btrim(p.mote), ''),
                    split_part(btrim(p.nombre), ' ', 1)
                    || case when btrim(p.nombre) like '% %'
                            then ' ' || left(regexp_replace(btrim(p.nombre), '^.* ', ''), 1) || '.' else '' end) as alias,
           sc.club_id
    from suma s join public.perfiles p on p.id = s.usuario_id join su_club sc on sc.usuario_id = s.usuario_id
    where p.en_jauria or s.usuario_id = (select y.id from yo y)
  ),
  orden as (
    select c.*, (rank() over (order by c.puntos desc))::int as r from con c
  )
  select o.r, o.alias, cl.nombre, cl.slug, cl.color, o.salidas, o.km, o.puntos, o.es_yo, o.en_jauria
  from orden o join public.clubes cl on cl.id = o.club_id
  where (select y.id from yo y) is not null
    and exists (select 1 from public.miembros mm where mm.usuario_id = (select y.id from yo y) and mm.activo)
    and (o.r <= 50 or o.es_yo)
  order by o.r, o.alias
$$;
revoke all on function public.clasificacion_jauria(int) from public, anon;
grant execute on function public.clasificacion_jauria(int) to authenticated;
