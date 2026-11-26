-- Jauría · salud de los clubes (26/11/2026, para el plan de negocio).
--
-- En abril de 2027 cada club confirma si paga, y con menos de 6 ese año no se cobra. Para llegar ahí hace falta saber,
-- club a club, cuáles se usan de verdad y cuáles se han quedado parados (para echarles una mano a tiempo).
--
-- `public.admin_salud_clubes()`: una fila por club, solo para la administración (JAU090 si no). No escribe nada.
--   estado: «activo» (en los últimos 30 días hubo una salida celebrada o 3 o más personas entraron en la app),
--           «arrancando» (creado hace menos de 30 días y aún no está activo) o «parado».
-- Errores nuevos (HINT): ninguno.

create function public.admin_salud_clubes()
returns table (
  club_id uuid,
  slug text,
  nombre text,
  tipo text,
  activo boolean,
  creado_en timestamptz,
  plan text,
  fundador boolean,
  pagado_hasta date,
  miembros int,
  altas_30 int,
  salidas_30 int,
  salidas_futuras int,
  mensajes_30 int,
  noticias_30 int,
  personas_7 int,
  personas_30 int,
  ultima_actividad timestamptz,
  estado text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  with
  m as (
    select mi.club_id, count(*) filter (where mi.activo)::int as miembros,
           count(*) filter (where mi.activo and mi.alta_en > now() - interval '30 days')::int as altas_30
    from public.miembros mi group by mi.club_id
  ),
  s as (
    select sa.club_id,
           count(*) filter (where sa.estado <> 'cancelada' and sa.fecha between now() - interval '30 days' and now())::int as salidas_30,
           count(*) filter (where sa.estado <> 'cancelada' and sa.fecha > now())::int as salidas_futuras,
           max(sa.creado_en) as ultima
    from public.salidas sa group by sa.club_id
  ),
  ch as (
    select c.club_id, count(*) filter (where c.creado_en > now() - interval '30 days')::int as mensajes_30, max(c.creado_en) as ultima
    from public.chat_mensajes c group by c.club_id
  ),
  n as (
    select no.club_id, count(*) filter (where no.publicada_en > now() - interval '30 days')::int as noticias_30, max(no.publicada_en) as ultima
    from public.noticias no group by no.club_id
  ),
  me as (
    select mt.club_id,
           count(distinct mt.usuario_id) filter (where mt.creado_en > now() - interval '7 days')::int as personas_7,
           count(distinct mt.usuario_id) filter (where mt.creado_en > now() - interval '30 days')::int as personas_30,
           max(mt.creado_en) as ultima
    from public.metricas mt where mt.club_id is not null group by mt.club_id
  )
  select c.id, c.slug, c.nombre, c.tipo, c.activo, c.creado_en,
         su.plan, su.fundador, su.pagado_hasta,
         coalesce(m.miembros, 0), coalesce(m.altas_30, 0),
         coalesce(s.salidas_30, 0), coalesce(s.salidas_futuras, 0),
         coalesce(ch.mensajes_30, 0), coalesce(n.noticias_30, 0),
         coalesce(me.personas_7, 0), coalesce(me.personas_30, 0),
         greatest(s.ultima, ch.ultima, n.ultima, me.ultima),
         case
           when coalesce(s.salidas_30, 0) > 0 or coalesce(me.personas_30, 0) >= 3 then 'activo'
           when c.creado_en > now() - interval '30 days' then 'arrancando'
           else 'parado'
         end
  from public.clubes c
  left join public.suscripciones su on su.club_id = c.id
  left join m on m.club_id = c.id
  left join s on s.club_id = c.id
  left join ch on ch.club_id = c.id
  left join n on n.club_id = c.id
  left join me on me.club_id = c.id
  order by c.activo desc, greatest(s.ultima, ch.ultima, n.ultima, me.ultima) desc nulls last, c.nombre;
end
$$;
revoke execute on function public.admin_salud_clubes() from public, anon;
grant execute on function public.admin_salud_clubes() to authenticated;
