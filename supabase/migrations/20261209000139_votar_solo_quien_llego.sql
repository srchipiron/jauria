-- Migración 139: en una salida que hay que abrir en el punto de encuentro, durante la primera hora (hasta que la base
-- de datos pasa lista sola), la moto del día solo la votan, y solo se puede votar a, quienes han llegado. Antes valía
-- con estar apuntado, y luego el voto no contaba: confundía. Los puntos ya se corregían solos al pasar la lista.

create or replace function private.votos_moto_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null then
    return new;
  end if;
  new.club_id := v_salida.club_id;
  new.votado_en := now();
  if tg_op = 'UPDATE' and (new.salida_id <> old.salida_id or new.votante_id <> old.votante_id) then
    raise exception 'Un voto no se pasa a otra salida ni a otra persona.' using hint = 'JAU010';
  end if;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha > now() then
    raise exception 'La moto del día se vota cuando la salida ya ha empezado.' using hint = 'JAU070';
  end if;
  if v_salida.fecha < now() - interval '14 days' and (select auth.uid()) is not null then
    raise exception 'La moto del día se vota en las dos semanas siguientes a la salida.' using hint = 'JAU078';
  end if;
  -- En una salida que hay que abrir, mientras la lista no se ha pasado sola (la primera hora), «fue» es haber llegado.
  if new.elegido_id = new.votante_id
     or not exists (select 1 from public.asistencias a
                     where a.salida_id = new.salida_id and a.usuario_id = new.votante_id and a.fue is not false
                       and (a.fue or not v_salida.abrir_obligatorio
                            or exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id)))
     or not exists (select 1 from public.asistencias a
                     where a.salida_id = new.salida_id and a.usuario_id = new.elegido_id and a.fue is not false
                       and (a.fue or not v_salida.abrir_obligatorio
                            or exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id)))) then
    raise exception 'La moto del día se vota entre quienes fueron a la salida, y no vale votarse a uno mismo.' using hint = 'JAU073';
  end if;
  return new;
end
$$;
