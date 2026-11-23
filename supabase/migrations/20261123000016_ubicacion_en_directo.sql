-- Jauría · ubicación en directo durante una salida.
--
-- Quien va a una salida puede, si quiere, compartir por dónde va. Se guarda solo su última posición
-- (una fila por persona y salida), que la app renueva cada minuto mientras la tiene abierta.
--   · Solo comparte quien está apuntado, y solo alrededor de la salida: desde 2 horas antes hasta 14 horas después.
--   · La ven los apuntados a esa salida y quien organiza salidas en el club. Nadie más.
--   · Una posición con más de 3 horas ya no se enseña a nadie. Al dejar de compartir, se borra.
--
-- Errores nuevos:
--   JAU080  La ubicación solo se comparte alrededor de la hora de la salida.
--   JAU081  Solo comparte su ubicación quien está apuntado a la salida.

create table public.ubicaciones (
  salida_id uuid not null references public.salidas (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  actualizada_en timestamptz not null default now(),
  primary key (salida_id, usuario_id)
);
comment on table public.ubicaciones is 'Última posición que cada asistente comparte durante una salida. Dato sensible: ver las reglas de la migración.';

create function private.ubicaciones_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  if tg_op = 'UPDATE' and (new.salida_id <> old.salida_id or new.usuario_id <> old.usuario_id) then
    raise exception 'Una ubicación no se pasa a otra salida ni a otra persona.' using hint = 'JAU010';
  end if;
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null then
    return new;  -- ya protestará la clave ajena
  end if;
  new.club_id := v_salida.club_id;
  new.actualizada_en := now();
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if now() < v_salida.fecha - interval '2 hours' or now() > v_salida.fecha + interval '14 hours' then
    raise exception 'La ubicación solo se comparte el día de la salida: desde 2 horas antes de la hora de quedar.' using hint = 'JAU080';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = new.salida_id and a.usuario_id = new.usuario_id) then
    raise exception 'Solo comparte su ubicación quien está apuntado a la salida.' using hint = 'JAU081';
  end if;
  return new;
end
$$;
create trigger a_reglas before insert or update on public.ubicaciones for each row execute function private.ubicaciones_reglas();

-- ¿Puedo ver por dónde va la gente de esa salida? Si voy yo, o si organizo salidas en ese club.
create function private.veo_ubicaciones_de(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = (select auth.uid()))
      or coalesce((select private.puede('salidas.organizar', s.club_id) from public.salidas s where s.id = p_salida), false)
$$;
grant execute on function private.veo_ubicaciones_de(uuid) to authenticated, service_role;

alter table public.ubicaciones enable row level security;
grant select, insert, update, delete on public.ubicaciones to authenticated;
grant all on public.ubicaciones to service_role;

create policy "la mía, y las recientes de mi salida" on public.ubicaciones for select to authenticated
  using (usuario_id = (select auth.uid())
         or (actualizada_en > now() - interval '3 hours' and private.veo_ubicaciones_de(salida_id)));
create policy "comparto la mía" on public.ubicaciones for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "renuevo la mía" on public.ubicaciones for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "dejo de compartir" on public.ubicaciones for delete to authenticated using (usuario_id = (select auth.uid()));
