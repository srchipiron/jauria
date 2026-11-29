-- Abrir la ruta (29/11/2026, pedido por el dueño): una salida se queda en la app como hecha aunque no se haya hecho
-- («Embalse de Cuevas de Almanzora» en su club: apuntados, sin pasar lista, que cuenta como que fueron y daba puntos).
-- Desde ahora, quien crea la salida tiene que «abrirla»: el día de la salida, en el punto de encuentro, pulsar
-- «Estoy aquí» (de 2 h antes a 1 h después de la hora, a menos de 300 m). Si no lo hace, la salida se cancela sola
-- (y con ella sus puntos). Para que pueda abrirla, quien la crea queda apuntado al crearla.
--
--   · Vale para las salidas nuevas y para las que ya estaban puestas y faltan más de 12 horas (las demás no cambian:
--     a sus creadores no les dio tiempo a enterarse).
--   · Si quien la creó ya no existe (borró su cuenta), basta con que llegue cualquiera de los que van.
--   · Nadie puede quitarle a una salida esta obligación desde la app (solo el sistema).
--   · Además, una salida es de grupo: si a esa hora han llegado menos de 2 (quien la crea y uno más), también se
--     cancela sola (decidido por Claude a partir de la duda del dueño: «si solo va uno, que se cancele»).
--   · Y solo cuenta quien llegó (pedido por el dueño): al cerrarla, quien se apuntó y no marcó «Estoy aquí» queda como
--     que no fue (`asistencias.fue = false`: sin puntos, sin moto del día, sin km). La lista se pasa sola; pasar lista a
--     mano en estas salidas solo puede confirmar a quien llegó.

--   · Quien se une por el camino (pedido por el dueño: «la ruta arranca en Almería, pasa por Níjar y yo me acoplo»)
--     marca «Estoy aquí» al juntarse con el grupo: vale a menos de 500 m de la ruta cargada, desde la hora de salida
--     hasta 14 h después (`llegadas.donde = 'ruta'`). Cuenta como que fue. Quien la crea la abre en el punto de salida.

-- 1. La salida que pidió borrar el dueño (en su sitio de pruebas; en los demás no existe y no hace nada).
--    Sus fotos de galería dejan de contar en el cupo del club (sus ficheros se quedan en el almacén, sin enlace).
delete from public.imagenes i
 using public.salida_fotos f, public.salidas s
 where i.ruta = f.ruta and f.salida_id = s.id
   and s.titulo ilike '%embalse%cuevas%almanzora%' and s.fecha < now();
delete from public.salidas s where s.titulo ilike '%embalse%cuevas%almanzora%' and s.fecha < now();

-- 2. La obligación de abrirla.
-- Por defecto no (lo de antes, los datos de ejemplo y lo que carga el sistema); las que se crean desde la app, sí.
alter table public.salidas add column abrir_obligatorio boolean not null default false;
comment on column public.salidas.abrir_obligatorio is
  'Si quien la creó no marca «Estoy aquí» en el punto de encuentro (hasta 1 h después de la hora), se cancela sola. La pone la base de datos.';
update public.salidas set abrir_obligatorio = true where estado = 'programada' and fecha >= now() + interval '12 hours';

create function private.salidas_abrir_obligatorio()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.abrir_obligatorio := true;
  else
    new.abrir_obligatorio := old.abrir_obligatorio;
  end if;
  return new;
end
$$;
create trigger a6_abrir before insert or update on public.salidas
  for each row execute function private.salidas_abrir_obligatorio();

-- 3. Quien la crea queda apuntado (para poder abrirla). Si no puede apuntarse (tipo de moto, plazas…), no pasa nada:
--    la salida se crea igual y la pantalla le dice que se apunte.
create function private.salidas_apuntar_creador()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Solo al crearla desde la app (los datos de ejemplo y las pruebas ya apuntan a quien quieren).
  if new.creado_por is not null and new.estado = 'programada' and (select auth.uid()) is not null then
    begin
      insert into public.asistencias (salida_id, usuario_id, club_id)
      values (new.id, new.creado_por, new.club_id)
      on conflict do nothing;
    exception when others then
      null;
    end;
  end if;
  return null;
end
$$;
create trigger z_apuntar_creador after insert on public.salidas
  for each row execute function private.salidas_apuntar_creador();

-- 4. Si nadie la abrió, o llega una sola persona, se cancela sola; si sigue, solo cuenta quien llegó (cada 10 minutos se mira; la ventana de «Estoy aquí» acaba 1 h después).
create function private.cancelar_salidas_sin_abrir()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_n int;
begin
  -- Sin abrir por quien la creó, o con menos de 2 llegados: cancelada.
  update public.salidas s
     set estado = 'cancelada'
   where s.estado = 'programada' and s.abrir_obligatorio
     and s.fecha < now() - interval '1 hour' and s.fecha > now() - interval '7 days'
     and (
       (select count(*) from public.llegadas l where l.salida_id = s.id) < 2
       or not exists (
         select 1 from public.llegadas l
          where l.salida_id = s.id and l.donde = 'encuentro' and (l.usuario_id = s.creado_por or s.creado_por is null)
       )
     );
  get diagnostics v_n = row_count;
  -- En las que siguen en pie, la lista se pasa sola: fue quien llegó; quien no, no.
  update public.asistencias a
     set fue = exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id)
    from public.salidas s
   where s.id = a.salida_id and s.estado = 'programada' and s.abrir_obligatorio
     and s.fecha < now() - interval '1 hour' and s.fecha > now() - interval '7 days'
     and a.fue is distinct from exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id);
  return v_n;
end
$$;
revoke all on function private.cancelar_salidas_sin_abrir() from public, anon, authenticated;

select cron.schedule('jauria-cancelar-sin-abrir', '*/10 * * * *', $$select private.cancelar_salidas_sin_abrir()$$);

-- 5. Pasar lista a mano en estas salidas solo confirma a quien llegó (la misma función de la migración 65, con eso).
create or replace function public.pasar_lista(p_salida uuid, p_fueron uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_nuevos int;
  v_fueron int;
  v_organiza boolean;
begin
  select * into v_salida from public.salidas s where s.id = p_salida;
  v_organiza := v_salida.id is not null and private.puede('salidas.organizar', v_salida.club_id);
  if v_salida.id is null
     or not (v_organiza
             or (v_salida.creado_por = (select auth.uid()) and private.puede('salidas.proponer', v_salida.club_id))) then
    raise exception 'Solo quien organiza salidas pasa lista.' using hint = 'JAU074';
  end if;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha > now() then
    raise exception 'La lista se pasa cuando la salida ya ha empezado.' using hint = 'JAU075';
  end if;
  if v_salida.fecha < now() - interval '14 days' and not private.es_admin() then
    raise exception 'La lista se pasa en las dos semanas siguientes a la salida.' using hint = 'JAU078';
  end if;

  -- Una salida que se abre en el punto de encuentro (migración 81): solo fue quien marcó «Estoy aquí».
  if v_salida.abrir_obligatorio then
    update public.asistencias a
       set fue = exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id)
     where a.salida_id = p_salida;
    select count(*) into v_fueron from public.asistencias a where a.salida_id = p_salida and a.fue;
    return v_fueron;
  end if;

  -- Quien vino sin apuntarse (y es del club): lo añade solo quien organiza salidas. Si no caben, las plazas crecen.
  if v_organiza then
    select count(*) into v_nuevos from unnest(coalesce(p_fueron, '{}')) u
    where not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = u)
      and exists (select 1 from public.miembros m where m.club_id = v_salida.club_id and m.usuario_id = u and m.activo and m.rol <> 'simpatizante');
    if v_nuevos > 0 then
      if v_salida.plazas is not null and v_salida.apuntados + v_nuevos > v_salida.plazas then
        update public.salidas set plazas = v_salida.apuntados + v_nuevos where id = p_salida;
      end if;
      perform set_config('jauria.lista', 'si', true);
      insert into public.asistencias (salida_id, usuario_id, club_id)
      select p_salida, u, v_salida.club_id from unnest(coalesce(p_fueron, '{}')) u
      where exists (select 1 from public.miembros m where m.club_id = v_salida.club_id and m.usuario_id = u and m.activo and m.rol <> 'simpatizante')
      on conflict do nothing;
      perform set_config('jauria.lista', '', true);
    end if;
  end if;

  update public.asistencias a
  set fue = (a.usuario_id = any (coalesce(p_fueron, '{}'))
             or exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id))
  where a.salida_id = p_salida;
  select count(*) into v_fueron from public.asistencias a where a.salida_id = p_salida and a.fue;
  return v_fueron;
end
$$;

-- Para la app: si una salida se canceló sola (para decirlo en la pantalla y avisar por correo).
grant select (abrir_obligatorio) on public.salidas to authenticated;

-- 6. Unirse por el camino.
alter table public.llegadas add column donde text not null default 'encuentro' check (donde in ('encuentro', 'ruta'));
comment on column public.llegadas.donde is 'Dónde marcó «Estoy aquí»: en el punto de encuentro o por el camino (cerca de la ruta).';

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

-- Distancia sobre la Tierra (fórmula del haversine), en metros.
create or replace function private.metros(a_lat double precision, a_lon double precision, b_lat double precision, b_lon double precision)
returns double precision language sql immutable set search_path = '' as $$
  select 2 * 6371000 * asin(least(1, sqrt(
    power(sin(radians(b_lat - a_lat) / 2), 2) + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lon - a_lon) / 2), 2)
  )))
$$;
