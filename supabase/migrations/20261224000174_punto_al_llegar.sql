-- Una salida sin el punto en el mapa ya no se cancela por eso: si quien la creó pulsa «Estoy aquí» al llegar, ese sitio
-- queda como punto de encuentro. Con «¿Cuándo salís?» las primeras salidas nacen sin punto, y quien quedaba de hoy para
-- mañana podía no recibir el aviso (24/12/2026).
-- Además, poner el punto por primera vez ya no avisa a los apuntados de que la salida «ha cambiado».

CREATE OR REPLACE FUNCTION public.estoy_aqui(p_salida uuid, p_lat double precision, p_lon double precision)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  -- Sin punto en el mapa, lo pone quien la creó al llegar: donde pulsa es el punto de encuentro.
  if (v_salida.encuentro_lat is null or v_salida.encuentro_lon is null) and now() <= v_salida.fecha + interval '1 hour'
     and v_salida.creado_por = (select auth.uid()) then
    update public.salidas set encuentro_lat = p_lat, encuentro_lon = p_lon
     where id = p_salida and (encuentro_lat is null or encuentro_lon is null);
    -- Por si lo ha puesto otra persona a la vez: manda el que se haya guardado.
    select * into v_salida from public.salidas where id = p_salida;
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

  if v_salida.encuentro_lat is null and v_salida.creado_por is not null and now() <= v_salida.fecha + interval '1 hour' then
    raise exception 'Quien organiza todavía no ha marcado que está allí. En cuanto lo haga, púlsalo otra vez.' using hint = 'JAU082';
  end if;
  if v_salida.encuentro_lat is null and v_salida.ruta is null then
    raise exception 'Esta salida no tiene el punto de encuentro en el mapa.' using hint = 'JAU082';
  end if;
  if v_metros is not null and now() <= v_salida.fecha + interval '1 hour' then
    raise exception 'Todavía no estás en el punto de encuentro: te faltan unos % m.', round(v_metros)::int using hint = 'JAU082';
  end if;
  raise exception 'No estás ni en el punto de encuentro ni cerca de la ruta. Púlsalo cuando te juntes con el grupo.' using hint = 'JAU082';
end
$function$;

CREATE OR REPLACE FUNCTION private.salidas_puntos_limpios()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  -- Al llegar, quien la creó puede poner el punto que faltaba (hasta 1 h después de la hora). Ponerlo no es moverlo.
  v_lo_pone boolean := old.encuentro_lat is null and new.encuentro_lat is not null and new.encuentro_lon is not null
                       and old.creado_por = (select auth.uid()) and now() <= old.fecha + interval '1 hour';
begin
  -- Cuándo se cancela: lo pone la base de datos.
  if new.estado = 'cancelada' and old.estado <> 'cancelada' then
    new.cancelada_en := now();
  elsif new.estado <> 'cancelada' then
    new.cancelada_en := null;
  end if;
  -- El sistema y la administración de Jauría (que actúa como sistema) pueden arreglar lo que haga falta.
  if (select auth.uid()) is null or private.es_admin() then
    return new;
  end if;
  if new.creado_por is distinct from old.creado_por then
    raise exception 'Quién organiza una salida no se cambia.' using hint = 'JAU026';
  end if;
  if date_trunc('minute', new.fecha) <> date_trunc('minute', old.fecha) and (old.fecha < now() or new.fecha < now()) then
    raise exception 'Una salida que ya ha empezado no cambia de fecha, y ninguna se puede poner en el pasado.' using hint = 'JAU027';
  end if;
  if old.fecha < now() and (new.estado is distinct from old.estado or new.ruta is distinct from old.ruta
                            or (v_lo_pone is not true and (new.encuentro_lat is distinct from old.encuentro_lat or new.encuentro_lon is distinct from old.encuentro_lon))) then
    raise exception 'Una salida que ya ha empezado no cambia de estado, de ruta ni de punto de encuentro.' using hint = 'JAU027';
  end if;
  if v_lo_pone is not true and (new.encuentro_lat is distinct from old.encuentro_lat or new.encuentro_lon is distinct from old.encuentro_lon)
     and exists (select 1 from public.llegadas l where l.salida_id = old.id) then
    raise exception 'El punto de encuentro no se mueve cuando ya ha llegado alguien.' using hint = 'JAU027';
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION private.salidas_marca_cambio()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Solo lo que cambia una persona (no el sistema: la carga de datos, las tareas de cada noche).
  if (select auth.uid()) is not null and new.estado = 'programada' and new.fecha > now()
     and (date_trunc('minute', new.fecha) <> date_trunc('minute', old.fecha)
          or new.punto_encuentro is distinct from old.punto_encuentro
          -- Poner el punto que faltaba no cambia nada a quien va; moverlo, sí.
          or (old.encuentro_lat is not null and (new.encuentro_lat is distinct from old.encuentro_lat
                                                 or new.encuentro_lon is distinct from old.encuentro_lon))
          or old.estado = 'cancelada') then
    new.cambiada_en := now();
    new.cambiada_por := (select auth.uid());
  else
    new.cambiada_en := old.cambiada_en;
    new.cambiada_por := old.cambiada_por;
  end if;
  return new;
end
$function$;
