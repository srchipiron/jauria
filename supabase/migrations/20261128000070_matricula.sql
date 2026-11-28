-- Jauría · la matrícula de la moto (28/11/2026, pedido por el dueño: «siempre opcional, vigila mucho la privacidad»).
-- La matrícula identifica a una persona, así que no va en `motos` (que ven los compañeros de club) sino aparte:
--   · `motos_reservado`: solo la lee y la escribe su dueño.
--   · Quien organiza las salidas (`salidas.organizar`) ve la de la moto principal de quienes van a una salida suya,
--     con `public.matriculas_de_salida(salida)`: sirve para reservas, aparcamientos, un accidente o una moto perdida.
-- Nadie más: ni el resto de compañeros, ni quien propone una salida sin organizar, ni la web pública.

create table public.motos_reservado (
  moto_id uuid primary key references public.motos (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  matricula text not null check (matricula ~ '^[A-Z0-9]{4,10}$'),
  actualizado_en timestamptz not null default now()
);
comment on table public.motos_reservado is 'Lo reservado de cada moto (la matrícula). Solo su dueño; quien organiza la ve por matriculas_de_salida.';
create index motos_reservado_usuario_idx on public.motos_reservado (usuario_id);

create function private.motos_reservado_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_dueno uuid;
begin
  if tg_op = 'UPDATE' and new.moto_id <> old.moto_id then
    raise exception 'La matrícula no cambia de moto.' using hint = 'JAU010';
  end if;
  select m.usuario_id into v_dueno from public.motos m where m.id = new.moto_id;
  if v_dueno is null or ((select auth.uid()) is not null and v_dueno <> (select auth.uid())) then
    raise exception 'Esa moto no es tuya.' using hint = 'JAU038';
  end if;
  new.usuario_id := v_dueno;
  new.actualizado_en := now();
  return new;
end
$$;
create trigger a_reglas before insert or update on public.motos_reservado for each row execute function private.motos_reservado_reglas();

alter table public.motos_reservado enable row level security;
create policy "solo mío" on public.motos_reservado for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
revoke all on public.motos_reservado from anon, authenticated;
grant select, delete on public.motos_reservado to authenticated;
grant insert (moto_id, matricula) on public.motos_reservado to authenticated;
grant update (matricula) on public.motos_reservado to authenticated;
grant all on public.motos_reservado to service_role;

-- Para quien organiza salidas: la matrícula de la moto principal de quienes van a esa salida (solo las que la tienen).
create function public.matriculas_de_salida(p_salida uuid)
returns table (usuario_id uuid, matricula text)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_club uuid;
begin
  select s.club_id into v_club from public.salidas s where s.id = p_salida;
  if v_club is null or not coalesce(private.puede('salidas.organizar', v_club), false) then
    return;
  end if;
  return query
    select a.usuario_id, r.matricula
      from public.asistencias a
      join public.miembros mi on mi.club_id = v_club and mi.usuario_id = a.usuario_id and mi.activo
      join public.motos mo on mo.usuario_id = a.usuario_id and mo.principal
      join public.motos_reservado r on r.moto_id = mo.id
     where a.salida_id = p_salida;
end
$$;
revoke all on function public.matriculas_de_salida(uuid) from public, anon;
grant execute on function public.matriculas_de_salida(uuid) to authenticated;
