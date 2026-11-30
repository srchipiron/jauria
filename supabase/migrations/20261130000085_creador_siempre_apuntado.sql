-- 85: quien crea una salida queda siempre apuntado, aunque la salida sea solo para ciertos tipos de moto.
-- Lo encontró la auditoría del 30/11/2026: una jefa de ruta creaba una salida «solo trail» sin haber dicho el tipo de su
-- moto (o con otra moto); el apunte automático de la migración 81 fallaba en silencio por la regla de tipos (JAU025),
-- ella no quedaba apuntada, no podía marcar «Estoy aquí» (JAU084) y la salida se cancelaba sola.
-- Copia de `private.asistencias_reglas` de la migración 78 con un único cambio: la regla de tipos de moto no se aplica
-- a quien creó la salida.

create or replace function private.asistencias_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_tipo public.tipo_moto;
  v_lista boolean := coalesce(current_setting('jauria.lista', true), '') = 'si';
begin
  if tg_op = 'UPDATE' then
    if new.salida_id <> old.salida_id or new.usuario_id <> old.usuario_id or new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    select * into v_salida from public.salidas s where s.id = old.salida_id for update;
    -- (Quitar de la lista a quien se añadió por error lo hace `quitar_de_la_lista`, con la marca `jauria.lista`.)
    if v_salida.id is not null and v_salida.fecha < now() and (select auth.uid()) is not null and not v_lista then
      raise exception 'La salida ya ha pasado: la lista no se toca.' using hint = 'JAU022';
    end if;
    -- Quien se borra deja de contar como llegado.
    delete from public.llegadas l where l.salida_id = old.salida_id and l.usuario_id = old.usuario_id;
    return old;
  end if;

  select * into v_salida from public.salidas s where s.id = new.salida_id for update;
  if v_salida.id is null then
    return new;
  end if;
  new.club_id := v_salida.club_id;
  -- Al pasar lista se añade a quien vino sin apuntarse: ahí no valen las reglas de apuntarse.
  if v_lista then
    return new;
  end if;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha < now() then
    raise exception 'La salida ya ha pasado.' using hint = 'JAU022';
  end if;
  if v_salida.plazas is not null and v_salida.apuntados >= v_salida.plazas then
    raise exception 'No quedan plazas en esta salida.' using hint = 'JAU020';
  end if;
  -- Quien la crea la abre: va siempre, sea cual sea su moto.
  if cardinality(v_salida.tipos_moto) > 0 and (select auth.uid()) is not null
     and new.usuario_id is distinct from v_salida.creado_por then
    -- Vale cualquiera de sus motos, no solo la principal.
    if not exists (select 1 from public.motos mo where mo.usuario_id = new.usuario_id and mo.tipo is not null) then
      raise exception 'Esta salida es solo para ciertos tipos de moto. Pon el tipo de la tuya en tu perfil.' using hint = 'JAU025';
    end if;
    if not exists (select 1 from public.motos mo where mo.usuario_id = new.usuario_id and mo.tipo = any (v_salida.tipos_moto)) then
      raise exception 'Esta salida es solo para ciertos tipos de moto y ninguna de las tuyas está entre ellos.' using hint = 'JAU025';
    end if;
  end if;
  return new;
end
$$;

-- Las salidas futuras que ya se crearon así: se apunta a quien las creó (si cabe).
insert into public.asistencias (salida_id, usuario_id, club_id)
select s.id, s.creado_por, s.club_id
  from public.salidas s
 where s.abrir_obligatorio and s.estado = 'programada' and s.fecha > now() and s.creado_por is not null
   and (s.plazas is null or s.apuntados < s.plazas)
   and exists (select 1 from public.miembros m where m.club_id = s.club_id and m.usuario_id = s.creado_por and m.activo)
on conflict do nothing;
