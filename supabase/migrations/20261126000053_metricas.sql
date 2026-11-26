-- Jauría · métricas de uso propias (sin servicios de fuera).
--
-- Para saber cómo se usa la app y mejorarla: qué pantallas se abren y cuánto tardan, qué errores salen y cuánto se
-- usan la radio y la ubicación. Nunca mensajes, fotos ni posiciones. Se guardan 90 días.
--
--   · `metricas`: nadie la lee ni la escribe directamente (ni con sesión ni sin ella).
--   · `public.registrar_metricas(p_eventos jsonb)`: la única puerta para escribir. Hasta 20 eventos por llamada,
--     cada campo validado y recortado; con freno (300 por persona cada 10 min, 600 entre todos los que no han
--     entrado). Lo que sobra o no vale se descarta sin error: las métricas nunca rompen la app.
--   · `public.admin_metricas(p_dias)`: el resumen para la administración (y para la tarea diaria que lo lee).
--   · Tarea `jauria-borrar-metricas` (pg_cron): borra lo de más de 90 días.

create table public.metricas (
  id bigint generated always as identity primary key,
  creado_en timestamptz not null default now(),
  usuario_id uuid references public.perfiles (id) on delete set null,
  club_id uuid references public.clubes (id) on delete cascade,
  tipo text not null check (tipo in ('vista', 'accion', 'error', 'rendimiento')),
  nombre text not null check (char_length(nombre) between 1 and 120),
  duracion_ms int check (duracion_ms between 0 and 600000),
  detalle text check (char_length(detalle) <= 500),
  version text check (char_length(version) <= 20),
  dispositivo text check (char_length(dispositivo) <= 40)
);
comment on table public.metricas is 'Uso de la app (pantallas, tiempos de carga, errores, uso de la radio y la ubicación). Sin datos personales en el texto. Se borra a los 90 días.';

alter table public.metricas enable row level security;
revoke all on public.metricas from public, anon, authenticated;

create index metricas_creado_en_idx on public.metricas (creado_en);
create index metricas_usuario_id_idx on public.metricas (usuario_id);
create index metricas_club_id_idx on public.metricas (club_id);

-- ---------------------------------------------------------------------------------------------
-- Escribir: la única puerta
-- ---------------------------------------------------------------------------------------------
create function public.registrar_metricas(p_eventos jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_cabe int;
  v_n int := 0;
  v_ev jsonb;
  v_tipo text;
  v_nombre text;
  v_dur numeric;
  v_club_txt text;
  v_club uuid;
begin
  if p_eventos is null or jsonb_typeof(p_eventos) <> 'array' then
    return 0;
  end if;
  -- Una sesión sin perfil (no debería pasar) cuenta como sin sesión.
  if v_yo is not null and not exists (select 1 from public.perfiles p where p.id = v_yo) then
    v_yo := null;
  end if;

  -- Freno: 300 por persona cada 10 min; 600 entre todos los que no han entrado.
  v_cabe := (case when v_yo is null then 600 else 300 end)
          - (select count(*)::int from public.metricas m
             where m.creado_en > now() - interval '10 minutes' and m.usuario_id is not distinct from v_yo);
  v_cabe := least(v_cabe, 20);
  if v_cabe <= 0 then
    return 0;
  end if;

  for v_ev in
    select t.e from jsonb_array_elements(p_eventos) with ordinality as t(e, i) order by t.i limit 20
  loop
    exit when v_n >= v_cabe;
    continue when jsonb_typeof(v_ev) <> 'object';

    v_tipo := v_ev ->> 'tipo';
    continue when v_tipo is null or v_tipo not in ('vista', 'accion', 'error', 'rendimiento');
    continue when jsonb_typeof(v_ev -> 'nombre') is distinct from 'string';
    v_nombre := left(btrim(v_ev ->> 'nombre'), 120);
    continue when v_nombre = '';

    v_dur := null;
    if jsonb_typeof(v_ev -> 'duracion_ms') = 'number' then
      v_dur := round((v_ev ->> 'duracion_ms')::numeric);
      if v_dur < 0 then
        v_dur := null;
      elsif v_dur > 600000 then
        v_dur := 600000;
      end if;
    end if;

    -- El club: su id o su dirección (`demo`), solo si existe.
    v_club := null;
    v_club_txt := case when jsonb_typeof(v_ev -> 'club') = 'string' then v_ev ->> 'club' end;
    if v_club_txt ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select c.id into v_club from public.clubes c where c.id = v_club_txt::uuid;
    elsif v_club_txt ~ '^[a-z0-9-]{1,80}$' then
      select c.id into v_club from public.clubes c where c.slug = v_club_txt;
    end if;

    insert into public.metricas (usuario_id, club_id, tipo, nombre, duracion_ms, detalle, version, dispositivo)
    values (
      v_yo,
      v_club,
      v_tipo,
      v_nombre,
      v_dur::int,
      nullif(left(btrim(case when jsonb_typeof(v_ev -> 'detalle') = 'string' then v_ev ->> 'detalle' end), 500), ''),
      nullif(left(btrim(case when jsonb_typeof(v_ev -> 'version') = 'string' then v_ev ->> 'version' end), 20), ''),
      nullif(left(btrim(case when jsonb_typeof(v_ev -> 'dispositivo') = 'string' then v_ev ->> 'dispositivo' end), 40), '')
    );
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;
revoke execute on function public.registrar_metricas(jsonb) from public;
grant execute on function public.registrar_metricas(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Leer: el resumen para la administración
-- ---------------------------------------------------------------------------------------------
-- Devuelve:
-- {
--   "dias": 7, "desde": "…", "hasta": "…", "eventos": n, "usuarios": n,
--   "usuarios_por_dia": [{ "dia": "2026-11-26", "usuarios": n, "eventos": n }],          (días en hora de Madrid)
--   "vistas":      [{ "nombre": "/c/:club/salidas/:id", "veces": n, "usuarios": n, "mediana_ms": n|null, "p90_ms": n|null }],  (20)
--   "rendimiento": [{ "nombre", "veces", "usuarios", "mediana_ms", "p90_ms" }],          (20)
--   "errores":     [{ "nombre", "detalle", "veces", "usuarios", "ultima": "…" }],        (20)
--   "acciones":    [{ "nombre", "veces", "usuarios" }],                                  (30)
--   "dispositivos":[{ "dispositivo", "eventos", "usuarios" }],
--   "versiones":   [{ "version", "eventos", "usuarios", "primera", "ultima" }]
-- }
create function public.admin_metricas(p_dias int default 7)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_dias int := least(greatest(coalesce(p_dias, 7), 1), 90);
  v_desde timestamptz := now() - make_interval(days => least(greatest(coalesce(p_dias, 7), 1), 90));
  v_resultado jsonb;
begin
  perform private.exigir_admin();

  with m as (select * from public.metricas where creado_en >= v_desde)
  select jsonb_build_object(
    'dias', v_dias,
    'desde', v_desde,
    'hasta', now(),
    'eventos', (select count(*) from m),
    'usuarios', (select count(distinct usuario_id) from m),
    'usuarios_por_dia', coalesce((
      select jsonb_agg(jsonb_build_object('dia', d.dia, 'usuarios', d.usuarios, 'eventos', d.eventos) order by d.dia)
      from (
        select (creado_en at time zone 'Europe/Madrid')::date as dia, count(distinct usuario_id) as usuarios, count(*) as eventos
        from m group by 1
      ) d), '[]'::jsonb),
    'vistas', coalesce((
      select jsonb_agg(to_jsonb(v) order by v.veces desc, v.nombre)
      from (
        select nombre, count(*) as veces, count(distinct usuario_id) as usuarios,
               round(percentile_cont(0.5) within group (order by duracion_ms))::int as mediana_ms,
               round(percentile_cont(0.9) within group (order by duracion_ms))::int as p90_ms
        from m where tipo = 'vista' group by nombre order by count(*) desc, nombre limit 20
      ) v), '[]'::jsonb),
    'rendimiento', coalesce((
      select jsonb_agg(to_jsonb(v) order by v.veces desc, v.nombre)
      from (
        select nombre, count(*) as veces, count(distinct usuario_id) as usuarios,
               round(percentile_cont(0.5) within group (order by duracion_ms))::int as mediana_ms,
               round(percentile_cont(0.9) within group (order by duracion_ms))::int as p90_ms
        from m where tipo = 'rendimiento' group by nombre order by count(*) desc, nombre limit 20
      ) v), '[]'::jsonb),
    'errores', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.veces desc, e.ultima desc)
      from (
        select nombre, detalle, count(*) as veces, count(distinct usuario_id) as usuarios, max(creado_en) as ultima
        from m where tipo = 'error' group by nombre, detalle order by count(*) desc, max(creado_en) desc limit 20
      ) e), '[]'::jsonb),
    'acciones', coalesce((
      select jsonb_agg(to_jsonb(a) order by a.veces desc, a.nombre)
      from (
        select nombre, count(*) as veces, count(distinct usuario_id) as usuarios
        from m where tipo = 'accion' group by nombre order by count(*) desc, nombre limit 30
      ) a), '[]'::jsonb),
    'dispositivos', coalesce((
      select jsonb_agg(to_jsonb(d) order by d.eventos desc)
      from (
        select coalesce(dispositivo, 'desconocido') as dispositivo, count(*) as eventos, count(distinct usuario_id) as usuarios
        from m group by 1
      ) d), '[]'::jsonb),
    'versiones', coalesce((
      select jsonb_agg(to_jsonb(v) order by v.ultima desc)
      from (
        select coalesce(version, 'desconocida') as version, count(*) as eventos, count(distinct usuario_id) as usuarios,
               min(creado_en) as primera, max(creado_en) as ultima
        from m group by 1
      ) v), '[]'::jsonb)
  ) into v_resultado;

  return v_resultado;
end
$$;
revoke execute on function public.admin_metricas(int) from public, anon;
grant execute on function public.admin_metricas(int) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Se guardan 90 días
-- ---------------------------------------------------------------------------------------------
select cron.schedule('jauria-borrar-metricas', '15 4 * * *',
  $$delete from public.metricas where creado_en < now() - interval '90 days'$$);
