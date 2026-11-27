-- Migración 39: el plan de cada club (plan de negocio del 25/11/2026).
--
-- Todo es gratis hasta el 30/04/2027. Desde el 1/05/2027 se cobra a cada club al año, por Bizum, y la administración
-- de Jauría apunta aquí hasta cuándo ha pagado. Quien entra antes de esa fecha es «fundador» y paga la mitad los dos primeros años de cobro (hasta el 30/04/2029; la cuenta la hace la app).
--
-- `suscripciones`: una fila por club, que nace sola al crear el club (los grupos, en el plan gratis; los clubes, en
-- el plan Club). La ven quien administra el club y la administración de Jauría; solo la cambia la administración
-- con `admin_guardar_suscripcion` (queda anotado en el registro). No guarda datos de personas.
--
-- De momento no se corta nada: los topes de cada plan se enseñan en la app, no se aplican.
--
-- Error nuevo: JAU096  Los datos del plan no son válidos.

create table public.suscripciones (
  club_id uuid primary key references public.clubes (id) on delete cascade,
  plan text not null default 'club' check (plan in ('gratis', 'club', 'grande', 'medida')),
  fundador boolean not null default ((now() at time zone 'Europe/Madrid')::date < date '2027-05-01'),
  -- Precio al año pactado (sin él, el de la tarifa del plan; a mitad si es fundador).
  importe_anual numeric(8, 2) check (importe_anual is null or importe_anual between 0 and 100000),
  -- Último día cubierto por lo que ha pagado. Nulo = no ha pagado nunca.
  pagado_hasta date,
  cambiada_en timestamptz not null default now()
);
comment on table public.suscripciones is 'Plan de cada club: cuál tiene, si es fundador, precio pactado y hasta cuándo ha pagado. Solo la cambia la administración de Jauría.';

alter table public.suscripciones enable row level security;
-- Desde la migración 20 las tablas nuevas nacen cerradas: solo lectura, y por la regla de abajo.
grant select on public.suscripciones to authenticated;
create policy "la ve quien administra el club o Jauría" on public.suscripciones for select to authenticated
  using (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]) or (select private.es_admin()));

-- Nace con el club.
create function private.suscripcion_inicial()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.suscripciones (club_id, plan)
  values (new.id, case when new.tipo = 'grupo' then 'gratis' else 'club' end)
  on conflict (club_id) do nothing;
  return new;
end
$$;
create trigger suscripcion_inicial after insert on public.clubes for each row execute function private.suscripcion_inicial();

-- Los clubes que ya existen: todos fundadores.
insert into public.suscripciones (club_id, plan, fundador)
select c.id, case when c.tipo = 'grupo' then 'gratis' else 'club' end, true
from public.clubes c
on conflict (club_id) do nothing;

-- Cambiar el plan de un club (solo la administración). Lo deja anotado.
create function public.admin_guardar_suscripcion(p_club uuid, p_plan text, p_fundador boolean, p_importe numeric, p_pagado_hasta date)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  if p_plan is null or p_plan not in ('gratis', 'club', 'grande', 'medida') then
    raise exception 'Elige un plan.' using hint = 'JAU096';
  end if;
  if p_importe is not null and (p_importe < 0 or p_importe > 100000) then
    raise exception 'El precio pactado va de 0 a 100.000 €.' using hint = 'JAU096';
  end if;
  if p_pagado_hasta is not null and (p_pagado_hasta < date '2026-01-01' or p_pagado_hasta > date '2100-01-01') then
    raise exception 'La fecha de «pagado hasta» no es válida.' using hint = 'JAU096';
  end if;
  insert into public.suscripciones (club_id, plan, fundador, importe_anual, pagado_hasta, cambiada_en)
  values (p_club, p_plan, coalesce(p_fundador, false), p_importe, p_pagado_hasta, now())
  on conflict (club_id) do update
    set plan = excluded.plan, fundador = excluded.fundador, importe_anual = excluded.importe_anual,
        pagado_hasta = excluded.pagado_hasta, cambiada_en = now();
  perform private.anotar(v_yo, 'plan del club', jsonb_build_object('club', p_club, 'plan', p_plan, 'fundador', p_fundador,
    'importe_anual', p_importe, 'pagado_hasta', p_pagado_hasta));
end
$$;
revoke all on function public.admin_guardar_suscripcion(uuid, text, boolean, numeric, date) from public, anon;
grant execute on function public.admin_guardar_suscripcion(uuid, text, boolean, numeric, date) to authenticated;
