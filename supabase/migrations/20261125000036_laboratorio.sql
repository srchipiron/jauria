-- Jauría · laboratorio de pruebas (pedido por el dueño el 25/11/2026).
--
-- La administración crea usuarios de prueba («del laboratorio»), entra como ellos y les da puntos de La Manada
-- para probar rangos e insignias. Los puntos a mano solo se dan a usuarios del laboratorio: a la gente real, nunca.
-- La app solo enseña el laboratorio fuera del sitio real.

create table private.laboratorio (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  notas text check (length(notas) <= 500),
  creado_por uuid references auth.users (id) on delete set null,
  creado_en timestamptz not null default now()
);
comment on table private.laboratorio is 'Usuarios de prueba creados desde el laboratorio de la administración.';

create table public.puntos_extra (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  puntos int not null check (puntos between -100000 and 100000 and puntos <> 0),
  motivo text not null check (btrim(motivo) <> '' and length(motivo) <= 120),
  creado_en timestamptz not null default now()
);
comment on table public.puntos_extra is 'Puntos de La Manada puestos a mano por la administración (solo a usuarios del laboratorio).';
create index puntos_extra_idx on public.puntos_extra (club_id, usuario_id);
alter table public.puntos_extra enable row level security;
grant select on public.puntos_extra to authenticated;
create policy "cada uno ve los suyos" on public.puntos_extra for select to authenticated
  using (usuario_id = (select auth.uid()));

-- Marca a alguien como usuario del laboratorio (la app lo llama justo después de crear la cuenta).
create function public.admin_lab_marcar(p_usuario uuid, p_notas text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  insert into private.laboratorio (usuario_id, notas, creado_por) values (p_usuario, left(nullif(btrim(p_notas), ''), 500), v_yo)
  on conflict (usuario_id) do update set notas = excluded.notas;
  perform private.anotar(v_yo, 'Usuario de laboratorio', jsonb_build_object('usuario', p_usuario));
end
$$;

-- ¿Es del laboratorio? (para «Entrar como»: solo con usuarios de prueba).
create function public.admin_lab_es(p_usuario uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return exists (select 1 from private.laboratorio l where l.usuario_id = p_usuario);
end
$$;

-- Los usuarios del laboratorio, con sus clubes.
create function public.admin_lab_usuarios()
returns table (
  usuario_id uuid, email text, nombre text, mote text, foto_ruta text, moto_foto_ruta text, moto_tipo public.tipo_moto,
  notas text, creado_en timestamptz, clubes jsonb
)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select l.usuario_id, u.email::text, p.nombre, p.mote, p.foto_ruta, p.moto_foto_ruta, p.moto_tipo, l.notas, l.creado_en,
         coalesce((select jsonb_agg(jsonb_build_object('club_id', c.id, 'nombre', c.nombre, 'slug', c.slug, 'rol', m.rol,
                                                        'extra', (select coalesce(sum(e.puntos), 0) from public.puntos_extra e
                                                                   where e.club_id = c.id and e.usuario_id = l.usuario_id))
                                     order by c.nombre)
                   from public.miembros m join public.clubes c on c.id = m.club_id
                   where m.usuario_id = l.usuario_id and m.activo), '[]'::jsonb)
  from private.laboratorio l
  join auth.users u on u.id = l.usuario_id
  join public.perfiles p on p.id = l.usuario_id
  order by l.creado_en desc;
end
$$;

-- Dar (o quitar, con negativo) puntos de La Manada a un usuario del laboratorio en uno de sus clubes.
create function public.admin_dar_puntos(p_club uuid, p_usuario uuid, p_puntos int, p_motivo text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  if not exists (select 1 from private.laboratorio l where l.usuario_id = p_usuario) then
    raise exception 'Solo se dan puntos a mano a usuarios del laboratorio.' using hint = 'JAU095';
  end if;
  if not exists (select 1 from public.miembros m where m.usuario_id = p_usuario and m.club_id = p_club and m.activo) then
    raise exception 'Ese usuario no es de ese club.' using hint = 'JAU095';
  end if;
  insert into public.puntos_extra (club_id, usuario_id, puntos, motivo)
  values (p_club, p_usuario, p_puntos, coalesce(nullif(btrim(left(p_motivo, 120)), ''), 'Puntos del laboratorio'));
  perform private.anotar(v_yo, 'Puntos de laboratorio', jsonb_build_object('usuario', p_usuario, 'club', p_club, 'puntos', p_puntos));
end
$$;

revoke all on function public.admin_lab_marcar(uuid, text) from public, anon;
revoke all on function public.admin_lab_es(uuid) from public, anon;
revoke all on function public.admin_lab_usuarios() from public, anon;
revoke all on function public.admin_dar_puntos(uuid, uuid, int, text) from public, anon;
grant execute on function public.admin_lab_marcar(uuid, text) to authenticated;
grant execute on function public.admin_lab_es(uuid) to authenticated;
grant execute on function public.admin_lab_usuarios() to authenticated;
grant execute on function public.admin_dar_puntos(uuid, uuid, int, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- La Manada suma los puntos puestos a mano (en la temporada en que se pusieron)
-- ---------------------------------------------------------------------------------------------
create or replace function public.manada(p_club uuid, p_anio int default null)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  puntos int, rutas int, km int, organizadas int, fotos int, motos_del_dia int, madrugadas int, meses text[],
  km_puntos int, organizar_puntos int, retos int, puntuales int, traidos int
)
language sql stable security definer set search_path = '' as $$
  with aj as (
    select (p.puntos->>'salida')::int as salida, (p.puntos->>'km_tope')::int as km_tope, (p.puntos->>'organizar')::int as organizar,
           (p.puntos->>'por_asistente')::int as por_asistente, (p.puntos->>'tope_asistentes')::int as tope_asistentes,
           (p.puntos->>'foto')::int as foto, (p.puntos->>'fotos_por_salida')::int as fotos_por_salida,
           (p.puntos->>'moto_del_dia')::int as moto_del_dia, (p.puntos->>'reto')::int as reto,
           (p.puntos->>'puntual')::int as puntual, (p.puntos->>'traer')::int as traer
    from public.ajustes_manada p where p.id = 1
  ),
  celebradas as (
    select s.id, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por, s.oficial
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
      and (p_anio is null or extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio)
  ),
  -- Quien fue a cada salida. Como mucho una salida que cuenta por persona y día (la oficial, si hay varias).
  fueron as (
    select x.usuario_id, x.salida_id, x.fecha, x.km, x.oficial from (
      select a.usuario_id, c.id as salida_id, c.fecha, c.km, c.oficial,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id
      where a.fue is not false
    ) x where x.n = 1
  ),
  asistencia as (
    select f.usuario_id, count(*)::int as rutas, floor(sum(case when f.oficial then f.km else 0 end))::int as km,
           floor(sum(case when f.oficial then least(f.km, (select aj.km_tope from aj)) else 0 end))::int as km_puntos,
           (count(*) filter (where extract(hour from f.fecha at time zone 'Europe/Madrid') < 9))::int as madrugadas,
           array_agg(distinct to_char(f.fecha at time zone 'Europe/Madrid', 'YYYY-MM')) as meses
    from fueron f group by f.usuario_id
  ),
  -- Cuántos fueron a cada salida, contado una vez (antes eran dos subconsultas por salida).
  por_salida as (
    select f.salida_id, count(*) as van, bool_or(f.usuario_id = c.creado_por) as fue_quien_organiza
    from fueron f join celebradas c on c.id = f.salida_id
    group by f.salida_id
  ),
  organizo as (
    select c.creado_por as usuario_id, count(*)::int as n,
           sum((select aj.organizar from aj) + least((select aj.por_asistente from aj) * (ps.van - case when ps.fue_quien_organiza then 1 else 0 end), (select aj.tope_asistentes from aj)))::int as puntos
    from celebradas c join por_salida ps on ps.salida_id = c.id
    where c.creado_por is not null and ps.van >= 2
    group by c.creado_por
  ),
  fotos as (
    select x.autor_id as usuario_id, sum(least(x.n, (select aj.fotos_por_salida from aj)))::int as n
    from (select g.autor_id, g.salida_id, count(*) as n
          from public.salida_fotos g join celebradas c on c.id = g.salida_id
          group by g.autor_id, g.salida_id) x
    group by x.autor_id
  ),
  -- Moto del día: solo votos de quien fue a quien fue; gana con 2 votos o más y sin empate.
  recuento as (
    select v.salida_id, v.elegido_id, count(*) as n
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    where exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.votante_id and a.fue is not false)
      and exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.elegido_id and a.fue is not false)
    group by v.salida_id, v.elegido_id
  ),
  ganadoras as (
    select r.salida_id, r.elegido_id from recuento r
    where r.n >= 2
      and r.n > coalesce((select max(r2.n) from recuento r2 where r2.salida_id = r.salida_id and r2.elegido_id <> r.elegido_id), 0)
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
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
    where l.llegado_en <= c.fecha
    group by l.usuario_id
  ),
  -- Los fichajes cuentan en la clasificación de siempre; en la de una temporada, no (no tienen fecha propia).
  traidos as (
    select t.usuario_id, t.n from private.traidos(p_club) t where p_anio is null
  ),
  -- Puntos puestos a mano por la administración (solo usuarios del laboratorio).
  extra as (
    select e.usuario_id, sum(e.puntos)::int as n from public.puntos_extra e
    where e.club_id = p_club and (p_anio is null or extract(year from e.creado_en at time zone 'Europe/Madrid') = p_anio)
    group by e.usuario_id
  )
  select p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo,
         (coalesce(a.rutas, 0) * aj.salida + coalesce(a.km_puntos, 0) + coalesce(o.puntos, 0) + coalesce(f.n, 0) * aj.foto
          + coalesce(mo.n, 0) * aj.moto_del_dia + coalesce(r.n, 0) * aj.reto + coalesce(pu.n, 0) * aj.puntual + coalesce(tr.n, 0) * aj.traer + coalesce(ex.n, 0))::int,
         coalesce(a.rutas, 0), coalesce(a.km, 0), coalesce(o.n, 0), coalesce(f.n, 0), coalesce(mo.n, 0), coalesce(a.madrugadas, 0),
         coalesce(a.meses, '{}'), coalesce(a.km_puntos, 0), coalesce(o.puntos, 0), coalesce(r.n, 0), coalesce(pu.n, 0), coalesce(tr.n, 0)
  from public.miembros m
  cross join aj
  join public.perfiles p on p.id = m.usuario_id
  left join asistencia a on a.usuario_id = m.usuario_id
  left join organizo o on o.usuario_id = m.usuario_id
  left join fotos f on f.usuario_id = m.usuario_id
  left join motos mo on mo.usuario_id = m.usuario_id
  left join retos r on r.usuario_id = m.usuario_id
  left join puntuales pu on pu.usuario_id = m.usuario_id
  left join traidos tr on tr.usuario_id = m.usuario_id
  left join extra ex on ex.usuario_id = m.usuario_id
  where m.club_id = p_club and m.activo and private.puede('privado.ver', p_club)
  order by 6 desc, coalesce(p.mote, p.nombre)
$$;

create or replace function public.mis_puntos(p_club uuid, p_limite int default 10)
returns table (fecha timestamptz, concepto text, detalle text, puntos int)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  aj as (
    select (p.puntos->>'salida')::int as salida, (p.puntos->>'km_tope')::int as km_tope, (p.puntos->>'organizar')::int as organizar,
           (p.puntos->>'por_asistente')::int as por_asistente, (p.puntos->>'tope_asistentes')::int as tope_asistentes,
           (p.puntos->>'foto')::int as foto, (p.puntos->>'fotos_por_salida')::int as fotos_por_salida,
           (p.puntos->>'moto_del_dia')::int as moto_del_dia, (p.puntos->>'reto')::int as reto,
           (p.puntos->>'puntual')::int as puntual, (p.puntos->>'traer')::int as traer
    from public.ajustes_manada p where p.id = 1
  ),
  celebradas as (
    select s.id, s.titulo, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por, s.oficial
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
  ),
  fueron as (
    select x.usuario_id, x.salida_id from (
      select a.usuario_id, a.salida_id,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id where a.fue is not false
    ) x where x.n = 1
  ),
  -- Moto del día: solo votos de quien fue a quien fue; gana con 2 votos o más y sin empate.
  recuento as (
    select v.salida_id, v.elegido_id, count(*) as n
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    where exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.votante_id and a.fue is not false)
      and exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.elegido_id and a.fue is not false)
    group by v.salida_id, v.elegido_id
  ),
  ganadoras as (
    select r.salida_id, r.elegido_id from recuento r
    where r.n >= 2
      and r.n > coalesce((select max(r2.n) from recuento r2 where r2.salida_id = r.salida_id and r2.elegido_id <> r.elegido_id), 0)
  ),
  todo as (
    select c.fecha, 'salida' as concepto, c.titulo as detalle, ((select aj.salida from aj) + case when c.oficial then floor(least(c.km, (select aj.km_tope from aj))) else 0 end)::int as puntos
    from fueron f join celebradas c on c.id = f.salida_id cross join yo
    where f.usuario_id = yo.id
    union all
    select c.fecha, 'organizar', c.titulo,
           ((select aj.organizar from aj) + least((select aj.por_asistente from aj) * (select count(*) from fueron f where f.salida_id = c.id and f.usuario_id <> c.creado_por), (select aj.tope_asistentes from aj)))::int
    from celebradas c cross join yo
    where c.creado_por = yo.id and (select count(*) from fueron f where f.salida_id = c.id) >= 2
    union all
    select c.fecha, 'fotos', c.titulo, (least(count(*), (select aj.fotos_por_salida from aj)) * (select aj.foto from aj))::int
    from public.salida_fotos g join celebradas c on c.id = g.salida_id cross join yo
    where g.autor_id = yo.id
    group by c.id, c.fecha, c.titulo
    union all
    select c.fecha, 'moto', c.titulo, (select aj.moto_del_dia from aj)
    from ganadoras g join celebradas c on c.id = g.salida_id cross join yo
    where g.elegido_id = yo.id
    union all
    select least(now(), (p.mes || '-01')::date + interval '1 month' - interval '1 minute'), 'reto', p.titulo, (select aj.reto from aj)
    from private.progreso_retos(p_club, (select auth.uid())) p
    where p.n >= p.meta
    union all
    select l.llegado_en, 'puntual', c.titulo, (select aj.puntual from aj)
    from public.llegadas l join celebradas c on c.id = l.salida_id
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
    cross join yo
    where l.usuario_id = yo.id and l.llegado_en <= c.fecha
    union all
    select distinct on (i.aceptada_por) coalesce(i.aceptada_en, now()), 'traido', i.nombre, (select aj.traer from aj)
    from public.solicitudes s
    join public.invitaciones i on i.solicitud_id = s.id and i.estado = 'aceptada' and i.aceptada_por is not null
    cross join yo
    where s.club_id = p_club and s.traido_por = yo.id and i.aceptada_por <> yo.id
      and exists (select 1 from fueron f where f.usuario_id = i.aceptada_por)
    union all
    select e.creado_en, 'ajuste', e.motivo, e.puntos
    from public.puntos_extra e cross join yo
    where e.club_id = p_club and e.usuario_id = yo.id
  )
  select t.fecha, t.concepto, t.detalle, t.puntos
  from todo t
  where private.puede('privado.ver', p_club)
  order by t.fecha desc
  limit greatest(1, least(p_limite, 50))
$$;
