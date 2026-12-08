-- Jauría · la radio de la ruta con el móvil bloqueado (8/12/2026, v0.75.0). Pedido por el dueño y por Avox
-- (RODALMERIA): hablar en ruta sin llevar la pantalla encendida. La app de Android (movil/android, RadioService) oye
-- los mensajes de voz de la salida y graba los tuyos con la pantalla apagada (con el botón del aviso o el del casco).
-- Como el servicio de la ubicación (migración 123), no lleva tu sesión: lleva un **pase** solo tuyo, de esa salida y
-- hasta que acaba. Los pases de la ubicación y de la radio viven en la misma tabla, cada uno con su `para`: pedir uno
-- no quita el otro, y el de la radio no vale para mandar la ubicación (ni al revés).
--   · `public.pase_de_radio(salida)`: lo pide la web con tu sesión. Las mismas condiciones que el de la ubicación.
--   · `public.radio_con_pase(pase, desde)`: la app pregunta cada ~3 s si hay voces nuevas de los demás (sin las de
--     quien tienes bloqueado). Devuelve {sigue, desde, voces: [{id, quien, ruta, ms, en}]}; con sigue = false se apaga.
--   · `public.voz_con_pase(pase, ruta, ms)`: guarda tu mensaje de voz en el chat de la salida, a tu nombre, con las
--     mismas reglas que desde la web (freno, carpeta del club, avisos a los demás).
--   · `public.datos_de_pase` dice también `para`, y `parar_pase` solo borra tu posición si el pase era de ubicación.
-- Todo lo llama `/app/radio` con la clave de servicio (ni anon ni authenticated pueden).

alter table private.pases_de_ubicacion
  add column para text not null default 'ubicacion' check (para in ('ubicacion', 'radio'));
comment on column private.pases_de_ubicacion.para is 'Para qué vale el pase: mandar la ubicación o la radio de la ruta.';

-- El pase de la ubicación: igual que antes, pero solo quita tu pase de ubicación anterior (no el de la radio).
create or replace function public.pase_de_ubicacion(p_salida uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
begin
  return private.nuevo_pase(p_salida, 'ubicacion');
end
$$;

create function private.nuevo_pase(p_salida uuid, p_para text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_salida public.salidas;
  v_pase text;
begin
  select * into v_salida from public.salidas s where s.id = p_salida;
  if v_yo is null or v_salida.id is null or not private.puede('privado.ver', v_salida.club_id) then
    raise exception 'Esa salida no existe.' using hint = 'JAU136';
  end if;
  if v_salida.estado <> 'programada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU136';
  end if;
  if now() < v_salida.fecha - interval '2 hours' or now() > v_salida.fecha + interval '14 hours' then
    raise exception 'Esto solo funciona el día de la salida: desde 2 horas antes de la hora de quedar.' using hint = 'JAU136';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = v_yo and a.fue is not false) then
    if p_para = 'ubicacion' then
      raise exception 'Solo comparte su ubicación quien va a la salida.' using hint = 'JAU136';
    end if;
    raise exception 'La radio es para quien va a la salida.' using hint = 'JAU136';
  end if;
  if exists (select 1 from public.vueltas v where v.salida_id = p_salida and v.usuario_id = v_yo) then
    raise exception 'Ya estás en casa: esta salida ya ha terminado para ti.' using hint = 'JAU136';
  end if;
  delete from private.pases_de_ubicacion p where p.salida_id = p_salida and p.usuario_id = v_yo and p.para = p_para;
  -- De paso, fuera los caducados de todo el mundo.
  delete from private.pases_de_ubicacion p where p.caduca_en < now();
  v_pase := encode(extensions.gen_random_bytes(32), 'hex');
  insert into private.pases_de_ubicacion (huella, salida_id, usuario_id, club_id, caduca_en, para)
  values (pg_catalog.sha256(pg_catalog.convert_to(v_pase, 'UTF8')), p_salida, v_yo, v_salida.club_id,
          v_salida.fecha + interval '14 hours', p_para);
  return v_pase;
end
$$;
revoke all on function private.nuevo_pase(uuid, text) from public, anon, authenticated;

create function public.pase_de_radio(p_salida uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
begin
  return private.nuevo_pase(p_salida, 'radio');
end
$$;
revoke all on function public.pase_de_radio(uuid) from public, anon;
grant execute on function public.pase_de_radio(uuid) to authenticated;

-- El pase que vale ahora (o nada): sin caducar, salida programada, la persona va, no está en casa y sigue en el club.
-- Si ya no vale, se borra (y, si era de ubicación, también la posición).
create function private.pase_vigente(p_pase text, p_para text)
returns private.pases_de_ubicacion language plpgsql volatile security definer set search_path = '' as $$
declare
  v_pase private.pases_de_ubicacion;
  v_salida public.salidas;
begin
  if p_pase is null or p_pase !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  select * into v_pase from private.pases_de_ubicacion p
   where p.huella = pg_catalog.sha256(pg_catalog.convert_to(p_pase, 'UTF8')) and p.para = p_para;
  if v_pase.huella is null then
    return null;
  end if;
  select * into v_salida from public.salidas s where s.id = v_pase.salida_id;
  if v_pase.caduca_en < now()
     or v_salida.estado is distinct from 'programada'
     or exists (select 1 from public.vueltas v where v.salida_id = v_pase.salida_id and v.usuario_id = v_pase.usuario_id)
     or not exists (select 1 from public.asistencias a
                     where a.salida_id = v_pase.salida_id and a.usuario_id = v_pase.usuario_id and a.fue is not false)
     or not exists (select 1 from public.miembros m join public.clubes c on c.id = m.club_id
                     where m.club_id = v_pase.club_id and m.usuario_id = v_pase.usuario_id and m.activo and c.activo) then
    delete from private.pases_de_ubicacion p where p.huella = v_pase.huella;
    if p_para = 'ubicacion' then
      delete from public.ubicaciones u where u.salida_id = v_pase.salida_id and u.usuario_id = v_pase.usuario_id;
    end if;
    return null;
  end if;
  return v_pase;
end
$$;
revoke all on function private.pase_vigente(text, text) from public, anon, authenticated;

-- La de la ubicación, igual que en la 123 pero solo con pases de ubicación.
create or replace function public.ubicacion_con_pase(p_pase text, p_lat double precision, p_lon double precision)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_pase private.pases_de_ubicacion := private.pase_vigente(p_pase, 'ubicacion');
begin
  if v_pase.huella is null then
    return 'fin';
  end if;
  -- Una cada 10 segundos como mucho: lo que llegue más deprisa no se guarda, pero se sigue.
  if v_pase.ultimo_en is not null and v_pase.ultimo_en > now() - interval '10 seconds' then
    return 'sigue';
  end if;
  if p_lat is null or p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180 then
    return 'sigue';
  end if;
  begin
    insert into public.ubicaciones (salida_id, usuario_id, club_id, lat, lon)
    values (v_pase.salida_id, v_pase.usuario_id, v_pase.club_id, round(p_lat::numeric, 5)::float8, round(p_lon::numeric, 5)::float8)
    on conflict (salida_id, usuario_id) do update set lat = excluded.lat, lon = excluded.lon;
  exception when raise_exception then
    -- Las reglas de `ubicaciones` (la hora de la salida, ya en casa…) dicen que no: se acabó.
    delete from private.pases_de_ubicacion p where p.huella = v_pase.huella;
    return 'fin';
  end;
  update private.pases_de_ubicacion p set ultimo_en = now() where p.huella = v_pase.huella;
  return 'sigue';
end
$$;

-- «Parar» desde el aviso del móvil: quita el pase; la posición solo si era el de la ubicación.
create or replace function public.parar_pase(p_pase text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_pase private.pases_de_ubicacion;
begin
  if p_pase is null or p_pase !~ '^[0-9a-f]{64}$' then
    return;
  end if;
  delete from private.pases_de_ubicacion p where p.huella = pg_catalog.sha256(pg_catalog.convert_to(p_pase, 'UTF8')) returning * into v_pase;
  if v_pase.huella is not null and v_pase.para = 'ubicacion' then
    delete from public.ubicaciones u where u.salida_id = v_pase.salida_id and u.usuario_id = v_pase.usuario_id;
  end if;
end
$$;

-- «Dejar de compartir» en la web: solo el de la ubicación (la radio tiene su propio «Apagar»).
create or replace function public.quitar_pase_de_ubicacion(p_salida uuid)
returns void language sql volatile security definer set search_path = '' as $$
  delete from private.pases_de_ubicacion p
   where p.salida_id = p_salida and p.usuario_id = (select auth.uid()) and p.para = 'ubicacion'
$$;

create or replace function public.tengo_pase_de_ubicacion(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.pases_de_ubicacion p
                  where p.salida_id = p_salida and p.usuario_id = (select auth.uid()) and p.caduca_en > now()
                    and p.para = 'ubicacion')
$$;

-- «Apagar la radio» desde la web.
create function public.quitar_pase_de_radio(p_salida uuid)
returns void language sql volatile security definer set search_path = '' as $$
  delete from private.pases_de_ubicacion p
   where p.salida_id = p_salida and p.usuario_id = (select auth.uid()) and p.para = 'radio'
$$;
revoke all on function public.quitar_pase_de_radio(uuid) from public, anon;
grant execute on function public.quitar_pase_de_radio(uuid) to authenticated;

create function public.tengo_pase_de_radio(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.pases_de_ubicacion p
                  where p.salida_id = p_salida and p.usuario_id = (select auth.uid()) and p.caduca_en > now()
                    and p.para = 'radio')
$$;
revoke all on function public.tengo_pase_de_radio(uuid) from public, anon;
grant execute on function public.tengo_pase_de_radio(uuid) to authenticated;

-- Lo que enseña la app antes de empezar: ahora dice también para qué es el pase.
create or replace function public.datos_de_pase(p_pase text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
           'salida', s.titulo,
           'club', c.nombre,
           'quien', coalesce(nullif(btrim(pf.mote), ''), pf.nombre, 'Socio'),
           'para', p.para)
    from private.pases_de_ubicacion p
    join public.salidas s on s.id = p.salida_id
    join public.clubes c on c.id = p.club_id
    join public.perfiles pf on pf.id = p.usuario_id
   where p_pase ~ '^[0-9a-f]{64}$'
     and p.huella = pg_catalog.sha256(pg_catalog.convert_to(p_pase, 'UTF8'))
     and p.caduca_en > now()
     and s.estado = 'programada'
$$;

-- Oír: las voces de los demás en el chat de la salida desde `p_desde` (como mucho 1 minuto atrás, para no soltar
-- de golpe lo viejo al encender), sin las de quien tienes bloqueado. Como mucho 10.
create function public.radio_con_pase(p_pase text, p_desde timestamptz)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_pase private.pases_de_ubicacion := private.pase_vigente(p_pase, 'radio');
  v_desde timestamptz := greatest(coalesce(p_desde, now()), now() - interval '1 minute');
begin
  if v_pase.huella is null then
    return jsonb_build_object('sigue', false, 'voces', '[]'::jsonb);
  end if;
  update private.pases_de_ubicacion p set ultimo_en = now() where p.huella = v_pase.huella;
  -- `desde`: la próxima vez, preguntar desde aquí (5 s antes de ahora, por lo que se estuviera guardando justo entonces;
  -- la app no repite lo ya oído).
  return jsonb_build_object('sigue', true, 'desde', now() - interval '5 seconds', 'voces', coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', m.id,
             'quien', coalesce(nullif(btrim(pf.mote), ''), split_part(pf.nombre, ' ', 1), 'Alguien'),
             'ruta', m.audio_ruta,
             'ms', m.audio_ms,
             'en', m.creado_en) order by m.creado_en)
      from (select * from public.chat_mensajes m
             where m.salida_id = v_pase.salida_id and m.canal = 'salida' and m.audio_ruta is not null
               and m.creado_en > v_desde and m.autor_id <> v_pase.usuario_id
               and not exists (select 1 from public.bloqueos b where b.usuario_id = v_pase.usuario_id and b.bloqueado_id = m.autor_id)
             order by m.creado_en
             limit 10) m
      join public.perfiles pf on pf.id = m.autor_id), '[]'::jsonb));
end
$$;
revoke all on function public.radio_con_pase(text, timestamptz) from public;
revoke all on function public.radio_con_pase(text, timestamptz) from anon, authenticated;
grant execute on function public.radio_con_pase(text, timestamptz) to service_role;

-- Hablar: el mensaje de voz va al chat de la salida a tu nombre. Se hace «como tú» dentro de esta llamada (para que
-- los avisos no te lleguen a ti mismo y las reglas del chat sean las de siempre). Devuelve el id del mensaje o null si
-- el pase ya no vale.
create function public.voz_con_pase(p_pase text, p_ruta text, p_ms integer)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_pase private.pases_de_ubicacion := private.pase_vigente(p_pase, 'radio');
  v_id uuid;
begin
  if v_pase.huella is null then
    return null;
  end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_pase.usuario_id, 'role', 'authenticated')::text, true);
  insert into public.chat_mensajes (club_id, canal, salida_id, autor_id, texto, audio_ruta, audio_ms)
  values (v_pase.club_id, 'salida', v_pase.salida_id, v_pase.usuario_id, '🎙️ Mensaje de voz', p_ruta, least(greatest(p_ms, 300), 31000))
  returning id into v_id;
  return v_id;
end
$$;
revoke all on function public.voz_con_pase(text, text, integer) from public;
revoke all on function public.voz_con_pase(text, text, integer) from anon, authenticated;
grant execute on function public.voz_con_pase(text, text, integer) to service_role;

-- ¿A qué club va el audio? `/app/radio` lo necesita para el nombre del fichero antes de guardar el mensaje.
create function public.club_de_pase(p_pase text)
returns uuid language sql stable security definer set search_path = '' as $$
  select p.club_id from private.pases_de_ubicacion p
   where p_pase ~ '^[0-9a-f]{64}$'
     and p.huella = pg_catalog.sha256(pg_catalog.convert_to(p_pase, 'UTF8'))
     and p.para = 'radio' and p.caduca_en > now()
$$;
revoke all on function public.club_de_pase(text) from public;
revoke all on function public.club_de_pase(text) from anon, authenticated;
grant execute on function public.club_de_pase(text) to service_role;
