-- Jauría · ubicación con el móvil bloqueado (8/12/2026, v0.73.0). Pedido por el dueño: que la APK «no sea solo la web
-- en un APK». La app de Android (movil/android) trae un servicio que sigue mandando tu posición durante la salida con
-- la pantalla apagada. No lleva tu sesión: lleva un **pase** que vale solo para ti, para esa salida y hasta que acaba.
--   · `public.pase_de_ubicacion(salida)`: lo pide la web (con tu sesión) cuando pulsas «Seguir con el móvil
--     bloqueado». Devuelve el pase una vez; aquí solo se guarda su huella (sha256), nunca el pase.
--   · `public.ubicacion_con_pase(pase, lat, lon)`: la app manda la posición cada ~20 s, sin sesión, a
--     `/app/ubicacion` (app/app/ubicacion/route.ts), que la llama con la clave de servicio (como todo lo que entra sin
--     cuenta: ni anon ni authenticated pueden llamarla). Guarda la posición
--     en `ubicaciones` con las reglas de siempre. Devuelve 'sigue' o 'fin'; con 'fin' el servicio se para solo
--     (pase caducado o quitado, ya en casa, salida cancelada o terminada, ya no vas o ya no estás en el club).
--   · `public.parar_pase(pase)`: el botón «Parar» de la notificación (también por `/app/ubicacion`, con la clave de servicio). Quita el pase y borra la posición.
--   · `public.quitar_pase_de_ubicacion(salida)`: «Dejar de compartir» o «Ya estoy en casa» en la web.
-- Errores nuevos:
--   JAU136  El pase solo lo pide quien va a la salida, el día de la salida y si no está ya en casa.

create table private.pases_de_ubicacion (
  huella bytea primary key,
  salida_id uuid not null references public.salidas (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  caduca_en timestamptz not null,
  ultimo_en timestamptz,
  creado_en timestamptz not null default now()
);
comment on table private.pases_de_ubicacion is 'Pases de la app de Android para mandar la ubicación con el móvil bloqueado. Solo la huella del pase.';
create index pases_de_ubicacion_salida_idx on private.pases_de_ubicacion (salida_id);
create index pases_de_ubicacion_usuario_idx on private.pases_de_ubicacion (usuario_id);
create index pases_de_ubicacion_club_idx on private.pases_de_ubicacion (club_id);
alter table private.pases_de_ubicacion enable row level security;
revoke all on private.pases_de_ubicacion from public, anon, authenticated;
grant all on private.pases_de_ubicacion to service_role;

-- Pedir el pase (con sesión). Cada persona tiene uno por salida: pedir otro quita el anterior.
create function public.pase_de_ubicacion(p_salida uuid)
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
    raise exception 'La ubicación solo se comparte el día de la salida: desde 2 horas antes de la hora de quedar.' using hint = 'JAU136';
  end if;
  if not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = v_yo and a.fue is not false) then
    raise exception 'Solo comparte su ubicación quien va a la salida.' using hint = 'JAU136';
  end if;
  if exists (select 1 from public.vueltas v where v.salida_id = p_salida and v.usuario_id = v_yo) then
    raise exception 'Ya estás en casa: tu ubicación ya no se comparte en esta salida.' using hint = 'JAU136';
  end if;
  delete from private.pases_de_ubicacion p where p.salida_id = p_salida and p.usuario_id = v_yo;
  -- De paso, fuera los caducados de todo el mundo.
  delete from private.pases_de_ubicacion p where p.caduca_en < now();
  v_pase := encode(extensions.gen_random_bytes(32), 'hex');
  insert into private.pases_de_ubicacion (huella, salida_id, usuario_id, club_id, caduca_en)
  values (pg_catalog.sha256(pg_catalog.convert_to(v_pase, 'UTF8')), p_salida, v_yo, v_salida.club_id, v_salida.fecha + interval '14 hours');
  return v_pase;
end
$$;
revoke all on function public.pase_de_ubicacion(uuid) from public, anon;
grant execute on function public.pase_de_ubicacion(uuid) to authenticated;

-- Mandar la posición con el pase (la app, sin sesión, a través del servidor). Nunca protesta: dice 'sigue' o 'fin'.
create function public.ubicacion_con_pase(p_pase text, p_lat double precision, p_lon double precision)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_pase private.pases_de_ubicacion;
  v_salida public.salidas;
begin
  if p_pase is null or p_pase !~ '^[0-9a-f]{64}$' then
    return 'fin';
  end if;
  select * into v_pase from private.pases_de_ubicacion p where p.huella = pg_catalog.sha256(pg_catalog.convert_to(p_pase, 'UTF8'));
  if v_pase.huella is null then
    return 'fin';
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
    delete from public.ubicaciones u where u.salida_id = v_pase.salida_id and u.usuario_id = v_pase.usuario_id;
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
revoke all on function public.ubicacion_con_pase(text, double precision, double precision) from public;
revoke all on function public.ubicacion_con_pase(text, double precision, double precision) from anon, authenticated;
grant execute on function public.ubicacion_con_pase(text, double precision, double precision) to service_role;

-- «Parar» desde la notificación del móvil: quita el pase y borra la posición.
create function public.parar_pase(p_pase text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_pase private.pases_de_ubicacion;
begin
  if p_pase is null or p_pase !~ '^[0-9a-f]{64}$' then
    return;
  end if;
  delete from private.pases_de_ubicacion p where p.huella = pg_catalog.sha256(pg_catalog.convert_to(p_pase, 'UTF8')) returning * into v_pase;
  if v_pase.huella is not null then
    delete from public.ubicaciones u where u.salida_id = v_pase.salida_id and u.usuario_id = v_pase.usuario_id;
  end if;
end
$$;
revoke all on function public.parar_pase(text) from public;
revoke all on function public.parar_pase(text) from anon, authenticated;
grant execute on function public.parar_pase(text) to service_role;

-- «Dejar de compartir» o «Ya estoy en casa» desde la web (con sesión): fuera mi pase de esa salida.
create function public.quitar_pase_de_ubicacion(p_salida uuid)
returns void language sql volatile security definer set search_path = '' as $$
  delete from private.pases_de_ubicacion p where p.salida_id = p_salida and p.usuario_id = (select auth.uid())
$$;
revoke all on function public.quitar_pase_de_ubicacion(uuid) from public, anon;
grant execute on function public.quitar_pase_de_ubicacion(uuid) to authenticated;

-- ¿La app de este móvil (u otro mío) la sigue mandando con el móvil bloqueado? Para que la web lo enseñe y deje pararlo.
create function public.tengo_pase_de_ubicacion(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.pases_de_ubicacion p
                  where p.salida_id = p_salida and p.usuario_id = (select auth.uid()) and p.caduca_en > now())
$$;
revoke all on function public.tengo_pase_de_ubicacion(uuid) from public, anon;
grant execute on function public.tengo_pase_de_ubicacion(uuid) to authenticated;
