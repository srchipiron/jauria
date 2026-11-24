-- Jauría · Salidas oficiales y salidas libres (pedido por el dueño el 25/11/2026).
--
--   · Las salidas que crea quien organiza salidas (jefes de ruta y junta; en un grupo, quien organiza) son OFICIALES.
--   · Cualquier socio puede proponer una salida LIBRE: sale marcada como «no oficial, el club no se hace responsable»,
--     la pueden editar o cancelar quienes organizan salidas (moderación) y NO DA PUNTOS.
--   · Una salida libre pasa a contar si:
--       - un jefe de ruta que fue, una vez pasada la lista, pulsa «Hacer oficial» (`oficializar_salida`), o
--       - al menos 3 personas marcan «Estoy aquí» en el punto de encuentro (la prueba es el GPS de sus móviles).
--     Así no se pueden inventar salidas para sumar puntos.
--
-- Errores nuevos:
--   JAU028  Una salida se hace oficial con «Hacer oficial», no a mano
--   JAU076  Solo un jefe de ruta que fue a la salida la hace oficial
--   JAU077  Para hacerla oficial, primero hay que pasar lista (y la salida tiene que haberse celebrado)

alter table public.salidas add column oficial boolean not null default true;
comment on column public.salidas.oficial is 'Oficial: la organiza el club. Libre (false): la propone un socio, el club no se hace responsable y no da puntos salvo que se haga oficial o 3 marquen «Estoy aquí».';
grant select (oficial) on public.salidas to anon;

-- Quien no organiza salidas solo crea salidas libres; nadie cambia «oficial» a mano.
create function private.salidas_oficial()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or private.es_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if not private.puede('salidas.organizar', new.club_id) then
      new.oficial := false;
    end if;
    return new;
  end if;
  if new.oficial is distinct from old.oficial and coalesce(current_setting('jauria.oficializar', true), '') <> 'si' then
    raise exception 'Una salida libre se hace oficial con «Hacer oficial», cuando ya se ha celebrado.' using hint = 'JAU028';
  end if;
  return new;
end
$$;
create trigger a3_oficial before insert or update on public.salidas
  for each row execute function private.salidas_oficial();

-- Cualquier socio puede proponer salidas libres (en los grupos ya podía). Lo de proponer da crear y llevar las suyas.
insert into public.permisos_rol (club_id, rol, permiso)
select c.id, 'socio', 'salidas.proponer' from public.clubes c
on conflict do nothing;

create or replace function private.club_reparto_por_tipo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Desde la v0.21 el socio propone salidas (libres) en clubes y en grupos.
  insert into public.permisos_rol (club_id, rol, permiso) values (new.id, 'socio', 'salidas.proponer')
  on conflict do nothing;
  return new;
end
$$;

-- Las encuestas no cambian: en un club las crean quienes publican u organizan; en un grupo, cualquiera que proponga.
drop policy "la crea quien publica u organiza" on public.encuestas;
create policy "la crea quien publica u organiza" on public.encuestas for insert to authenticated
  with check (creada_por = (select auth.uid())
              and (private.puede('noticias.publicar', club_id) or private.puede('salidas.organizar', club_id)
                   or (private.puede('salidas.proponer', club_id)
                       and exists (select 1 from public.clubes c where c.id = club_id and c.tipo = 'grupo'))));

-- «Hacer oficial»: un jefe de ruta (quien organiza salidas) que fue a la salida, con la lista ya pasada.
create function public.oficializar_salida(p_salida uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas where id = p_salida;
  if v_salida.id is null or not private.puede('salidas.organizar', v_salida.club_id) then
    raise exception 'Solo un jefe de ruta que fue a la salida la hace oficial.' using hint = 'JAU076';
  end if;
  if v_salida.estado <> 'programada' or v_salida.fecha > now() then
    raise exception 'Una salida se hace oficial cuando ya se ha celebrado.' using hint = 'JAU077';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = (select auth.uid()) and a.fue is not false) then
    raise exception 'Solo un jefe de ruta que fue a la salida la hace oficial.' using hint = 'JAU076';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.fue is not null) then
    raise exception 'Primero pasa lista: así cuentan solo los que fueron.' using hint = 'JAU077';
  end if;
  perform set_config('jauria.oficializar', 'si', true);
  update public.salidas set oficial = true where id = p_salida;
  perform set_config('jauria.oficializar', '', true);
end
$$;
revoke all on function public.oficializar_salida(uuid) from public, anon;
grant execute on function public.oficializar_salida(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Solo dan puntos (y km de club y de liga) las salidas que cuentan: oficiales, o libres con 3 «Estoy aquí».
-- ---------------------------------------------------------------------------------------------
create or replace function private.progreso_retos(p_club uuid, p_usuario uuid default null)
returns table (usuario_id uuid, mes text, orden int, codigo text, titulo text, meta int, n int)
language sql stable security definer set search_path = '' as $$
  with celebradas as (
    select s.id, to_char(s.fecha at time zone 'Europe/Madrid', 'YYYY-MM') as mes,
           extract(hour from s.fecha at time zone 'Europe/Madrid') as hora, coalesce(s.ruta_km, 0) as km
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and (s.oficial or (select count(*) from public.llegadas l where l.salida_id = s.id) >= 3)
  ),
  fueron as (
    select a.usuario_id, c.mes, c.hora, c.km
    from public.asistencias a join celebradas c on c.id = a.salida_id
    where a.fue is not false and (p_usuario is null or a.usuario_id = p_usuario)
  ),
  actividad as (
    select f.usuario_id, f.mes, 'dos_salidas' as codigo, count(*)::int as n from fueron f group by 1, 2
    union all
    select f.usuario_id, f.mes, 'madrugar', (count(*) filter (where f.hora < 9))::int from fueron f group by 1, 2
    union all
    select f.usuario_id, f.mes, 'larga', (count(*) filter (where f.km >= 150))::int from fueron f group by 1, 2
    union all
    select g.autor_id, c.mes, 'fotos', count(*)::int
    from public.salida_fotos g join celebradas c on c.id = g.salida_id
    where p_usuario is null or g.autor_id = p_usuario
    group by 1, 2
    union all
    select v.votante_id, c.mes, 'votar', count(*)::int
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    where p_usuario is null or v.votante_id = p_usuario
    group by 1, 2
  ),
  meses as (select distinct a.usuario_id, a.mes from actividad a)
  select m.usuario_id, m.mes, r.orden, r.codigo, r.titulo, r.meta, coalesce(sum(a.n), 0)::int
  from meses m
  cross join lateral private.retos_del_mes(m.mes) r
  left join actividad a on a.usuario_id = m.usuario_id and a.mes = m.mes and a.codigo = r.codigo
  group by m.usuario_id, m.mes, r.orden, r.codigo, r.titulo, r.meta
$$;

create or replace function public.manada(p_club uuid, p_anio int default null)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  puntos int, rutas int, km int, organizadas int, fotos int, motos_del_dia int, madrugadas int, meses text[],
  km_puntos int, organizar_puntos int, retos int, puntuales int, traidos int
)
language sql stable security definer set search_path = '' as $$
  with celebradas as (
    select s.id, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and (s.oficial or (select count(*) from public.llegadas l where l.salida_id = s.id) >= 3)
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
  -- Cuántos fueron a cada salida, contado una vez (antes eran dos subconsultas por salida).
  por_salida as (
    select f.salida_id, count(*) as van, bool_or(f.usuario_id = c.creado_por) as fue_quien_organiza
    from fueron f join celebradas c on c.id = f.salida_id
    group by f.salida_id
  ),
  organizo as (
    select c.creado_por as usuario_id, count(*)::int as n,
           sum(150 + least(10 * (ps.van - case when ps.fue_quien_organiza then 1 else 0 end), 100))::int as puntos
    from celebradas c join por_salida ps on ps.salida_id = c.id
    where c.creado_por is not null and ps.van >= 2
    group by c.creado_por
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

create or replace function public.mis_puntos(p_club uuid, p_limite int default 10)
returns table (fecha timestamptz, concepto text, detalle text, puntos int)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  celebradas as (
    select s.id, s.titulo, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and (s.oficial or (select count(*) from public.llegadas l where l.salida_id = s.id) >= 3)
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

create or replace function private.traidos(p_club uuid)
returns table (usuario_id uuid, n int)
language sql stable security definer set search_path = '' as $$
  select s.traido_por, count(distinct i.aceptada_por)::int
  from public.solicitudes s
  join public.invitaciones i on i.solicitud_id = s.id and i.estado = 'aceptada' and i.aceptada_por is not null
  where s.club_id = p_club and s.traido_por is not null and s.traido_por <> i.aceptada_por
    and exists (
      select 1 from public.asistencias a join public.salidas x on x.id = a.salida_id
      where a.usuario_id = i.aceptada_por and x.club_id = p_club and x.estado = 'programada' and x.fecha < now() and (x.oficial or (select count(*) from public.llegadas l where l.salida_id = x.id) >= 3) and a.fue is not false
    )
  group by s.traido_por
$$;

create or replace function public.km_del_club(p_club uuid, p_anio int)
returns table (km bigint, salidas int, rodadores int)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(coalesce(s.ruta_km, 0)), 0)::bigint, count(distinct s.id)::int, count(distinct a.usuario_id)::int
  from public.salidas s
  join public.asistencias a on a.salida_id = s.id and a.fue is not false
  where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and (s.oficial or (select count(*) from public.llegadas l where l.salida_id = s.id) >= 3)
    and extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio
    and private.puede('privado.ver', p_club)
$$;

create or replace function public.liga_clubes(p_mes text default null)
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
    where s.estado = 'programada' and s.fecha < now() and (s.oficial or (select count(*) from public.llegadas l where l.salida_id = s.id) >= 3)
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
