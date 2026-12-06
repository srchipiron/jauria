-- Migración 116: las cuentas del club (ingresos, gastos y justificantes).
--
-- La junta (quien gestiona socios) apunta lo que entra y lo que sale, con la foto del ticket o la factura en PDF. Lo
-- cobrado de cuotas y de inscripciones entra solo: una fila por cuota y otra por salida, que la base de datos rehace
-- cada vez que se marca o se desmarca un pago. Así no se apunta nada dos veces ni se descuadra.
--
-- `movimientos`:
--   · `origen` 'a_mano' (lo apunta la junta), 'cuota' u 'inscripciones' (las pone la base de datos, con `origen_id`
--     la cuota o la salida). Las automáticas no se cambian ni se borran a mano.
--   · `categoria` 'caja' es el dinero que ya había al empezar: cuenta para el saldo, no como ingreso del año.
--   · El justificante va al almacén (R2) con un nombre al azar dentro de la carpeta del club (`<club>/j.…`). Su ruta no
--     la lee nadie desde fuera: se descarga por la app (`/c/<club>/cuentas/<id>`), que antes pregunta aquí.
--   · Si alguien borra su cuenta, lo que pagó sigue en las cuentas (el dinero entró). La limpieza de las inscripciones
--     de hace más de 6 meses (migración 46) tampoco las toca.
--
-- Errores nuevos:
--   JAU121  Los cobros de cuotas e inscripciones se apuntan solos: no se cambian a mano.
--   JAU122  El justificante tiene que estar en la carpeta de este club.
--   JAU123  Como mucho 3.000 apuntes al año por club.

create table public.movimientos (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  tipo text not null check (tipo in ('ingreso', 'gasto')),
  fecha date not null default (now() at time zone 'Europe/Madrid')::date,
  concepto text not null check (length(btrim(concepto)) between 1 and 120),
  categoria text not null default 'otros' check (categoria in (
    'caja', 'cuotas', 'inscripciones', 'patrocinios', 'ventas', 'subvenciones',
    'comidas', 'seguro', 'material', 'trofeos', 'alojamiento', 'viajes', 'banco', 'otros')),
  importe numeric(10, 2) not null check (importe > 0 and importe <= 1000000),
  origen text not null default 'a_mano' check (origen in ('a_mano', 'cuota', 'inscripciones')),
  origen_id uuid,
  justificante_ruta text unique,
  justificante_tipo text check (justificante_tipo is null or justificante_tipo in ('application/pdf', 'image/jpeg', 'image/png')),
  justificante_bytes integer check (justificante_bytes is null or justificante_bytes between 1 and 4194304),
  anotado_por uuid references public.perfiles (id) on delete set null default auth.uid(),
  anotado_en timestamptz not null default now(),
  check ((origen = 'a_mano') = (origen_id is null)),
  check ((justificante_ruta is null) = (justificante_tipo is null)),
  check (tipo = 'ingreso' or categoria not in ('caja', 'cuotas', 'inscripciones', 'patrocinios', 'ventas', 'subvenciones'))
);
comment on table public.movimientos is 'Cuentas del club: ingresos y gastos. Los de cuotas e inscripciones los pone la base de datos; el justificante solo se descarga por la app.';
create index movimientos_club on public.movimientos (club_id, fecha desc);
create index movimientos_anotado_por on public.movimientos (anotado_por);
create unique index movimientos_automaticos on public.movimientos (origen, origen_id) where origen <> 'a_mano';

-- Reglas: lo automático solo lo toca la base de datos; el justificante, siempre en la carpeta del club.
create function private.movimientos_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(current_setting('jauria.cuentas_solas', true), '') = 'si' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    -- Al borrar el club se va todo.
    if old.origen <> 'a_mano' and exists (select 1 from public.clubes c where c.id = old.club_id) then
      raise exception 'Los cobros de cuotas e inscripciones se apuntan solos: se cambian desmarcando el pago.' using hint = 'JAU121';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    if old.origen <> 'a_mano' then
      raise exception 'Los cobros de cuotas e inscripciones se apuntan solos: se cambian desmarcando el pago.' using hint = 'JAU121';
    end if;
    if new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    new.origen := old.origen;
    new.origen_id := old.origen_id;
    new.anotado_por := old.anotado_por;
    new.anotado_en := old.anotado_en;
  else
    if new.origen <> 'a_mano' then
      raise exception 'Los cobros de cuotas e inscripciones se apuntan solos: se cambian desmarcando el pago.' using hint = 'JAU121';
    end if;
    new.anotado_por := (select auth.uid());
    new.anotado_en := now();
    if (select count(*) from public.movimientos m
        where m.club_id = new.club_id and m.fecha >= date_trunc('year', new.fecha)::date
          and m.fecha < (date_trunc('year', new.fecha) + interval '1 year')::date) >= 3000 then
      raise exception 'Como mucho 3.000 apuntes al año por club.' using hint = 'JAU123';
    end if;
  end if;
  if new.justificante_ruta is not null and new.justificante_ruta not like new.club_id::text || '/j.%' then
    raise exception 'El justificante tiene que estar en la carpeta de este club.' using hint = 'JAU122';
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert or update or delete on public.movimientos
  for each row execute function private.movimientos_reglas();
create trigger zz_registro_admin after insert or update or delete on public.movimientos
  for each row execute function private.anotar_admin_en_club('apunte de las cuentas', 'socios.gestionar');

alter table public.movimientos enable row level security;
revoke all on public.movimientos from anon, authenticated;
grant select (id, club_id, tipo, fecha, concepto, categoria, importe, origen, origen_id, justificante_tipo, justificante_bytes,
              anotado_por, anotado_en)
  on public.movimientos to authenticated;
grant insert, update, delete on public.movimientos to authenticated;
create policy "las ve la junta" on public.movimientos for select to authenticated
  using (private.puede('socios.gestionar', club_id));
create policy "las lleva la junta" on public.movimientos for all to authenticated
  using (private.puede('socios.gestionar', club_id)) with check (private.puede('socios.gestionar', club_id));

-- Dónde está el justificante: solo para la app (que antes ha comprobado con la sesión de quien lo pide) y para quitar
-- el apunte o el justificante. Devuelve la ruta para borrar el fichero.
create function public.quitar_movimiento(p_movimiento uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_m public.movimientos;
begin
  select * into v_m from public.movimientos m where m.id = p_movimiento;
  if v_m.id is null or not private.puede('socios.gestionar', v_m.club_id) then
    return null;
  end if;
  delete from public.movimientos m where m.id = p_movimiento;
  return coalesce(v_m.justificante_ruta, '');
end
$$;
revoke execute on function public.quitar_movimiento(uuid) from public, anon;
grant execute on function public.quitar_movimiento(uuid) to authenticated;

create function public.quitar_justificante(p_movimiento uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_m public.movimientos;
begin
  select * into v_m from public.movimientos m where m.id = p_movimiento;
  if v_m.id is null or not private.puede('socios.gestionar', v_m.club_id) then
    return null;
  end if;
  update public.movimientos m set justificante_ruta = null, justificante_tipo = null, justificante_bytes = null
  where m.id = p_movimiento;
  return coalesce(v_m.justificante_ruta, '');
end
$$;
revoke execute on function public.quitar_justificante(uuid) from public, anon;
grant execute on function public.quitar_justificante(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------- Lo que entra solo

-- Una fila por cuota: lo cobrado hasta ahora (pagos × importe), con la fecha del último pago.
create function private.cuenta_de_cuota(p_cuota uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c public.cuotas;
  v_n int;
  v_ultimo timestamptz;
begin
  perform set_config('jauria.cuentas_solas', 'si', true);
  select * into v_c from public.cuotas c where c.id = p_cuota;
  select count(*), max(p.pagada_en) into v_n, v_ultimo from public.cuota_pagos p where p.cuota_id = p_cuota;
  if v_c.id is null or v_n = 0 or v_c.importe = 0 then
    delete from public.movimientos m where m.origen = 'cuota' and m.origen_id = p_cuota;
  else
    insert into public.movimientos (club_id, tipo, fecha, concepto, categoria, importe, origen, origen_id, anotado_por)
    values (v_c.club_id, 'ingreso', (v_ultimo at time zone 'Europe/Madrid')::date,
            left(v_c.nombre, 100) || ' · ' || v_n || case when v_n = 1 then ' pago' else ' pagos' end,
            'cuotas', least(v_n * v_c.importe, 1000000), 'cuota', p_cuota, null)
    on conflict (origen, origen_id) where origen <> 'a_mano'
    do update set fecha = excluded.fecha, concepto = excluded.concepto, importe = excluded.importe;
  end if;
  perform set_config('jauria.cuentas_solas', '', true);
end
$$;
revoke execute on function private.cuenta_de_cuota(uuid) from public, anon, authenticated;

-- Una fila por salida con inscripción de pago: personas pagadas (con sus acompañantes) × precio.
create function private.cuenta_de_inscripciones(p_salida uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_s public.salidas;
  v_personas int;
  v_ultimo timestamptz;
begin
  select * into v_s from public.salidas s where s.id = p_salida;
  -- Pasados 6 meses las inscripciones se borran solas: lo apuntado se queda como estaba.
  if v_s.id is not null and v_s.fecha < now() - interval '6 months' then
    return;
  end if;
  perform set_config('jauria.cuentas_solas', 'si', true);
  select coalesce(sum(1 + i.acompanantes), 0), max(i.pagada_en) into v_personas, v_ultimo
  from public.inscripciones i where i.salida_id = p_salida and i.pagada;
  if v_s.id is null or v_personas = 0 or coalesce(v_s.inscripcion_precio, 0) = 0 then
    delete from public.movimientos m where m.origen = 'inscripciones' and m.origen_id = p_salida;
  else
    insert into public.movimientos (club_id, tipo, fecha, concepto, categoria, importe, origen, origen_id, anotado_por)
    values (v_s.club_id, 'ingreso', (coalesce(v_ultimo, now()) at time zone 'Europe/Madrid')::date,
            'Inscripciones: ' || left(v_s.titulo, 80) || ' · ' || v_personas || case when v_personas = 1 then ' persona' else ' personas' end,
            'inscripciones', least(v_personas * v_s.inscripcion_precio, 1000000), 'inscripciones', p_salida, null)
    on conflict (origen, origen_id) where origen <> 'a_mano'
    do update set fecha = excluded.fecha, concepto = excluded.concepto, importe = excluded.importe;
  end if;
  perform set_config('jauria.cuentas_solas', '', true);
end
$$;
revoke execute on function private.cuenta_de_inscripciones(uuid) from public, anon, authenticated;

create function private.cuentas_por_cambio()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'cuota_pagos' then
    -- Quien borra su cuenta se lleva su pago de la lista, no de la caja.
    if tg_op = 'DELETE' and not exists (select 1 from public.perfiles p where p.id = old.usuario_id) then
      return null;
    end if;
    perform private.cuenta_de_cuota(coalesce(new.cuota_id, old.cuota_id));
  elsif tg_table_name = 'cuotas' then
    perform private.cuenta_de_cuota(coalesce(new.id, old.id));
  elsif tg_table_name = 'inscripciones' then
    if tg_op = 'DELETE' and old.usuario_id is not null and not exists (select 1 from public.perfiles p where p.id = old.usuario_id) then
      return null;
    end if;
    perform private.cuenta_de_inscripciones(coalesce(new.salida_id, old.salida_id));
  elsif tg_table_name = 'salidas' then
    perform private.cuenta_de_inscripciones(coalesce(new.id, old.id));
  end if;
  return null;
end
$$;
revoke execute on function private.cuentas_por_cambio() from public, anon, authenticated;

create trigger zz_cuentas after insert or delete on public.cuota_pagos
  for each row execute function private.cuentas_por_cambio();
create trigger zz_cuentas after update of nombre, importe or delete on public.cuotas
  for each row execute function private.cuentas_por_cambio();
create trigger zz_cuentas after insert or update of pagada, acompanantes or delete on public.inscripciones
  for each row execute function private.cuentas_por_cambio();
create trigger zz_cuentas after update of titulo, inscripcion_precio or delete on public.salidas
  for each row execute function private.cuentas_por_cambio();

-- Lo cobrado hasta hoy entra ya en las cuentas.
select private.cuenta_de_cuota(c.id) from public.cuotas c where exists (select 1 from public.cuota_pagos p where p.cuota_id = c.id);
select private.cuenta_de_inscripciones(s.id) from public.salidas s
where exists (select 1 from public.inscripciones i where i.salida_id = s.id and i.pagada);
