-- Dos huecos que vio Toni Trampas el 9/12 (arreglados aquí):
--   · `web_completa` contestaba también sobre un club privado a quien no es de él (si tenía plan o no). Ahora, de un
--     club privado solo contesta a su gente y a la administración; a los demás, nada.
--   · Padrino: un presidente podía traer un club suyo con su propio enlace y quitarse la mitad del plan. El descuento
--     ya no se da si quien lleva el club nuevo (presidente o junta) también lleva el padrino.

create or replace function public.web_completa(p_club uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.club_de_pago(c.id)
  from public.clubes c
  where c.id = p_club
    and (not c.privado
         or private.es_admin()
         or exists (select 1 from public.miembros m where m.club_id = c.id and m.usuario_id = (select auth.uid()) and m.activo))
$$;

-- ¿Comparten quien los lleva? (presidente o junta activos en los dos).
create function private.misma_gente(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.miembros a join public.miembros b on b.usuario_id = a.usuario_id
    where a.club_id = p_a and b.club_id = p_b and a.activo and b.activo
      and a.rol in ('presidente', 'junta') and b.rol in ('presidente', 'junta')
  )
$$;
revoke all on function private.misma_gente(uuid, uuid) from public, anon, authenticated;

create or replace function public.admin_apuntar_pago(p_club uuid, p_importe numeric, p_metodo text, p_pagado_el date, p_nota text default null,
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

  if v_primero and p_importe > 0 and v_s.padrino_id is not null and v_s.padrino_id <> p_club
     and not private.misma_gente(p_club, v_s.padrino_id) then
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
