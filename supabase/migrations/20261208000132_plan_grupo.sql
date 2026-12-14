-- Jauría · el plan Grupo (8/12/2026, estudio de precios aprobado por el dueño).
--
-- Precios nuevos (lib/planes.ts): Gratis hasta 15; Grupo 39 €/año (grupos de amigos de hasta 50, sin cuotas ni junta);
-- Club 99 €; Club grande 199 €; A medida. Aquí solo hace falta que `suscripciones.plan` y la administración admitan
-- 'grupo'. Los grupos siguen naciendo en el plan gratis: si pasan de 15, «Plan del grupo» les dice que les toca el
-- plan Grupo y la administración lo cambia (no se corta nada).
--
-- Al cambiar de tipo (migración 56): un grupo que pasa a club y estaba en Grupo pasa al plan Club; un club que pasa a
-- grupo, como siempre, al gratis.

alter table public.suscripciones drop constraint suscripciones_plan_check;
alter table public.suscripciones add constraint suscripciones_plan_check
  check (plan in ('gratis', 'grupo', 'club', 'grande', 'medida'));

create or replace function public.admin_guardar_suscripcion(p_club uuid, p_plan text, p_fundador boolean, p_importe numeric, p_pagado_hasta date)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  if p_plan is null or p_plan not in ('gratis', 'grupo', 'club', 'grande', 'medida') then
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

create or replace function private.plan_al_cambiar_de_tipo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo = 'grupo' then
    update public.suscripciones set plan = 'gratis', cambiada_en = now()
      where club_id = new.id and plan = 'club' and importe_anual is null;
  else
    update public.suscripciones set plan = 'club', cambiada_en = now()
      where club_id = new.id and plan in ('gratis', 'grupo') and importe_anual is null;
  end if;
  return null;
end
$$;
