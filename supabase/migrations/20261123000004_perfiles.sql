-- Jauría · ficha del socio.
--
-- Dos niveles de datos personales:
--   · `perfiles`: lo que ven los compañeros de club (nombre, moto, localidad, «sobre mí»).
--   · `perfiles_reservados`: teléfono y contacto de emergencia. El teléfono lo ven los compañeros solo si
--     su dueño lo marca; el contacto de emergencia, solo quien organiza (junta y jefes de ruta) y el dueño.
-- La tabla reservada solo la lee su dueño. Los demás la ven a través de `ficha_socio`, que decide qué enseña.

alter table public.perfiles
  add column localidad text check (length(localidad) <= 80),
  add column sobre_mi text check (length(sobre_mi) <= 500),
  add constraint perfiles_nombre_largo check (length(nombre) <= 120),
  add constraint perfiles_moto_largo check (length(moto) <= 120);

create table public.perfiles_reservados (
  usuario_id uuid primary key references public.perfiles (id) on delete cascade,
  telefono text check (length(telefono) <= 30),
  telefono_visible boolean not null default false,
  emergencia_nombre text check (length(emergencia_nombre) <= 120),
  emergencia_telefono text check (length(emergencia_telefono) <= 30),
  actualizado_en timestamptz not null default now()
);
comment on table public.perfiles_reservados is 'Datos personales reservados. Solo los lee su dueño; el resto, a través de ficha_socio.';
comment on column public.perfiles_reservados.telefono_visible is 'El dueño deja que sus compañeros de club vean su teléfono.';

alter table public.perfiles_reservados enable row level security;
revoke all on public.perfiles_reservados from anon, authenticated;
grant select, insert, update on public.perfiles_reservados to authenticated;

create policy "los míos" on public.perfiles_reservados for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy "los pongo yo" on public.perfiles_reservados for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy "los cambio yo" on public.perfiles_reservados for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

create function private.reservados_marca()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end
$$;
create trigger a0_marca before update on public.perfiles_reservados
  for each row execute function private.reservados_marca();

-- La ficha de un socio de un club, con lo que le toca ver a quien la pide:
--   · hay que ver lo privado del club (o ser uno mismo);
--   · el teléfono sale si su dueño lo enseña, o si quien mira organiza (gestiona socios u organiza salidas);
--   · el contacto de emergencia sale solo para quien organiza y para uno mismo.
create function public.ficha_socio(p_club uuid, p_usuario uuid)
returns table (
  usuario_id uuid, nombre text, moto text, localidad text, sobre_mi text,
  rol public.rol_club, cargo text, alta_en timestamptz,
  telefono text, emergencia_nombre text, emergencia_telefono text, ve_reservado boolean
)
language sql stable security definer set search_path = '' as $$
  with quien_mira as (
    select private.puede('privado.ver', p_club) as ve_el_club,
           (p_usuario = (select auth.uid())
            or private.puede('socios.gestionar', p_club)
            or private.puede('salidas.organizar', p_club)) as ve_reservado
  )
  select p.id, p.nombre, p.moto, p.localidad, p.sobre_mi, m.rol, m.cargo, m.alta_en,
         case when q.ve_reservado or r.telefono_visible then r.telefono end,
         case when q.ve_reservado then r.emergencia_nombre end,
         case when q.ve_reservado then r.emergencia_telefono end,
         q.ve_reservado
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  left join public.perfiles_reservados r on r.usuario_id = p.id
  cross join quien_mira q
  where m.club_id = p_club and m.usuario_id = p_usuario and m.activo
    and (q.ve_el_club or p_usuario = (select auth.uid()))
$$;
revoke execute on function public.ficha_socio(uuid, uuid) from public, anon;
grant execute on function public.ficha_socio(uuid, uuid) to authenticated;
