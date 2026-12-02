-- 91: «Estoy aquí» en una sola salida a la vez (auditoría completa del 1/12/2026: se podía marcar la llegada en tres
-- salidas en pocos minutos). Quien ya marcó su llegada en OTRA salida en las 3 horas anteriores no la marca en esta
-- (JAU088). En la misma salida no cambia nada. La función es la de la migración 81 con ese único cambio.

create or replace function public.estoy_aqui(p_salida uuid, p_lat double precision, p_lon double precision)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_metros double precision;
  v_a_ruta double precision;
begin
  select * into v_salida from public.salidas where id = p_salida;
  if v_salida.id is null or not private.puede('privado.ver', v_salida.club_id) then
    raise exception 'Esa salida no existe.' using hint = 'JAU084';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = (select auth.uid())) then
    raise exception 'Solo marca su llegada quien va a la salida: apúntate primero.' using hint = 'JAU084';
  end if;
  if p_lat is null or p_lon is null or abs(p_lat) > 90 or abs(p_lon) > 180 then
    raise exception 'No llega bien tu posición. Prueba otra vez.' using hint = 'JAU082';
  end if;
  if v_salida.estado <> 'programada' or now() < v_salida.fecha - interval '2 hours' or now() > v_salida.fecha + interval '14 hours' then
    raise exception '«Estoy aquí» solo vale el día de la salida: desde 2 horas antes de la hora hasta que termina.' using hint = 'JAU083';
  end if;
  -- Una sola salida a la vez: nadie está en dos sitios en pocas horas.
  if exists (select 1 from public.llegadas l
             where l.usuario_id = (select auth.uid()) and l.salida_id <> p_salida and l.llegado_en > now() - interval '3 hours') then
    raise exception 'Ya has marcado tu llegada en otra salida hace poco.' using hint = 'JAU088';
  end if;

  -- En el punto de encuentro (de 2 h antes a 1 h después de la hora).
  if v_salida.encuentro_lat is not null and v_salida.encuentro_lon is not null then
    v_metros := private.metros(p_lat, p_lon, v_salida.encuentro_lat, v_salida.encuentro_lon);
    if v_metros <= 300 and now() <= v_salida.fecha + interval '1 hour' then
      insert into public.llegadas (salida_id, usuario_id, club_id, donde)
      values (p_salida, (select auth.uid()), v_salida.club_id, 'encuentro')
      on conflict (salida_id, usuario_id) do nothing;
      return round(v_metros)::int;
    end if;
  end if;

  -- Por el camino: cerca de la ruta cargada, ya en marcha.
  if v_salida.ruta is not null and now() >= v_salida.fecha then
    select min(private.metros(p_lat, p_lon, (pt->>0)::double precision, (pt->>1)::double precision)) into v_a_ruta
      from jsonb_array_elements(v_salida.ruta) pt;
    if v_a_ruta is not null and v_a_ruta <= 500 then
      insert into public.llegadas (salida_id, usuario_id, club_id, donde)
      values (p_salida, (select auth.uid()), v_salida.club_id, 'ruta')
      on conflict (salida_id, usuario_id) do nothing;
      return round(v_a_ruta)::int;
    end if;
  end if;

  if v_salida.encuentro_lat is null and v_salida.ruta is null then
    raise exception 'Esta salida no tiene el punto de encuentro en el mapa.' using hint = 'JAU082';
  end if;
  if v_metros is not null and now() <= v_salida.fecha + interval '1 hour' then
    raise exception 'Todavía no estás en el punto de encuentro: te faltan unos % m.', round(v_metros)::int using hint = 'JAU082';
  end if;
  raise exception 'No estás ni en el punto de encuentro ni cerca de la ruta. Púlsalo cuando te juntes con el grupo.' using hint = 'JAU082';
end
$$;
