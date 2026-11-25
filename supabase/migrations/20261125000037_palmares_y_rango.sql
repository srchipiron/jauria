-- Jauría · palmarés fijo y rango más alto alcanzado (25/11/2026).
--
-- 1. El palmarés de cada temporada ya no se recalcula: la primera vez que alguien del club lo mira después del
--    1 de enero, se guarda el podio (y el fichaje del año) de la temporada que acaba de cerrar, y queda así para
--    siempre aunque la administración cambie después lo que vale cada cosa en La Manada.
-- 2. `miembros.rango_max`: el rango más alto que ha tenido cada uno en su club. Nadie baja de rango si cambian los
--    puntos de los rangos: se enseña siempre el mayor entre el que le toca ahora y el que llegó a tener.

-- ---------------------------------------------------------------------------------------------- Palmarés
create table public.palmares_temporadas (
  club_id uuid not null references public.clubes (id) on delete cascade,
  anio int not null,
  cerrada_en timestamptz not null default now(),
  primary key (club_id, anio)
);
comment on table public.palmares_temporadas is 'Temporadas cuyo palmarés ya está guardado (aunque nadie puntuara).';

create table public.palmares (
  club_id uuid not null,
  anio int not null,
  puesto smallint not null check (puesto between 0 and 3),
  usuario_id uuid references public.perfiles (id) on delete set null,
  puntos int not null,
  primary key (club_id, anio, puesto),
  foreign key (club_id, anio) references public.palmares_temporadas (club_id, anio) on delete cascade
);
comment on table public.palmares is 'Podio de cada temporada cerrada (puestos 1 a 3) y fichaje del año (puesto 0), con los puntos que tenían al cerrarla.';
comment on column public.palmares.puesto is '1, 2 y 3: el podio. 0: el fichaje del año (el que más puntos hizo de los que entraron ese año, fuera del podio).';

alter table public.palmares_temporadas enable row level security;
alter table public.palmares enable row level security;
revoke all on public.palmares_temporadas, public.palmares from anon, authenticated;
-- Se leen y se escriben solo a través de `palmares_del_club`.

create function public.palmares_del_club(p_club uuid)
returns table (anio int, puesto smallint, usuario_id uuid, nombre text, mote text, foto_ruta text, puntos int)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_hoy int := extract(year from now() at time zone 'Europe/Madrid')::int;
  v_desde int;
  v_anio int;
  v_nueva int;
begin
  if not private.puede('privado.ver', p_club) then
    return;
  end if;
  select extract(year from min(s.fecha) at time zone 'Europe/Madrid')::int into v_desde
  from public.salidas s where s.club_id = p_club and s.fecha < now();

  -- Las temporadas cerradas que aún no están guardadas se guardan ahora, con los puntos de este momento.
  if v_desde is not null then
    for v_anio in greatest(v_desde, v_hoy - 10) .. v_hoy - 1 loop
      insert into public.palmares_temporadas (club_id, anio) values (p_club, v_anio) on conflict do nothing;
      get diagnostics v_nueva = row_count;
      continue when v_nueva = 0;
      insert into public.palmares (club_id, anio, puesto, usuario_id, puntos)
      select p_club, v_anio, x.n, x.usuario_id, x.puntos
      from (select m.usuario_id, m.puntos, row_number() over (order by m.puntos desc, coalesce(m.mote, m.nombre)) as n
            from public.manada(p_club, v_anio) m where m.puntos > 0) x
      where x.n <= 3;
      insert into public.palmares (club_id, anio, puesto, usuario_id, puntos)
      select p_club, v_anio, 0, m.usuario_id, m.puntos
      from public.manada(p_club, v_anio) m
      join public.miembros mi on mi.club_id = p_club and mi.usuario_id = m.usuario_id
      where m.puntos > 0
        and extract(year from mi.alta_en at time zone 'Europe/Madrid') = v_anio
        and not exists (select 1 from public.palmares pa where pa.club_id = p_club and pa.anio = v_anio and pa.usuario_id = m.usuario_id)
      order by m.puntos desc
      limit 1;
    end loop;
  end if;

  -- Las cinco últimas. De quien ya no es del club sale el nombre, pero no la foto.
  return query
  select pa.anio, pa.puesto, pa.usuario_id, p.nombre, p.mote,
         case when exists (select 1 from public.miembros mi where mi.club_id = p_club and mi.usuario_id = pa.usuario_id and mi.activo) then p.foto_ruta end,
         pa.puntos
  from public.palmares pa
  left join public.perfiles p on p.id = pa.usuario_id
  where pa.club_id = p_club and pa.anio >= v_hoy - 5
  order by pa.anio desc, case when pa.puesto = 0 then 9 else pa.puesto end;
end
$$;
revoke all on function public.palmares_del_club(uuid) from public, anon;
grant execute on function public.palmares_del_club(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------- Rango más alto
alter table public.miembros add column rango_max smallint not null default 1 check (rango_max between 1 and 7);
comment on column public.miembros.rango_max is 'El rango más alto (1 a 7) que ha tenido en este club. Solo sube, y solo lo sube `manada_con_rango`.';
grant select (rango_max) on public.miembros to authenticated;

-- Nadie lo cambia a mano (ni la junta): solo sube desde `manada_con_rango`.
create function private.miembros_rango_max()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.rango_max is distinct from old.rango_max
     and (select auth.uid()) is not null
     and coalesce(current_setting('jauria.rango', true), '') <> '1' then
    new.rango_max := old.rango_max;
  end if;
  return new;
end
$$;
create trigger a_rango_max before update on public.miembros
  for each row execute function private.miembros_rango_max();

-- La Manada de siempre con el rango más alto de cada uno; de paso lo sube a quien ha llegado más arriba.
create function public.manada_con_rango(p_club uuid)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  puntos int, rutas int, km int, organizadas int, fotos int, motos_del_dia int, madrugadas int, meses text[],
  km_puntos int, organizar_puntos int, retos int, puntuales int, traidos int, rango_max smallint
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not private.puede('privado.ver', p_club) then
    return;
  end if;
  perform set_config('jauria.rango', '1', true);
  return query
  with m as (select * from public.manada(p_club, null)),
  n as (
    select m.usuario_id,
           greatest(1, least(7, (select count(*) from public.ajustes_manada a, jsonb_array_elements(a.rangos) r
                                 where a.id = 1 and (r->>'desde')::int <= m.puntos)))::smallint as nivel
    from m
  ),
  sube as (
    update public.miembros mi set rango_max = n.nivel
    from n
    where mi.club_id = p_club and mi.usuario_id = n.usuario_id and mi.rango_max < n.nivel
    returning mi.usuario_id
  )
  select m.usuario_id, m.nombre, m.mote, m.foto_ruta, m.moto_tipo, m.puntos, m.rutas, m.km, m.organizadas, m.fotos,
         m.motos_del_dia, m.madrugadas, m.meses, m.km_puntos, m.organizar_puntos, m.retos, m.puntuales, m.traidos,
         greatest(mi.rango_max, n.nivel)::smallint
  from m
  join n on n.usuario_id = m.usuario_id
  join public.miembros mi on mi.club_id = p_club and mi.usuario_id = m.usuario_id
  order by m.puntos desc, coalesce(m.mote, m.nombre);
  -- El permiso para subir el rango no se queda puesto para el resto de la transacción.
  perform set_config('jauria.rango', '', true);
end
$$;
revoke all on function public.manada_con_rango(uuid) from public, anon;
grant execute on function public.manada_con_rango(uuid) to authenticated;
