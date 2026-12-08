-- Migración 134: todo listo para el 1 de mayo de 2027 (pedido por el dueño el 8/12/2026: «que esté todo preparado
-- para cortar funcionalidades y demás y que no se rompa nada») y los datos de cobro en la base de datos.
--
--   · Un club que entra desde mayo no nace cortado: tiene un mes de prueba (`suscripciones.prueba_hasta`) y luego el
--     mes de margen. Antes, sin `pagado_hasta`, vencía el 30/04/2027 y quedaba cortado nada más crearse.
--   · `private.vencimiento(club)`: el único sitio donde se calcula hasta cuándo tiene el plan (lo usan el estado, los
--     recordatorios y al apuntar un pago).
--   · Crear una salida (o copiarla) con inscripción en un club sin plan ya no falla: se crea sin inscripción. Solo
--     falla al encenderla a mano (con su mensaje).
--   · `public.cobro`: cómo se paga (Bizum, Revolut, WhatsApp). Lo pone la administración desde la app; no va en el
--     código ni en la configuración del servidor. Lo leen quien lleva algún club y la administración.
--
-- Error nuevo: JAU139  Los datos de cobro no son válidos.

alter table public.suscripciones add column prueba_hasta date;
comment on column public.suscripciones.prueba_hasta is 'Clubes que entran desde el 1/05/2027: último día del mes de prueba (sin pagar).';

create or replace function private.suscripcion_inicial()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.suscripciones (club_id, plan, prueba_hasta)
  values (new.id, case when new.tipo = 'grupo' then 'gratis' else 'club' end,
          case when private.hoy() >= date '2027-05-01' then private.hoy() + 30 end)
  on conflict (club_id) do nothing;
  return new;
end
$$;

create function private.vencimiento(p_club uuid)
returns date language sql stable security definer set search_path = '' as $$
  select coalesce(su.pagado_hasta, greatest(date '2027-04-30', su.prueba_hasta))
  from public.suscripciones su where su.club_id = p_club
$$;
revoke all on function private.vencimiento(uuid) from public, anon, authenticated;

create or replace function private.estado_del_plan(p_club uuid)
returns text language sql stable security definer set search_path = '' as $$
  with s as (
    select su.plan, su.importe_anual, private.vencimiento(p_club) as vence
    from public.suscripciones su where su.club_id = p_club
  )
  select case
    when private.hoy() < date '2027-05-01' then 'anio_gratis'
    when not exists (select 1 from s) or (select plan from s) = 'gratis' then 'gratis'
    when (select importe_anual from s) = 0 then 'al_dia'
    when (select vence from s) >= private.hoy() + 30 then 'al_dia'
    when (select vence from s) >= private.hoy() then 'por_vencer'
    when (select vence from s) + 30 >= private.hoy() then 'en_margen'
    else 'cortado'
  end
$$;

drop function public.estado_de_mi_plan(uuid);
create function public.estado_de_mi_plan(p_club uuid)
returns table (estado text, vence date, corte date, descuento numeric, padrino text, en_prueba boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.puede('club.administrar', p_club) or private.es_admin()) then
    return;
  end if;
  return query
    select private.estado_del_plan(p_club), private.vencimiento(p_club), private.vencimiento(p_club) + 30,
           su.descuento_padrino, p.nombre, su.pagado_hasta is null and su.prueba_hasta is not null
    from public.suscripciones su left join public.clubes p on p.id = su.padrino_id
    where su.club_id = p_club;
end
$$;
revoke all on function public.estado_de_mi_plan(uuid) from public, anon;
grant execute on function public.estado_de_mi_plan(uuid) to authenticated;

-- Donativos: hasta mayo de 2027, pagar es voluntario. Un donativo se apunta y se agradece, pero no alarga el plan (si
-- llega al precio del plan, la administración lo apunta como pago y cubre hasta el 31/05/2028).
alter table public.pagos add column donativo boolean not null default false;

drop function public.admin_apuntar_pago(uuid, numeric, text, date, text);
create function public.admin_apuntar_pago(p_club uuid, p_importe numeric, p_metodo text, p_pagado_el date, p_nota text default null,
  p_donativo boolean default false)
returns date language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_s public.suscripciones;
  v_base date;
  v_hasta date;
  v_primero boolean;
begin
  if p_importe is null or p_importe < 0 or p_importe > 100000
     or p_metodo is null or p_metodo not in ('bizum', 'revolut', 'transferencia', 'otro')
     or p_pagado_el is null or p_pagado_el < date '2026-01-01' or p_pagado_el > private.hoy() + 1
     or length(p_nota) > 300 then
    raise exception 'El pago no es válido: importe de 0 a 100.000 €, cómo se pagó y el día (no futuro).' using hint = 'JAU138';
  end if;
  select * into v_s from public.suscripciones where club_id = p_club for update;
  if not found then
    raise exception 'Ese club no tiene plan.' using hint = 'JAU138';
  end if;
  -- Se alarga desde el vencimiento (o el fin del mes de prueba); si ya estaba cortado, desde el día del pago.
  v_base := private.vencimiento(p_club);
  if v_base + 30 < p_pagado_el then
    v_base := p_pagado_el;
  end if;
  if p_donativo then
    insert into public.pagos (club_id, importe, metodo, pagado_el, cubre_hasta, nota, apuntado_por, donativo)
    values (p_club, p_importe, p_metodo, p_pagado_el, private.vencimiento(p_club), nullif(btrim(p_nota), ''), v_yo, true);
    update public.suscripciones set pago_avisado_en = null, pago_avisado_por = null, pago_avisado_metodo = null where club_id = p_club;
    perform private.anotar(v_yo, 'donativo apuntado', jsonb_build_object('club', p_club, 'importe', p_importe, 'metodo', p_metodo));
    return private.vencimiento(p_club);
  end if;
  v_primero := not exists (select 1 from public.pagos where club_id = p_club and importe > 0 and not donativo);
  v_hasta := (v_base + interval '1 year')::date;
  -- Pago adelantado: el primer pago hecho antes del 1 de mayo de 2027 cubre 13 meses, hasta el 31 de mayo de 2028.
  if v_primero and p_importe > 0 and p_pagado_el < date '2027-05-01' and v_base = date '2027-04-30' then
    v_hasta := date '2028-05-31';
  end if;

  insert into public.pagos (club_id, importe, metodo, pagado_el, cubre_hasta, descuento_padrino, nota, apuntado_por)
  values (p_club, p_importe, p_metodo, p_pagado_el, v_hasta, v_s.descuento_padrino, nullif(btrim(p_nota), ''), v_yo);

  update public.suscripciones
     set pagado_hasta = v_hasta, descuento_padrino = null,
         pago_avisado_en = null, pago_avisado_por = null, pago_avisado_metodo = null, cambiada_en = now()
   where club_id = p_club;

  if v_primero and p_importe > 0 and v_s.padrino_id is not null and v_s.padrino_id <> p_club then
    update public.suscripciones
       set descuento_padrino = greatest(coalesce(descuento_padrino, 0), p_importe), cambiada_en = now()
     where club_id = v_s.padrino_id;
  end if;

  perform private.anotar(v_yo, 'pago apuntado', jsonb_build_object('club', p_club, 'importe', p_importe, 'metodo', p_metodo,
    'pagado_el', p_pagado_el, 'cubre_hasta', v_hasta));
  return v_hasta;
end
$$;
revoke all on function public.admin_apuntar_pago(uuid, numeric, text, date, text, boolean) from public, anon;
grant execute on function public.admin_apuntar_pago(uuid, numeric, text, date, text, boolean) to authenticated;

-- Al borrar un pago, el vencimiento vuelve al del último pago de verdad que quede (los donativos no cuentan).
create or replace function public.admin_borrar_pago(p_pago uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_club uuid;
begin
  delete from public.pagos where id = p_pago returning club_id into v_club;
  if v_club is null then
    return;
  end if;
  update public.suscripciones
     set pagado_hasta = (select max(cubre_hasta) from public.pagos where club_id = v_club and not donativo), cambiada_en = now()
   where club_id = v_club;
  perform private.anotar(v_yo, 'pago borrado', jsonb_build_object('club', v_club, 'pago', p_pago));
end
$$;

-- Los recordatorios: con el mismo vencimiento (también el fin del mes de prueba, que se dice aparte).
drop function public.planes_para_recordar();
create function public.planes_para_recordar()
returns table (club_id uuid, estado text, vence date, importe_anual numeric, plan text, fundador boolean, descuento numeric, en_prueba boolean)
language sql stable security definer set search_path = '' as $$
  select su.club_id, private.estado_del_plan(su.club_id), private.vencimiento(su.club_id),
         su.importe_anual, su.plan, su.fundador, su.descuento_padrino, su.pagado_hasta is null and su.prueba_hasta is not null
  from public.suscripciones su
  join public.clubes c on c.id = su.club_id and c.activo
  where su.plan <> 'gratis' and coalesce(su.importe_anual, 1) > 0
    and private.vencimiento(su.club_id) between private.hoy() - 40 and private.hoy() + 31
$$;
revoke all on function public.planes_para_recordar() from public, anon, authenticated;
grant execute on function public.planes_para_recordar() to service_role;

-- Inscripciones: al crear (o copiar) una salida sin plan, se crea sin inscripción en vez de fallar.
create or replace function private.inscripcion_con_plan()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.inscripcion and not private.club_de_pago(new.club_id) then
    if tg_op = 'INSERT' then
      new.inscripcion := false;
    elsif not old.inscripcion then
      perform private.exigir_de_pago(new.club_id, 'Abrir inscripciones');
    end if;
  end if;
  return new;
end
$$;

-- ---------------------------------------------------------------------------------------------------------------------
-- Cómo se cobra
-- ---------------------------------------------------------------------------------------------------------------------
create table public.cobro (
  id boolean primary key default true check (id),
  bizum text check (bizum ~ '^\+?[0-9 ]{9,16}$'),
  revolut text check (revolut ~ '^https://revolut\.me/[A-Za-z0-9_.-]+/?$'),
  cambiado_en timestamptz not null default now()
);
comment on table public.cobro is 'Una sola fila: a qué Bizum (y WhatsApp) y a qué enlace de Revolut se paga Jauría. Lo pone la administración.';
insert into public.cobro (id) values (true);
alter table public.cobro enable row level security;
revoke all on public.cobro from anon, authenticated;

-- Lo leen quien lleva algún club (para pagar) y la administración.
create function public.datos_de_cobro()
returns table (bizum text, revolut text)
language sql stable security definer set search_path = '' as $$
  select c.bizum, c.revolut from public.cobro c
  where (select auth.role()) = 'service_role' or private.es_admin() or cardinality(private.clubes_con('club.administrar')) > 0
$$;
revoke all on function public.datos_de_cobro() from public, anon;
grant execute on function public.datos_de_cobro() to authenticated, service_role;

create function public.admin_guardar_cobro(p_bizum text, p_revolut text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_bizum text := nullif(regexp_replace(coalesce(p_bizum, ''), '[^0-9+]', '', 'g'), '');
  v_revolut text := nullif(btrim(coalesce(p_revolut, '')), '');
begin
  if (v_bizum is not null and v_bizum !~ '^\+?[0-9]{9,15}$')
     or (v_revolut is not null and v_revolut !~ '^https://revolut\.me/[A-Za-z0-9_.-]+/?$') then
    raise exception 'Revisa los datos: el Bizum es un teléfono y el de Revolut empieza por https://revolut.me/' using hint = 'JAU139';
  end if;
  update public.cobro set bizum = v_bizum, revolut = v_revolut, cambiado_en = now() where id;
  perform private.anotar(v_yo, 'datos de cobro', jsonb_build_object('bizum', v_bizum is not null, 'revolut', v_revolut is not null));
end
$$;
revoke all on function public.admin_guardar_cobro(text, text) from public, anon;
grant execute on function public.admin_guardar_cobro(text, text) to authenticated;
