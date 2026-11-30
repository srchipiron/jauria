-- Logros (30/11/2026, pedido por el dueño: «más insignias, únicas, exclusivas… que aparezcan en el perfil, como los
-- logros de los videojuegos»). El catálogo y cuándo se consigue cada uno viven en lib/logros.ts; aquí, los números que
-- hacen falta además de los de `manada` y la vitrina que cada uno elige para su perfil.
--
-- Las mismas reglas que los puntos: solo salidas que cuentan (`private.salida_cuenta`), ya celebradas, una por persona y
-- día, y solo de quien fue (`fue is not false`). Los logros no dan puntos.

create or replace function public.logros_del_club(p_club uuid)
returns table (
  usuario_id uuid,
  nocturnas int,      -- salidas que empezaron a las 20:00 o más tarde
  ruta_max int,       -- la ruta oficial más larga a la que fue (km)
  estaciones int,     -- en un mismo año, en cuántas estaciones distintas ha salido (1 a 4)
  faltas int,         -- salidas a las que se apuntó y no fue (al pasar lista)
  primeros int,       -- salidas en las que fue el primero en llegar al punto de encuentro
  gran_manada int,    -- salidas con 10 o más
  vueltas int,        -- «Ya estoy en casa» en salidas a las que fue
  motos int,          -- motos en su garaje
  orden_alta int,     -- puesto en el que entró en el club (1 = el primero)
  alta_en timestamptz,
  campeon int[],      -- temporadas que ganó
  podios int[],       -- temporadas en el podio (1.º a 3.º)
  fichajes int[],     -- temporadas en las que fue el fichaje del año
  lider boolean,      -- va primero en la temporada que corre (solo, sin empate)
  rey_km boolean      -- lleva más km que nadie en la temporada que corre (solo, sin empate)
)
language sql stable security definer set search_path = '' as $$
  with celebradas as (
    select s.id, s.fecha, coalesce(s.ruta_km, 0) as km, s.oficial
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
  ),
  fueron as (
    select x.usuario_id, x.salida_id, x.fecha, x.km, x.oficial from (
      select a.usuario_id, c.id as salida_id, c.fecha, c.km, c.oficial,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id
      where a.fue is not false
    ) x where x.n = 1
  ),
  por_salida as (select f.salida_id, count(*) as van from fueron f group by f.salida_id),
  base as (
    select f.usuario_id,
           (count(*) filter (where extract(hour from f.fecha at time zone 'Europe/Madrid') >= 20))::int as nocturnas,
           coalesce(max(case when f.oficial then f.km end), 0)::int as ruta_max,
           (count(*) filter (where ps.van >= 10))::int as gran_manada
    from fueron f join por_salida ps on ps.salida_id = f.salida_id
    group by f.usuario_id
  ),
  estaciones as (
    select y.usuario_id, max(y.n)::int as n from (
      select f.usuario_id, extract(year from f.fecha at time zone 'Europe/Madrid') as anio,
             count(distinct case
               when extract(month from f.fecha at time zone 'Europe/Madrid') in (12, 1, 2) then 1
               when extract(month from f.fecha at time zone 'Europe/Madrid') in (3, 4, 5) then 2
               when extract(month from f.fecha at time zone 'Europe/Madrid') in (6, 7, 8) then 3
               else 4 end) as n
      from fueron f group by 1, 2
    ) y group by y.usuario_id
  ),
  faltas as (
    select a.usuario_id, count(*)::int as n
    from public.asistencias a join celebradas c on c.id = a.salida_id
    where a.fue is false
    group by a.usuario_id
  ),
  -- El primero en llegar a cada salida (de quienes fueron); si dos llegan en el mismo instante, ninguno.
  llegadas as (
    select l.salida_id, l.usuario_id, l.llegado_en,
           rank() over (partition by l.salida_id order by l.llegado_en) as r,
           count(*) over (partition by l.salida_id, l.llegado_en) as iguales
    from public.llegadas l
    join celebradas c on c.id = l.salida_id
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
  ),
  primeros as (
    select l.usuario_id, count(*)::int as n from llegadas l where l.r = 1 and l.iguales = 1 group by l.usuario_id
  ),
  vueltas as (
    select v.usuario_id, count(*)::int as n
    from public.vueltas v join fueron f on f.salida_id = v.salida_id and f.usuario_id = v.usuario_id
    group by v.usuario_id
  ),
  motos as (
    select mo.usuario_id, count(*)::int as n from public.motos mo
    where mo.usuario_id in (select mi.usuario_id from public.miembros mi where mi.club_id = p_club and mi.activo)
    group by mo.usuario_id
  ),
  -- En qué puesto entró cada uno (cuentan también quienes ya se fueron: el puesto es de cuando entró).
  orden as (
    select mi.usuario_id, (row_number() over (order by mi.alta_en, mi.usuario_id))::int as n
    from public.miembros mi where mi.club_id = p_club
  ),
  palmares as (
    select pa.usuario_id,
           array_agg(pa.anio order by pa.anio) filter (where pa.puesto = 1) as campeon,
           array_agg(pa.anio order by pa.anio) filter (where pa.puesto between 1 and 3) as podios,
           array_agg(pa.anio order by pa.anio) filter (where pa.puesto = 0) as fichajes
    from public.palmares pa where pa.club_id = p_club and pa.usuario_id is not null
    group by pa.usuario_id
  ),
  temporada as (select t.usuario_id, t.puntos, t.km from public.manada(p_club, extract(year from now() at time zone 'Europe/Madrid')::int) t),
  lider as (
    select t.usuario_id from temporada t
    where t.puntos > 0 and t.puntos = (select max(t2.puntos) from temporada t2)
      and (select count(*) from temporada t3 where t3.puntos = t.puntos) = 1
  ),
  rey as (
    select t.usuario_id from temporada t
    where t.km > 0 and t.km = (select max(t2.km) from temporada t2)
      and (select count(*) from temporada t3 where t3.km = t.km) = 1
  )
  select m.usuario_id,
         coalesce(b.nocturnas, 0), coalesce(b.ruta_max, 0), coalesce(e.n, 0), coalesce(fa.n, 0), coalesce(pr.n, 0),
         coalesce(b.gran_manada, 0), coalesce(v.n, 0), coalesce(mo.n, 0), o.n, m.alta_en,
         coalesce(pa.campeon, '{}'), coalesce(pa.podios, '{}'), coalesce(pa.fichajes, '{}'),
         exists (select 1 from lider l where l.usuario_id = m.usuario_id),
         exists (select 1 from rey r where r.usuario_id = m.usuario_id)
  from public.miembros m
  join orden o on o.usuario_id = m.usuario_id
  left join base b on b.usuario_id = m.usuario_id
  left join estaciones e on e.usuario_id = m.usuario_id
  left join faltas fa on fa.usuario_id = m.usuario_id
  left join primeros pr on pr.usuario_id = m.usuario_id
  left join vueltas v on v.usuario_id = m.usuario_id
  left join motos mo on mo.usuario_id = m.usuario_id
  left join palmares pa on pa.usuario_id = m.usuario_id
  where m.club_id = p_club and m.activo and m.rol <> 'simpatizante' and private.puede('privado.ver', p_club)
$$;
revoke all on function public.logros_del_club(uuid) from public, anon;
grant execute on function public.logros_del_club(uuid) to authenticated;

-- La vitrina: hasta 3 logros que cada uno elige para enseñar en su perfil de cada club. Si se elige uno que no se tiene,
-- la app no lo enseña (lo comprueba al pintarlo), así que no hace falta comprobarlo aquí.
create table public.logros_destacados (
  club_id uuid not null references public.clubes (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  claves text[] not null default '{}'
    check (cardinality(claves) <= 3 and array_to_string(claves, ',') ~ '^([a-z0-9-]{1,40}(,|$))*$'),
  cambiado_en timestamptz not null default now(),
  primary key (club_id, usuario_id)
);
comment on table public.logros_destacados is 'Los logros (hasta 3, claves de lib/logros.ts) que cada persona enseña en su perfil de un club.';
create index logros_destacados_usuario_idx on public.logros_destacados (usuario_id);
alter table public.logros_destacados enable row level security;
create policy "los ve el club" on public.logros_destacados for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "cada uno los suyos" on public.logros_destacados for insert to authenticated
  with check (usuario_id = (select auth.uid()) and club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "cada uno cambia los suyos" on public.logros_destacados for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()) and club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "cada uno quita los suyos" on public.logros_destacados for delete to authenticated
  using (usuario_id = (select auth.uid()));
grant select, insert, update, delete on public.logros_destacados to authenticated;
grant all on public.logros_destacados to service_role;
