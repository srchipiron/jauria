-- Jauría · pasar lista en las salidas.
-- Cuando la salida ya ha empezado, quien organiza marca quién de los apuntados fue de verdad.
-- Mientras no se pase lista, estar apuntado cuenta como haber ido (como hasta ahora).
-- Lo que cambia con la lista: el ranking y la moto del día solo cuentan a quien fue.
--   JAU074  Solo quien organiza salidas pasa lista.
--   JAU075  La lista se pasa cuando la salida ya ha empezado.

alter table public.asistencias add column fue boolean;
comment on column public.asistencias.fue is 'Si fue de verdad. Nulo: no se ha pasado lista (cuenta como que fue). Solo lo pone pasar_lista().';

-- Marca la lista entera de una vez: los de `p_fueron` fueron; el resto de apuntados, no.
-- Devuelve cuántos fueron.
create function public.pasar_lista(p_salida uuid, p_fueron uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_fueron int;
begin
  select * into v_salida from public.salidas s where s.id = p_salida;
  if v_salida.id is null or not private.puede('salidas.organizar', v_salida.club_id) then
    raise exception 'Solo quien organiza salidas pasa lista.' using hint = 'JAU074';
  end if;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha > now() then
    raise exception 'La lista se pasa cuando la salida ya ha empezado.' using hint = 'JAU075';
  end if;

  update public.asistencias a
     set fue = (a.usuario_id = any (coalesce(p_fueron, '{}'::uuid[])))
   where a.salida_id = p_salida;

  select count(*) into v_fueron from public.asistencias a where a.salida_id = p_salida and a.fue;
  return v_fueron;
end
$$;
revoke execute on function public.pasar_lista(uuid, uuid[]) from public, anon;
grant execute on function public.pasar_lista(uuid, uuid[]) to authenticated;

-- Ranking: cuenta a quien fue (o a quien estaba apuntado, si no se pasó lista).
create or replace function public.ranking_de_salidas(p_club uuid, p_anio int default null)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  salidas int, km numeric, puntos int
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo,
         count(*)::int,
         coalesce(sum(s.ruta_km), 0),
         (count(*) * 10 + floor(coalesce(sum(s.ruta_km), 0) / 10))::int
  from public.asistencias a
  join public.salidas s on s.id = a.salida_id
  join public.miembros m on m.club_id = s.club_id and m.usuario_id = a.usuario_id and m.activo
  join public.perfiles p on p.id = a.usuario_id
  where s.club_id = p_club
    and private.puede('privado.ver', p_club)
    and s.estado = 'programada'
    and s.fecha < now()
    and a.fue is not false
    and (p_anio is null or extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio)
  group by p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo
  order by 8 desc, 6 desc, coalesce(p.mote, p.nombre)
$$;

-- Moto del día: votan y se votan quienes fueron.
create or replace function private.votos_moto_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null then
    return new;  -- ya protestará la clave ajena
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
  if new.elegido_id = new.votante_id
     or not exists (select 1 from public.asistencias a
                     where a.salida_id = new.salida_id and a.usuario_id = new.votante_id and a.fue is not false)
     or not exists (select 1 from public.asistencias a
                     where a.salida_id = new.salida_id and a.usuario_id = new.elegido_id and a.fue is not false) then
    raise exception 'La moto del día se vota entre quienes fueron a la salida, y no vale votarse a uno mismo.' using hint = 'JAU073';
  end if;
  return new;
end
$$;

-- Si al pasar lista alguien resulta que no fue, sus votos (dados y recibidos) dejan de valer.
create function private.asistencias_tras_lista()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.fue is false and old.fue is distinct from false then
    delete from public.votos_moto_del_dia v
     where v.salida_id = new.salida_id and (v.votante_id = new.usuario_id or v.elegido_id = new.usuario_id);
  end if;
  return null;
end
$$;
create trigger z_tras_lista after update of fue on public.asistencias
  for each row execute function private.asistencias_tras_lista();
