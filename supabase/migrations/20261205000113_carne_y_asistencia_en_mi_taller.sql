-- Mi taller: el carné de conducir y el teléfono de asistencia en carretera del seguro (5/12/2026, del compendio de
-- los estudios de lo que necesitan los moteros, docs/estudio-moteros/compendio.md, puntos 1 y 4).
--   · El carné es de la persona, no de una moto: una fecha de tipo «carne» sin moto, una por persona. Avisa igual
--     que la ITV (en el inicio y por correo un mes y una semana antes).
--   · El seguro puede llevar el teléfono de asistencia en carretera: sale en «Tengo un problema en ruta».
-- Sigue privado del todo: solo su dueño, como en la migración 68.

alter table public.taller_fechas alter column moto_id drop not null;
alter table public.taller_fechas drop constraint taller_fechas_tipo_check;
alter table public.taller_fechas add constraint taller_fechas_tipo_check
  check (tipo in ('itv', 'seguro', 'revision', 'impuesto', 'otro', 'carne'));
-- El carné va sin moto y sin km; todo lo demás, con moto.
alter table public.taller_fechas add constraint taller_fechas_carne_sin_moto
  check ((tipo = 'carne') = (moto_id is null) and (tipo <> 'carne' or (vence_km is null and cada_km is null)));
create unique index taller_fechas_un_carne on public.taller_fechas (usuario_id) where tipo = 'carne';

alter table public.taller_fechas add column telefono text;
alter table public.taller_fechas add constraint taller_fechas_telefono_check
  check (telefono is null or (tipo = 'seguro' and telefono ~ '^\+?[0-9 ]{3,20}$'));
comment on column public.taller_fechas.telefono is 'Solo en el seguro: el teléfono de asistencia en carretera.';
grant insert (telefono), update (telefono) on public.taller_fechas to authenticated;

-- Las reglas de la migración 68, con el carné: sin moto, es de quien lo apunta.
create or replace function private.taller_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_dueno uuid;
  v_cuantos int;
begin
  if tg_op = 'UPDATE' then
    if new.moto_id is distinct from old.moto_id or new.usuario_id <> old.usuario_id then
      raise exception 'Un apunte del taller no cambia de moto.' using hint = 'JAU010';
    end if;
    return new;
  end if;
  if tg_table_name = 'taller_fechas' and new.moto_id is null then
    v_dueno := coalesce((select auth.uid()), new.usuario_id);
    if v_dueno is null then
      raise exception 'Esa moto no es tuya.' using hint = 'JAU038';
    end if;
    new.usuario_id := v_dueno;
    new.creado_en := now();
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
