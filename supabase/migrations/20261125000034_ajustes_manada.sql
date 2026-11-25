-- Jauría · Rangos y puntos de La Manada, ajustables desde la administración (pedido por el dueño el 25/11/2026).
--
-- `ajustes_manada`: una sola fila con los 7 rangos (nombre, desde cuántos puntos, lema y color) y lo que vale cada
-- cosa. La leen todos (la página pública de un rango enseña los rangos) y solo la cambia la administración de Jauría
-- con `admin_guardar_ajustes_manada`, que lo deja anotado en el registro. La manada y el historial de puntos leen de
-- aquí en vez de llevar los números escritos.
--
-- Error nuevo: JAU094  Los ajustes de La Manada no son válidos.

create table public.ajustes_manada (
  id int primary key default 1 check (id = 1),
  rangos jsonb not null,
  puntos jsonb not null,
  cambiado_en timestamptz not null default now(),
  cambiado_por uuid references public.perfiles (id) on delete set null
);
comment on table public.ajustes_manada is 'Rangos y puntos de La Manada (una sola fila). Solo la cambia la administración de Jauría.';
alter table public.ajustes_manada enable row level security;
grant select on public.ajustes_manada to anon, authenticated;
create policy "los ve cualquiera" on public.ajustes_manada for select to anon, authenticated using (true);

insert into public.ajustes_manada (id, rangos, puntos) values (1,
  '[
    {"nivel": 1, "nombre": "Cachorro", "desde": 0, "lema": "Acabas de llegar a la manada", "color": "#a8a29e"},
    {"nivel": 2, "nombre": "Rodador", "desde": 300, "lema": "Ya se te ve en las salidas", "color": "#cd7f32"},
    {"nivel": 3, "nombre": "Lobo", "desde": 800, "lema": "Uno más de la manada", "color": "#c0c0c0"},
    {"nivel": 4, "nombre": "Lobo de ruta", "desde": 1600, "lema": "Las curvas te conocen", "color": "#e8b923"},
    {"nivel": 5, "nombre": "Lobo veterano", "desde": 3000, "lema": "Tienes más kilómetros que el asfalto", "color": "#38bdf8"},
    {"nivel": 6, "nombre": "Alfa", "desde": 5000, "lema": "La manada te sigue", "color": "#a78bfa"},
    {"nivel": 7, "nombre": "Leyenda", "desde": 8000, "lema": "Se habla de ti en las concentraciones", "color": "#f43f5e"}
  ]',
  '{"salida": 100, "km_tope": 200, "organizar": 150, "por_asistente": 10, "tope_asistentes": 100, "foto": 10,
    "fotos_por_salida": 5, "moto_del_dia": 50, "reto": 75, "puntual": 25, "traer": 200, "estrella": 4000}');

-- Guardar los ajustes: 7 rangos con «desde» creciente y empezando en 0, colores #rrggbb y números razonables.
create function public.admin_guardar_ajustes_manada(p_rangos jsonb, p_puntos jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_anterior int := -1;
  v_rango jsonb;
  v_i int := 0;
  v_clave text;
  v_limites constant jsonb := '{"salida": [0, 10000], "km_tope": [0, 2000], "organizar": [0, 10000], "por_asistente": [0, 1000],
    "tope_asistentes": [0, 10000], "foto": [0, 1000], "fotos_por_salida": [0, 50], "moto_del_dia": [0, 10000], "reto": [0, 10000],
    "puntual": [0, 1000], "traer": [0, 10000], "estrella": [100, 1000000]}';
begin
  if jsonb_typeof(p_rangos) <> 'array' or jsonb_array_length(p_rangos) <> 7 then
    raise exception 'Tiene que haber 7 rangos.' using hint = 'JAU094';
  end if;
  for v_rango in select * from jsonb_array_elements(p_rangos) loop
    v_i := v_i + 1;
    if coalesce(btrim(v_rango->>'nombre'), '') = '' or length(v_rango->>'nombre') > 30
       or length(coalesce(v_rango->>'lema', '')) > 80
       or coalesce(v_rango->>'color', '') !~ '^#[0-9a-fA-F]{6}$'
       or coalesce(v_rango->>'desde', '') !~ '^\d+$' or (v_rango->>'desde')::int <= v_anterior
       or (v_i = 1 and (v_rango->>'desde')::int <> 0) then
      raise exception 'Revisa el rango %: nombre (30 letras como mucho), color, y puntos de menos a más empezando en 0.', v_i using hint = 'JAU094';
    end if;
    v_anterior := (v_rango->>'desde')::int;
  end loop;
  for v_clave in select * from jsonb_object_keys(v_limites) loop
    if coalesce(p_puntos->>v_clave, '') !~ '^\d+$'
       or (p_puntos->>v_clave)::int < (v_limites->v_clave->>0)::int or (p_puntos->>v_clave)::int > (v_limites->v_clave->>1)::int then
      raise exception 'El valor de «%» no es válido.', v_clave using hint = 'JAU094';
    end if;
  end loop;
  update public.ajustes_manada
  set rangos = (select jsonb_agg(jsonb_build_object('nivel', e.n, 'nombre', btrim(e.r->>'nombre'), 'desde', (e.r->>'desde')::int,
                                                    'lema', btrim(coalesce(e.r->>'lema', '')), 'color', lower(e.r->>'color')) order by e.n)
                from jsonb_array_elements(p_rangos) with ordinality as e(r, n)),
      puntos = (select jsonb_object_agg(k, (p_puntos->>k)::int) from jsonb_object_keys(v_limites) k),
      cambiado_en = now(), cambiado_por = v_yo
  where id = 1;
  perform private.anotar(v_yo, 'Cambiar rangos y puntos de La Manada', jsonb_build_object('rangos', p_rangos, 'puntos', p_puntos));
end
$$;
revoke all on function public.admin_guardar_ajustes_manada(jsonb, jsonb) from public, anon;
grant execute on function public.admin_guardar_ajustes_manada(jsonb, jsonb) to authenticated;

-- La manada y el historial de puntos, leyendo los ajustes.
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
    select f.usuario_id, count(*)::int as rutas, floor(sum(f.km))::int as km, floor(sum(least(f.km, (select aj.km_tope from aj))))::int as km_puntos,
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
         (coalesce(a.rutas, 0) * aj.salida + coalesce(a.km_puntos, 0) + coalesce(o.puntos, 0) + coalesce(f.n, 0) * aj.foto
          + coalesce(mo.n, 0) * aj.moto_del_dia + coalesce(r.n, 0) * aj.reto + coalesce(pu.n, 0) * aj.puntual + coalesce(tr.n, 0) * aj.traer)::int,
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
    select c.fecha, 'salida' as concepto, c.titulo as detalle, ((select aj.salida from aj) + floor(least(c.km, (select aj.km_tope from aj))))::int as puntos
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
    from public.llegadas l join celebradas c on c.id = l.salida_id cross join yo
    where l.usuario_id = yo.id and l.llegado_en <= c.fecha
    union all
    select coalesce(i.aceptada_en, now()), 'traido', i.nombre, (select aj.traer from aj)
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
