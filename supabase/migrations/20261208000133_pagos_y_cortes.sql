-- Jauría · pagos, recordatorios y cortes automáticos (8/12/2026; el dueño: «que todo se gestione de manera automática con
-- los cortes de servicio, emails de recordatorio…», y el padrino con un 50 %).
--
-- Cómo va:
--   · Cada club tiene un vencimiento: `suscripciones.pagado_hasta` (sin pagar nunca, el 30/04/2027, fin del año gratis).
--   · Estado del plan (`private.estado_del_plan`): 'anio_gratis' (hasta el 30/04/2027), 'gratis' (plan gratis),
--     'al_dia', 'por_vencer' (vence en 30 días o menos), 'en_margen' (vencido hace 30 días o menos) y 'cortado'.
--   · `private.club_de_pago`: verdadero salvo en 'gratis' y 'cortado'. Lo de pago (lib/planes.ts, CON_PLAN) mira esto
--     en la base de datos: pasar de 15 personas, la ubicación en directo, los pases de la app (ubicación y radio), abrir
--     inscripciones y crear cuotas, encuestas, documentos y descuentos. Nada se borra: al pagar vuelve todo.
--   · `pagos`: el registro de lo cobrado. Lo apunta la administración (`admin_apuntar_pago`), que alarga el plan un
--     año desde el vencimiento (o desde el día del pago si ya estaba cortado).
--   · «Ya hemos pagado» (`avisar_de_pago`): quien lleva el club lo dice desde «Plan del club» y a la administración le
--     llega al momento; al apuntar el pago se borra el aviso.
--   · Padrino: un club nuevo que llega con el enlace de otro (`peticiones_alta.padrino`, el slug) queda apadrinado
--     (`suscripciones.padrino_id`). Cuando el nuevo paga su primer año, el padrino gana un descuento para su siguiente
--     pago: la mitad de su precio, pero nunca más de lo que ha pagado el nuevo (así nunca se pierde dinero). No se
--     acumulan: se queda el mayor. Se gasta al apuntar su siguiente pago.
--   · Pago adelantado: el primer pago hecho antes del 1/05/2027 cubre 13 meses (hasta el 31/05/2028).
--   · Los recordatorios por correo los manda la tarea de cada día (`lib/correo/avisos.ts`, `recordatoriosDePago`).
--
-- Error nuevo: JAU137  Esto va con un plan de pago (el club o grupo no lo tiene al día).
--              JAU138  El pago no es válido.

-- Hoy, en hora peninsular. Las pruebas pueden fingir otro día con `set local jauria.hoy = '2027-06-01'` (desde la API
-- no se puede poner esa variable).
create function private.hoy()
returns date language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('jauria.hoy', true), '')::date, (now() at time zone 'Europe/Madrid')::date)
$$;

alter table public.suscripciones
  add column padrino_id uuid references public.clubes (id) on delete set null,
  add column descuento_padrino numeric(8, 2) check (descuento_padrino is null or descuento_padrino between 0 and 100000),
  add column pago_avisado_en timestamptz,
  add column pago_avisado_por uuid references public.perfiles (id) on delete set null,
  add column pago_avisado_metodo text check (pago_avisado_metodo in ('bizum', 'revolut', 'transferencia', 'otro'));
create index suscripciones_padrino_idx on public.suscripciones (padrino_id);
create index suscripciones_pago_avisado_por_idx on public.suscripciones (pago_avisado_por);

alter table public.peticiones_alta add column padrino text check (padrino ~ '^[a-z0-9-]{1,60}$');

create function private.estado_del_plan(p_club uuid)
returns text language sql stable security definer set search_path = '' as $$
  with s as (
    select su.plan, su.importe_anual, coalesce(su.pagado_hasta, date '2027-04-30') as vence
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

create function private.club_de_pago(p_club uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.estado_del_plan(p_club) not in ('gratis', 'cortado')
$$;

create function private.exigir_de_pago(p_club uuid, p_que text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.club_de_pago(p_club) then
    raise exception '% va con un plan de pago de Jauría. Quien lo lleva lo tiene en «Plan»: al pagar vuelve todo como estaba.', p_que
      using hint = 'JAU137';
  end if;
end
$$;

-- Para la pantalla: el estado y el vencimiento de un club (quien lo administra o Jauría).
create function public.estado_de_mi_plan(p_club uuid)
returns table (estado text, vence date, corte date, descuento numeric, padrino text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.puede('club.administrar', p_club) or private.es_admin()) then
    return;
  end if;
  return query
    select private.estado_del_plan(p_club), coalesce(su.pagado_hasta, date '2027-04-30'),
           coalesce(su.pagado_hasta, date '2027-04-30') + 30, su.descuento_padrino, p.nombre
    from public.suscripciones su left join public.clubes p on p.id = su.padrino_id
    where su.club_id = p_club;
end
$$;
revoke all on function public.estado_de_mi_plan(uuid) from public, anon;
grant execute on function public.estado_de_mi_plan(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- Registro de pagos
-- ---------------------------------------------------------------------------------------------------------------------
create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  importe numeric(8, 2) not null check (importe between 0 and 100000),
  metodo text not null check (metodo in ('bizum', 'revolut', 'transferencia', 'otro')),
  pagado_el date not null,
  cubre_hasta date not null,
  descuento_padrino numeric(8, 2) check (descuento_padrino is null or descuento_padrino between 0 and 100000),
  nota text check (length(nota) <= 300),
  apuntado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now()
);
comment on table public.pagos is 'Lo que ha pagado cada club a Jauría. Lo apunta la administración; lo ve quien administra el club.';
create index pagos_club_idx on public.pagos (club_id, pagado_el desc);
create index pagos_apuntado_por_idx on public.pagos (apuntado_por);
alter table public.pagos enable row level security;
grant select on public.pagos to authenticated;
create policy "lo ve quien administra el club o Jauría" on public.pagos for select to authenticated
  using (club_id = any ((select private.clubes_con('club.administrar'))::uuid[]) or (select private.es_admin()));

create function public.admin_apuntar_pago(p_club uuid, p_importe numeric, p_metodo text, p_pagado_el date, p_nota text default null)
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
  -- Se alarga desde el vencimiento; si ya estaba cortado (más de 30 días vencido), desde el día del pago.
  v_base := coalesce(v_s.pagado_hasta, date '2027-04-30');
  if v_base + 30 < p_pagado_el then
    v_base := p_pagado_el;
  end if;
  v_primero := not exists (select 1 from public.pagos where club_id = p_club and importe > 0);
  v_hasta := (v_base + interval '1 year')::date;
  -- Pago adelantado (decidido el 8/12/2026): el primer pago hecho antes del 1 de mayo de 2027 cubre 13 meses, hasta el
  -- 31 de mayo de 2028. Adelanta el dinero que paga los gastos del primer tercio del año.
  if v_primero and p_importe > 0 and p_pagado_el < date '2027-05-01' and v_base = date '2027-04-30' then
    v_hasta := date '2028-05-31';
  end if;

  insert into public.pagos (club_id, importe, metodo, pagado_el, cubre_hasta, descuento_padrino, nota, apuntado_por)
  values (p_club, p_importe, p_metodo, p_pagado_el, v_hasta, v_s.descuento_padrino, nullif(btrim(p_nota), ''), v_yo);

  update public.suscripciones
     set pagado_hasta = v_hasta, descuento_padrino = null,
         pago_avisado_en = null, pago_avisado_por = null, pago_avisado_metodo = null, cambiada_en = now()
   where club_id = p_club;

  -- El padrino: su primer pago de verdad le da al club que lo trajo un descuento (no se acumulan: el mayor).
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
revoke all on function public.admin_apuntar_pago(uuid, numeric, text, date, text) from public, anon;
grant execute on function public.admin_apuntar_pago(uuid, numeric, text, date, text) to authenticated;

-- Por si se apuntó mal: se borra y el vencimiento vuelve al del último pago que quede.
create function public.admin_borrar_pago(p_pago uuid)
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
     set pagado_hasta = (select max(cubre_hasta) from public.pagos where club_id = v_club), cambiada_en = now()
   where club_id = v_club;
  perform private.anotar(v_yo, 'pago borrado', jsonb_build_object('club', v_club, 'pago', p_pago));
end
$$;
revoke all on function public.admin_borrar_pago(uuid) from public, anon;
grant execute on function public.admin_borrar_pago(uuid) to authenticated;

-- «Ya hemos pagado»: lo dice quien administra el club. Devuelve el nombre del club para el correo a la administración.
create function public.avisar_de_pago(p_club uuid, p_metodo text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_nombre text;
begin
  if not private.puede('club.administrar', p_club) then
    raise exception 'Solo quien lleva el club puede avisar del pago.' using hint = 'JAU138';
  end if;
  if p_metodo is null or p_metodo not in ('bizum', 'revolut', 'transferencia', 'otro') then
    raise exception 'Dinos cómo habéis pagado.' using hint = 'JAU138';
  end if;
  update public.suscripciones
     set pago_avisado_en = now(), pago_avisado_por = (select auth.uid()), pago_avisado_metodo = p_metodo
   where club_id = p_club
     and (pago_avisado_en is null or pago_avisado_en < now() - interval '1 hour');
  select nombre into v_nombre from public.clubes where id = p_club;
  return v_nombre;
end
$$;
revoke all on function public.avisar_de_pago(uuid, text) from public, anon;
grant execute on function public.avisar_de_pago(uuid, text) to authenticated;

-- El padrino, al dar de alta un club desde una petición que llegó con el enlace de otro club.
create function public.admin_poner_padrino(p_club uuid, p_padrino_slug text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_padrino uuid;
begin
  select id into v_padrino from public.clubes where slug = p_padrino_slug and activo;
  if v_padrino is null or v_padrino = p_club then
    return;
  end if;
  update public.suscripciones set padrino_id = v_padrino, cambiada_en = now() where club_id = p_club and padrino_id is null;
  perform private.anotar(v_yo, 'padrino', jsonb_build_object('club', p_club, 'padrino', v_padrino));
end
$$;
revoke all on function public.admin_poner_padrino(uuid, text) from public, anon;
grant execute on function public.admin_poner_padrino(uuid, text) to authenticated;

-- Para la tarea de cada día: los clubes con algo que recordar (solo la clave de servicio).
create function public.planes_para_recordar()
returns table (club_id uuid, estado text, vence date, importe_anual numeric, plan text, fundador boolean, descuento numeric)
language sql stable security definer set search_path = '' as $$
  select su.club_id, private.estado_del_plan(su.club_id), coalesce(su.pagado_hasta, date '2027-04-30'),
         su.importe_anual, su.plan, su.fundador, su.descuento_padrino
  from public.suscripciones su
  join public.clubes c on c.id = su.club_id and c.activo
  where su.plan <> 'gratis' and coalesce(su.importe_anual, 1) > 0
    and coalesce(su.pagado_hasta, date '2027-04-30') between private.hoy() - 40 and private.hoy() + 31
$$;
revoke all on function public.planes_para_recordar() from public, anon, authenticated;
grant execute on function public.planes_para_recordar() to service_role;

-- ---------------------------------------------------------------------------------------------------------------------
-- Los cortes: lo de pago, en la base de datos. Hasta el 30/04/2027 no salta nunca.
-- ---------------------------------------------------------------------------------------------------------------------

-- Más de 15 personas dentro.
create function private.tope_sin_plan()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.activo and (tg_op = 'INSERT' or not old.activo) and not private.club_de_pago(new.club_id)
     and (select count(*) from public.miembros m where m.club_id = new.club_id and m.activo and m.usuario_id <> new.usuario_id) >= 15 then
    raise exception 'Pasar de 15 personas va con un plan de pago de Jauría. Quien lo lleva lo tiene en «Plan»: al pagar vuelve todo como estaba.'
      using hint = 'JAU137';
  end if;
  return new;
end
$$;
create trigger a1_tope_sin_plan before insert or update of activo on public.miembros
  for each row execute function private.tope_sin_plan();

-- Ubicación en directo (en la web y con la app).
create function private.directo_con_plan()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_de_pago(new.club_id, case when tg_table_name = 'pases_de_ubicacion' then 'Usar la app con el móvil bloqueado' else 'La ubicación en directo' end);
  return new;
end
$$;
create trigger a1_directo_con_plan before insert on public.ubicaciones
  for each row execute function private.directo_con_plan();
create trigger a1_directo_con_plan before insert on private.pases_de_ubicacion
  for each row execute function private.directo_con_plan();

-- Abrir inscripciones en una salida.
create function private.inscripcion_con_plan()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.inscripcion and (tg_op = 'INSERT' or not old.inscripcion) then
    perform private.exigir_de_pago(new.club_id, 'Abrir inscripciones');
  end if;
  return new;
end
$$;
create trigger a1_inscripcion_con_plan before insert or update of inscripcion on public.salidas
  for each row execute function private.inscripcion_con_plan();

-- Cuotas, encuestas, documentos y descuentos nuevos (lo que hay se sigue viendo).
create function private.junta_con_plan()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_de_pago(new.club_id, case tg_table_name
    when 'cuotas' then 'Crear cuotas'
    when 'cuota_pagos' then 'Apuntar cuotas'
    when 'encuestas' then 'Crear encuestas'
    when 'documentos' then 'Subir documentos'
    when 'comercios' then 'Añadir descuentos'
    else 'Esto' end);
  return new;
end
$$;
create trigger a1_con_plan before insert on public.cuotas for each row execute function private.junta_con_plan();
create trigger a1_con_plan before insert on public.cuota_pagos for each row execute function private.junta_con_plan();
create trigger a1_con_plan before insert on public.encuestas for each row execute function private.junta_con_plan();
create trigger a1_con_plan before insert on public.documentos for each row execute function private.junta_con_plan();
create trigger a1_con_plan before insert on public.comercios for each row execute function private.junta_con_plan();

-- La web pública completa (la página la pide sin sesión): si el club la tiene.
create function public.web_completa(p_club uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.club_de_pago(p_club)
$$;
grant execute on function public.web_completa(uuid) to anon, authenticated;
