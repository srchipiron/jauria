-- Migración 127 (auditoría de seguridad del 8/12/2026): `inscripcion_estado` la puede pedir cualquiera, también sin
-- sesión, para las salidas abiertas. No miraba si el club es privado: quien conociera el id de una salida abierta de
-- un club privado veía sus plazas. Ahora, como el resto de funciones públicas (regla de `.claude/rules/base-de-datos.md`),
-- un club privado solo se ve desde dentro. Copia de la de la migración 89 con ese único cambio.
create or replace function public.inscripcion_estado(p_salida uuid)
returns table (abierta boolean, ocupadas int, plazas int, mia uuid)
language sql stable security definer set search_path = '' as $$
  select s.inscripcion and s.estado = 'programada' and s.fecha > now()
           and (s.inscripcion_hasta is null or s.inscripcion_hasta > now()),
         case when s.plazas is null
              then coalesce((select sum(1 + i.acompanantes) from public.inscripciones i where i.salida_id = s.id), 0)::int
              else private.plazas_ocupadas(s.id) end,
         case when s.plazas is null then s.inscripcion_plazas
              when s.inscripcion_plazas is null then s.plazas
              else least(s.plazas, s.inscripcion_plazas) end,
         (select i.id from public.inscripciones i where i.salida_id = s.id and i.usuario_id = (select auth.uid()))
  from public.salidas s
  where s.id = p_salida
    and (s.abierta and exists (select 1 from public.clubes c where c.id = s.club_id and c.activo and not c.privado)
         or private.puede('privado.ver', s.club_id))
$$;
