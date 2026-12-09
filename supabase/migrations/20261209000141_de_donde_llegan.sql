-- De dónde llega la gente (Forocoches, Instagram…) y cuánta acaba creando su club o grupo.
--
-- El medidor de la app (`components/medidor.tsx`) apunta, en la primera pantalla de cada visita, una acción
-- `llegada` con el detalle «web → pantalla» (`forocoches.com → /`) cuando se viene de otra web o el enlace lo marca
-- (`?de=forocoches`). Aquí solo se lee para la administración: por web, por web y pantalla, y el embudo de cada día
-- (visitas a la portada y a «Crea tu club» de quien aún no tiene cuenta, y clubes y grupos creados).
--
-- Devuelve:
-- {
--   "dias": 7,
--   "por_origen":  [{ "origen": "forocoches.com", "visitas": n, "ultima": "…" }],                   (20)
--   "por_pagina":  [{ "origen": "forocoches.com", "pagina": "/", "visitas": n }],                   (30)
--   "embudo":      [{ "dia": "2026-12-09", "llegadas": n, "portada": n, "crear": n, "clubes": n }]  (días en hora de Madrid)
-- }
create function public.admin_llegadas(p_dias int default 7)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_dias int := least(greatest(coalesce(p_dias, 7), 1), 90);
  v_desde timestamptz := now() - make_interval(days => least(greatest(coalesce(p_dias, 7), 1), 90));
  v_resultado jsonb;
begin
  perform private.exigir_admin();

  with l as (
    -- La web es la primera palabra y la pantalla la última (ninguna lleva espacios).
    select substring(m.detalle from '^(\S+)') as origen,
           case when m.detalle ~ '\s' then substring(m.detalle from '(\S+)$') end as pagina,
           m.creado_en
    from public.metricas m
    where m.tipo = 'accion' and m.nombre = 'llegada' and m.detalle is not null and m.creado_en >= v_desde
  ),
  dias as (
    select generate_series((v_desde at time zone 'Europe/Madrid')::date, (now() at time zone 'Europe/Madrid')::date, interval '1 day')::date as dia
  )
  select jsonb_build_object(
    'dias', v_dias,
    'por_origen', coalesce((
      select jsonb_agg(o order by o.visitas desc, o.origen) from (
        select l.origen, count(*)::int as visitas, max(l.creado_en) as ultima
        from l group by l.origen order by count(*) desc, l.origen limit 20
      ) o), '[]'::jsonb),
    'por_pagina', coalesce((
      select jsonb_agg(p order by p.visitas desc, p.origen, p.pagina) from (
        select l.origen, coalesce(l.pagina, '—') as pagina, count(*)::int as visitas
        from l group by l.origen, l.pagina order by count(*) desc, l.origen limit 30
      ) p), '[]'::jsonb),
    'embudo', coalesce((
      select jsonb_agg(e order by e.dia desc) from (
        select d.dia,
          (select count(*) from l where (l.creado_en at time zone 'Europe/Madrid')::date = d.dia)::int as llegadas,
          (select count(*) from public.metricas m
            where m.tipo = 'vista' and m.usuario_id is null and m.nombre = '/'
              and m.creado_en >= v_desde and (m.creado_en at time zone 'Europe/Madrid')::date = d.dia)::int as portada,
          (select count(*) from public.metricas m
            where m.tipo = 'vista' and m.usuario_id is null and m.nombre = '/crear'
              and m.creado_en >= v_desde and (m.creado_en at time zone 'Europe/Madrid')::date = d.dia)::int as crear,
          (select count(*) from public.clubes c
            where (c.creado_en at time zone 'Europe/Madrid')::date = d.dia)::int as clubes
        from dias d
      ) e), '[]'::jsonb)
  ) into v_resultado
  from (select 1) uno;

  return v_resultado;
end
$$;
revoke execute on function public.admin_llegadas(int) from public, anon;
grant execute on function public.admin_llegadas(int) to authenticated;
