-- Jauría · «Mi taller» (28/11/2026, propuesto al dueño y aprobado: «haz lo más apropiado»).
-- Por cada moto de su garaje, cada persona lleva:
--   · un cuaderno de mantenimiento (qué se hizo, cuándo, con cuántos km, dónde y lo que costó), y
--   · las fechas que vencen (ITV, seguro, revisión, impuesto…), para que la app avise antes.
-- Es privado del todo: solo lo ve y lo toca su dueño. Ni la junta ni la administración de Jauría.
-- Los papeles (póliza, permiso de circulación) no entran todavía: hace falta un almacén privado.
-- Errores nuevos (HINT): JAU038 (la moto no es tuya, o demasiados apuntes o fechas).

create table public.taller_apuntes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  moto_id uuid not null references public.motos (id) on delete cascade,
  fecha date not null,
  clase text not null default 'otro' check (clase in ('aceite', 'ruedas', 'frenos', 'transmision', 'revision', 'itv', 'bateria', 'otro')),
  que text not null check (char_length(que) between 1 and 160),
  km int check (km between 0 and 2000000),
  taller text check (taller is null or char_length(taller) between 1 and 120),
  coste numeric(9, 2) check (coste between 0 and 100000),
  nota text check (nota is null or char_length(nota) between 1 and 500),
  creado_en timestamptz not null default now()
);
comment on table public.taller_apuntes is 'Mi taller: cuaderno de mantenimiento de cada moto. Solo de su dueño.';
create index taller_apuntes_moto_idx on public.taller_apuntes (moto_id, fecha desc);
create index taller_apuntes_usuario_idx on public.taller_apuntes (usuario_id);

create table public.taller_fechas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  moto_id uuid not null references public.motos (id) on delete cascade,
  tipo text not null check (tipo in ('itv', 'seguro', 'revision', 'impuesto', 'otro')),
  titulo text check (titulo is null or char_length(titulo) between 1 and 80),
  vence date not null,
  nota text check (nota is null or char_length(nota) between 1 and 300),
  creado_en timestamptz not null default now()
);
comment on table public.taller_fechas is 'Mi taller: fechas que vencen de cada moto (ITV, seguro…). Solo de su dueño.';
create index taller_fechas_moto_idx on public.taller_fechas (moto_id);
create index taller_fechas_usuario_idx on public.taller_fechas (usuario_id, vence);

-- La moto tiene que ser de quien apunta, no cambia de moto, y hay un tope por moto.
create function private.taller_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_dueno uuid;
  v_cuantos int;
begin
  if tg_op = 'UPDATE' then
    if new.moto_id <> old.moto_id or new.usuario_id <> old.usuario_id then
      raise exception 'Un apunte del taller no cambia de moto.' using hint = 'JAU010';
    end if;
    return new;
  end if;
  select m.usuario_id into v_dueno from public.motos m where m.id = new.moto_id;
  if v_dueno is null or ((select auth.uid()) is not null and v_dueno <> (select auth.uid())) then
    raise exception 'Esa moto no es tuya.' using hint = 'JAU038';
  end if;
  new.usuario_id := v_dueno;
  new.creado_en := now();
  if tg_table_name = 'taller_apuntes' then
    select count(*) into v_cuantos from public.taller_apuntes a where a.moto_id = new.moto_id;
    if v_cuantos >= 300 then
      raise exception 'Como mucho 300 apuntes por moto. Borra alguno antiguo para añadir otro.' using hint = 'JAU038';
    end if;
  else
    select count(*) into v_cuantos from public.taller_fechas f where f.moto_id = new.moto_id;
    if v_cuantos >= 20 then
      raise exception 'Como mucho 20 fechas por moto. Quita alguna que ya haya pasado.' using hint = 'JAU038';
    end if;
  end if;
  return new;
end
$$;
create trigger a_reglas before insert or update on public.taller_apuntes for each row execute function private.taller_reglas();
create trigger a_reglas before insert or update on public.taller_fechas for each row execute function private.taller_reglas();

-- Solo su dueño. Nadie más: ni compañeros, ni junta, ni administración.
alter table public.taller_apuntes enable row level security;
alter table public.taller_fechas enable row level security;
create policy "solo mío" on public.taller_apuntes for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "solo mío" on public.taller_fechas for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

revoke all on public.taller_apuntes, public.taller_fechas from anon, authenticated;
grant select, delete on public.taller_apuntes, public.taller_fechas to authenticated;
grant insert (moto_id, fecha, clase, que, km, taller, coste, nota) on public.taller_apuntes to authenticated;
grant update (fecha, clase, que, km, taller, coste, nota) on public.taller_apuntes to authenticated;
grant insert (moto_id, tipo, titulo, vence, nota) on public.taller_fechas to authenticated;
grant update (tipo, titulo, vence, nota) on public.taller_fechas to authenticated;
grant all on public.taller_apuntes, public.taller_fechas to service_role;
