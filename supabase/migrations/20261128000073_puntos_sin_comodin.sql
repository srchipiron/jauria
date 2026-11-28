-- Jauría · tres trampas de puntos que quedaban en los grupos (auditoría por roles del 28/11/2026).
--
--   1. «Salida comodín»: un miembro proponía una salida con días de antelación y luego le cambiaba la fecha a «ahora».
--      La regla del día de antelación miraba `creado_en`. Ahora mira `fecha_puesta_en`: cuándo se puso la fecha que
--      tiene (cambiar la fecha la vuelve a poner).
--   2. La Liga de clubes y la meta de km del club sumaban cualquier salida oficial, sin la regla del día de antelación.
--      Ahora solo las que cuentan (`private.salida_cuenta`).
--   3. Si quien creó una salida de última hora borraba su cuenta (`creado_por` nulo), la salida pasaba a puntuar; y si a
--      quien organiza se le quitaba el rol, sus salidas dejaban de contar hacia atrás. Ahora se apunta al crearla si
--      la creó quien organiza (`con_organizador`), y eso no cambia después (salvo «Hacer oficial», que lo hace quien organiza).
-- Errores nuevos (HINT): ninguno.

alter table public.salidas
  add column fecha_puesta_en timestamptz,
  add column con_organizador boolean not null default true;

update public.salidas s set fecha_puesta_en = s.creado_en;
update public.salidas s set con_organizador = s.creado_por is null or exists (
  select 1 from public.miembros m
  join public.permisos_rol pr on pr.club_id = m.club_id and pr.rol = m.rol and pr.permiso = 'salidas.organizar'
  where m.club_id = s.club_id and m.usuario_id = s.creado_por and m.activo);

alter table public.salidas alter column fecha_puesta_en set default now();
alter table public.salidas alter column fecha_puesta_en set not null;

create function private.salidas_sellos_de_puntos()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_usuario boolean := coalesce(current_setting('role', true), '') = 'authenticated' and not private.es_admin();
begin
  if tg_op = 'INSERT' then
    if v_usuario then
      new.fecha_puesta_en := now();
      new.con_organizador := private.puede('salidas.organizar', new.club_id);
    else
      new.fecha_puesta_en := coalesce(new.fecha_puesta_en, now());
    end if;
  elsif v_usuario then
    new.fecha_puesta_en := case when new.fecha is distinct from old.fecha then now() else old.fecha_puesta_en end;
    new.con_organizador := old.con_organizador
      or (new.oficial and not old.oficial and coalesce(current_setting('jauria.oficializar', true), '') = 'si'
          and private.puede('salidas.organizar', new.club_id));
  elsif new.fecha is distinct from old.fecha and new.fecha_puesta_en is not distinct from old.fecha_puesta_en then
    new.fecha_puesta_en := now();
  end if;
  return new;
end
$$;
create trigger a01_sellos_de_puntos before insert or update on public.salidas
  for each row execute function private.salidas_sellos_de_puntos();

create or replace function private.salida_cuenta(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (s.oficial and (
            -- En un club, oficial solo lo es lo que crea o da por buena («Hacer oficial») quien organiza salidas.
            (select c.tipo from public.clubes c where c.id = s.club_id) <> 'grupo'
            or s.con_organizador
            or s.fecha_puesta_en <= s.fecha - interval '24 hours'))
      or (s.fecha_puesta_en <= s.fecha - interval '24 hours'
          and (select count(*) from public.llegadas l
               join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
               where l.salida_id = s.id) >= 3)
  from public.salidas s where s.id = p_salida
$$;

create or replace function public.km_del_club(p_club uuid, p_anio int)
returns table (km bigint, salidas int, rodadores int)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(least(coalesce(s.ruta_km, 0), (select (j.puntos->>'km_tope')::int from public.ajustes_manada j where j.id = 1))), 0)::bigint, count(distinct s.id)::int, count(distinct a.usuario_id)::int
  from public.salidas s
  join public.asistencias a on a.salida_id = s.id and a.fue is not false
  where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and s.oficial and private.salida_cuenta(s.id)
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
    select s.club_id, sum(least(coalesce(s.ruta_km, 0), (select (j.puntos->>'km_tope')::int from public.ajustes_manada j where j.id = 1)))::bigint as km
    from public.salidas s
    join public.asistencias a on a.salida_id = s.id and a.fue is not false
    -- Solo lo de quien sigue en el club (los mismos que reparten): no se infla dando de baja a nadie.
    join public.miembros mm on mm.club_id = s.club_id and mm.usuario_id = a.usuario_id and mm.activo and mm.rol <> 'simpatizante'
    cross join mes
    where s.estado = 'programada' and s.fecha < now() and s.oficial and private.salida_cuenta(s.id)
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

-- Al pasar de grupo a club (migración 69): la misma regla, con los sellos nuevos.
create or replace function private.clubes_al_ser_club()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('jauria.oficializar', 'si', true);
  update public.salidas s set oficial = false, abierta = false
   where s.club_id = new.id and s.oficial and not s.con_organizador
     and s.fecha_puesta_en > s.fecha - interval '24 hours';
  perform set_config('jauria.oficializar', '', true);
  return null;
end
$$;
