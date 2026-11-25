-- Jauría · Repaso general antes de salir al mercado (25/11/2026): tres revisiones a fondo (moderación, puntos y
-- flujos). Lo que cambia:
--
-- PUNTOS SIN TRAMPAS
--   · `private.salida_cuenta`: una salida da puntos si es oficial, o si es libre con 3 «Estoy aquí» de gente que fue
--     y se creó al menos 24 h antes (no vale montarla en el momento desde el sofá).
--   · Las rutas libres dan puntos por ir, pero no por km (los km solo de salidas oficiales; tampoco en la liga ni en la
--     meta del club). El reto «ruta de 150 km», solo con oficiales.
--   · Como mucho una salida que cuenta por persona y día.
--   · Después de empezar, una salida no cambia de estado, ruta ni punto de encuentro, ni se borra (salvo la
--     administración); el punto de encuentro no se mueve cuando ya ha llegado alguien. GPX con saltos de más de 30 km o
--     más de 1.500 km: no vale.
--   · Galería: la foto tiene que existir en el almacén y ser de quien fue (o de quien organiza); fotos, votos de la moto
--     del día y lista, solo hasta 14 días después de la salida. Fotos y votos cuentan para los retos del mes en que se
--     hacen.
--   · Moto del día: gana con 2 votos o más y sin empate; los votos de quien no fue se ignoran (ya no se borran).
--   · Llegadas: solo cuentan si quien llegó fue; si se borra de la salida, se borra su llegada; la lista no puede quitar
--     a quien marcó «Estoy aquí». La lista puede añadir a quien vino sin apuntarse.
--   · Liga de clubes: solo km de quien sigue en el club, con el tope por salida.
--   · Traer a alguien: la persona tiene que haber ido de verdad a una salida que cuenta; una vez por persona.
--   · En un grupo, lo que propone un miembro es oficial (el grupo es eso); en un club, sigue siendo ruta libre.
-- MODERACIÓN
--   · `moderar_perfil`: la junta del club (o la administración) retira la foto, la de la moto o los textos de un perfil.
--   · `denuncias` (mensajes, fotos, perfiles, salidas, noticias y encuestas) y `bloqueos` (dejar de ver a alguien).
--     `registro_moderacion`: lo que se retira de un perfil queda anotado.
--   · Una ruta libre no sale en la web pública del club (ni en Rutas abiertas): no se puede marcar como abierta.
--   · El cartel de una salida tiene que ser un cartel (no otra foto del club).
--   · Solicitudes «Quiero unirme»: la junta las puede borrar, y las ya atendidas se borran solas a los 90 días.
-- PERSONAS
--   · `salir_del_club`: cada uno puede irse (salvo el último presidente).
--   · Al darse de baja o pasar a simpatizante, se borran sus apuntes a salidas futuras y su «me interesa», y el carné
--     cambia de enlace. A alguien de la junta solo lo cambia o da de baja quien administra el club.
--   · Volver a un club conserva la fecha de alta.
--   · El carné de quien ya no es del club no enseña su foto; «al día» solo cuenta cuotas desde que entró, con la fecha
--     peninsular.
-- AVISOS
--   · Salidas nuevas que no has abierto y salidas canceladas a las que ibas (`salidas.cancelada_en`).
--
-- Errores nuevos: JAU029 (salida empezada no se borra), JAU032 (junta), JAU033 (moderar), JAU047 (denuncias),
-- JAU078 (dos semanas).

-- ---------------------------------------------------------------------------------------------
-- ¿Cuenta esta salida para los puntos?
-- ---------------------------------------------------------------------------------------------
create function private.salida_cuenta(p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select s.oficial
      or (s.creado_en <= s.fecha - interval '24 hours'
          and (select count(*) from public.llegadas l
               join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
               where l.salida_id = s.id) >= 3)
  from public.salidas s where s.id = p_salida
$$;
revoke all on function private.salida_cuenta(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Salidas: nada se cambia por detrás cuando ya ha empezado
-- ---------------------------------------------------------------------------------------------
alter table public.salidas add column cancelada_en timestamptz;
comment on column public.salidas.cancelada_en is 'Cuándo se canceló (para avisar a quien iba). La pone la base de datos.';
update public.salidas set cancelada_en = now() where estado = 'cancelada';

create or replace function private.salidas_puntos_limpios()
returns trigger language plpgsql security definer set search_path = '' as $$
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
                            or new.encuentro_lat is distinct from old.encuentro_lat or new.encuentro_lon is distinct from old.encuentro_lon) then
    raise exception 'Una salida que ya ha empezado no cambia de estado, de ruta ni de punto de encuentro.' using hint = 'JAU027';
  end if;
  if (new.encuentro_lat is distinct from old.encuentro_lat or new.encuentro_lon is distinct from old.encuentro_lon)
     and exists (select 1 from public.llegadas l where l.salida_id = old.id) then
    raise exception 'El punto de encuentro no se mueve cuando ya ha llegado alguien.' using hint = 'JAU027';
  end if;
  return new;
end
$$;

create function private.salidas_borrar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.es_admin() and old.fecha < now() then
    raise exception 'Una salida que ya ha empezado no se borra: corrígela o, si hace falta, avisa a la administración.' using hint = 'JAU029';
  end if;
  return old;
end
$$;
create trigger a_borrar before delete on public.salidas for each row execute function private.salidas_borrar();

-- Una ruta GPX tiene que ser una ruta: sin saltos de más de 30 km entre puntos (en lo que sube la gente; los datos
-- de ejemplo llevan rutas dibujadas a mano, con pocos puntos) y sin pasar de 1.500 km.
create function private.salidas_ruta_razonable()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_anterior jsonb;
  v_punto jsonb;
  v_tramo double precision;
  v_total double precision := 0;
begin
  if new.ruta is null or (tg_op = 'UPDATE' and new.ruta is not distinct from old.ruta) then
    return new;
  end if;
  for v_punto in select * from jsonb_array_elements(new.ruta) loop
    -- Si el formato no es el esperado, lo rechaza la comprobación de siempre (con su mensaje).
    if jsonb_typeof(v_punto) <> 'array' or jsonb_typeof(v_punto->0) <> 'number' or jsonb_typeof(v_punto->1) <> 'number' then
      return new;
    end if;
    if v_anterior is not null then
      v_tramo := 2 * 6371 * asin(least(1, sqrt(
        power(sin(radians((v_punto->>0)::float8 - (v_anterior->>0)::float8) / 2), 2)
        + cos(radians((v_anterior->>0)::float8)) * cos(radians((v_punto->>0)::float8))
          * power(sin(radians((v_punto->>1)::float8 - (v_anterior->>1)::float8) / 2), 2))));
      if v_tramo > 30 and (select auth.uid()) is not null then
        raise exception 'La ruta tiene un salto de más de 30 km entre dos puntos: revisa el GPX.' using hint = 'JAU024';
      end if;
      v_total := v_total + v_tramo;
    end if;
    v_anterior := v_punto;
  end loop;
  if v_total > 1500 then
    raise exception 'La ruta pasa de 1.500 km: revisa el GPX.' using hint = 'JAU024';
  end if;
  return new;
end
$$;
create trigger a4_ruta_razonable before insert or update of ruta on public.salidas
  for each row execute function private.salidas_ruta_razonable();

-- Oficial o libre, abierta o no, y el cartel.
create or replace function private.salidas_oficial()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.es_admin() then
    if tg_op = 'INSERT' then
      -- Oficial: la crea quien organiza salidas; en un grupo, también lo que propone cualquier miembro.
      if not (private.puede('salidas.organizar', new.club_id)
              or (private.puede('salidas.proponer', new.club_id)
                  and exists (select 1 from public.clubes c where c.id = new.club_id and c.tipo = 'grupo'))) then
        new.oficial := false;
      end if;
    elsif new.oficial is distinct from old.oficial and coalesce(current_setting('jauria.oficializar', true), '') <> 'si' then
      raise exception 'Una salida libre se hace oficial con «Hacer oficial», cuando ya se ha celebrado.' using hint = 'JAU028';
    end if;
    if new.cartel_ruta is not null and (tg_op = 'INSERT' or new.cartel_ruta is distinct from old.cartel_ruta)
       and position('/cartel.' in new.cartel_ruta) = 0 then
      raise exception 'El cartel tiene que ser una imagen subida como cartel.' using hint = 'JAU050';
    end if;
  end if;
  -- Una ruta libre no sale en la web del club ni en «Rutas abiertas»: el nombre del club no va en lo que no organiza.
  if not new.oficial then
    new.abierta := false;
  end if;
  return new;
end
$$;

-- En los grupos, lo que propusieron sus miembros pasa a ser oficial.
update public.salidas s set oficial = true
where not s.oficial and exists (select 1 from public.clubes c where c.id = s.club_id and c.tipo = 'grupo');

-- Las rutas libres que ya estaban abiertas dejan de salir en la web pública.
update public.salidas set abierta = false where not oficial and abierta;

-- ---------------------------------------------------------------------------------------------
-- Apuntarse, lista, llegadas, galería y moto del día
-- ---------------------------------------------------------------------------------------------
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
    if v_salida.id is not null and v_salida.fecha < now() and (select auth.uid()) is not null then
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
  if cardinality(v_salida.tipos_moto) > 0 and (select auth.uid()) is not null then
    select p.moto_tipo into v_tipo from public.perfiles p where p.id = new.usuario_id;
    if v_tipo is null then
      raise exception 'Esta salida es solo para ciertos tipos de moto. Pon el tipo de la tuya en tu perfil.' using hint = 'JAU025';
    end if;
    if not (v_tipo = any (v_salida.tipos_moto)) then
      raise exception 'Esta salida es solo para ciertos tipos de moto y la tuya no está entre ellos.' using hint = 'JAU025';
    end if;
  end if;
  return new;
end
$$;

-- Pasar lista: hasta 14 días después; añade a quien vino sin apuntarse; no quita a quien marcó «Estoy aquí».
create or replace function public.pasar_lista(p_salida uuid, p_fueron uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_nuevos int;
  v_fueron int;
begin
  select * into v_salida from public.salidas s where s.id = p_salida;
  if v_salida.id is null
     or not (private.puede('salidas.organizar', v_salida.club_id)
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

  -- Quien vino sin apuntarse (y es del club): se añade. Si no caben, las plazas crecen (la salida ya pasó).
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

  update public.asistencias a
  set fue = (a.usuario_id = any (coalesce(p_fueron, '{}'))
             or exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id))
  where a.salida_id = p_salida;
  select count(*) into v_fueron from public.asistencias a where a.salida_id = p_salida and a.fue;
  return v_fueron;
end
$$;

-- Los votos de quien resulta que no fue ya no se borran: se ignoran al contar (si se corrige la lista, vuelven).
drop trigger z_tras_lista on public.asistencias;
drop function private.asistencias_tras_lista();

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

create or replace function private.salida_fotos_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null then
    return new;
  end if;
  new.club_id := v_salida.club_id;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha > now() then
    raise exception 'Las fotos se suben cuando la salida ya ha empezado.' using hint = 'JAU070';
  end if;
  if not private.es_foto_de_galeria(new.ruta, new.club_id, new.autor_id) then
    raise exception 'La foto tiene que ser tuya y de este club.' using hint = 'JAU072';
  end if;
  -- Con sesión: dentro de las dos semanas, subida de verdad y de alguien que fue (o de quien organiza salidas). Quien no
  -- ve lo privado del club ya lo rechaza la regla de la tabla.
  if (select auth.uid()) is not null and private.puede('privado.ver', new.club_id) then
    new.creada_en := now();
    if v_salida.fecha < now() - interval '14 days' then
      raise exception 'Las fotos de una salida se suben en las dos semanas siguientes.' using hint = 'JAU078';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'club' and o.name = new.ruta) then
      raise exception 'No se encuentra la foto: súbela otra vez.' using hint = 'JAU072';
    end if;
    if not exists (select 1 from public.asistencias a where a.salida_id = new.salida_id and a.usuario_id = new.autor_id and a.fue is not false)
       and not private.puede('salidas.organizar', new.club_id) then
      raise exception 'Las fotos de la galería las suben quienes fueron a la salida.' using hint = 'JAU072';
    end if;
  end if;
  if (select count(*) from public.salida_fotos f where f.salida_id = new.salida_id and f.autor_id = new.autor_id) >= 12 then
    raise exception 'Ya has subido 12 fotos de esta salida. Borra alguna para subir otra.' using hint = 'JAU071';
  end if;
  return new;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Personas: salir, bajas, junta, vuelta y carné
-- ---------------------------------------------------------------------------------------------
create or replace function private.miembros_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_club uuid;
  v_toca_presidente boolean;
  v_canje boolean := coalesce(current_setting('jauria.canje', true), '') = '1';
  v_yo uuid := (select auth.uid());
begin
  if tg_op = 'UPDATE' and (new.club_id <> old.club_id or new.usuario_id <> old.usuario_id) then
    raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
  end if;
  if tg_op = 'INSERT' and v_yo is not null and not v_canje then
    raise exception 'Para entrar en el club hace falta una invitación.' using hint = 'JAU043';
  end if;
  if tg_op = 'INSERT' then
    v_club := new.club_id;
    v_toca_presidente := new.rol = 'presidente';
  elsif tg_op = 'DELETE' then
    v_club := old.club_id;
    v_toca_presidente := old.rol = 'presidente';
  else
    v_club := new.club_id;
    v_toca_presidente := (new.rol = 'presidente') <> (old.rol = 'presidente')
                         or (old.rol = 'presidente' and new.activo <> old.activo);
  end if;
  if v_toca_presidente and v_yo is not null and not v_canje
     and not private.puede('club.administrar', v_club)
     -- Cada uno puede irse él mismo (si es el último presidente, lo frena z_queda_presidente).
     and not (tg_op = 'UPDATE' and old.usuario_id = v_yo and not new.activo and new.rol = old.rol) then
    raise exception 'Solo quien administra el club puede dar o quitar el cargo de presidente.' using hint = 'JAU030';
  end if;
  -- A alguien de la junta solo lo cambia o da de baja quien administra el club (o él mismo, para irse).
  if tg_op = 'UPDATE' and v_yo is not null and not v_canje and old.rol = 'junta'
     and (new.rol <> old.rol or new.activo <> old.activo) and old.usuario_id <> v_yo
     and not private.puede('club.administrar', v_club) then
    raise exception 'A alguien de la junta solo lo cambia o da de baja quien administra el club.' using hint = 'JAU032';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

-- Al irse o pasar a simpatizante: fuera de las salidas que vienen y de sus «me interesa». Al irse, el carné cambia de
-- enlace (el QR viejo deja de valer).
create function private.miembros_tras_baja()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (old.activo and not new.activo) or (new.rol = 'simpatizante' and old.rol <> 'simpatizante') then
    delete from public.asistencias a using public.salidas s
     where a.salida_id = s.id and s.club_id = new.club_id and a.usuario_id = new.usuario_id and s.fecha > now();
    delete from public.salida_interesados i using public.salidas s
     where i.salida_id = s.id and s.club_id = new.club_id and i.usuario_id = new.usuario_id and s.fecha > now();
  end if;
  if old.activo and not new.activo then
    update public.miembros set carne_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
     where club_id = new.club_id and usuario_id = new.usuario_id;
  end if;
  return null;
end
$$;
create trigger z_tras_baja after update of activo, rol on public.miembros
  for each row execute function private.miembros_tras_baja();

-- Irse de un club por uno mismo.
create function public.salir_del_club(p_club uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.miembros set activo = false where club_id = p_club and usuario_id = (select auth.uid()) and activo;
end
$$;
revoke all on function public.salir_del_club(uuid) from public, anon;
grant execute on function public.salir_del_club(uuid) to authenticated;

-- Volver a un club conserva la fecha de alta (la antigüedad del carné).
create or replace function public.invitacion_aceptar(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_inv public.invitaciones;
  v_slug text;
begin
  if v_yo is null then
    raise exception 'Entra con tu cuenta para aceptar la invitación.' using errcode = '42501';
  end if;
  select * into v_inv from public.invitaciones i where i.token = p_token for update;
  if v_inv.id is null or v_inv.estado <> 'pendiente' or v_inv.caduca_en <= now()
     or not exists (select 1 from public.clubes c where c.id = v_inv.club_id and c.activo) then
    raise exception 'La invitación ya no es válida: está usada, anulada o caducada.' using hint = 'JAU040';
  end if;
  if v_inv.email is not null
     and lower(coalesce((select u.email from auth.users u where u.id = v_yo), '')) <> lower(v_inv.email) then
    raise exception 'Esta invitación es para otro email. Pide a quien te invitó que la haga para el tuyo.' using hint = 'JAU041';
  end if;
  if exists (select 1 from public.miembros m where m.club_id = v_inv.club_id and m.usuario_id = v_yo and m.activo) then
    raise exception 'Ya perteneces a este club.' using hint = 'JAU042';
  end if;

  perform set_config('jauria.canje', '1', true);
  insert into public.miembros (club_id, usuario_id, rol, cargo)
  values (v_inv.club_id, v_yo, v_inv.rol, v_inv.cargo)
  on conflict (club_id, usuario_id)
  do update set rol = excluded.rol, cargo = excluded.cargo, activo = true;

  update public.invitaciones set estado = 'aceptada', aceptada_por = v_yo, aceptada_en = now() where id = v_inv.id;
  perform set_config('jauria.canje', '', true);

  select c.slug into v_slug from public.clubes c where c.id = v_inv.club_id;
  return v_slug;
end
$$;

create or replace function public.ver_carne(p_token text)
returns table (club_nombre text, club_slug text, club_color text, club_logo text, club_tipo text, nombre text, mote text,
               foto_ruta text, moto text, rol public.rol_club, cargo text, alta_en timestamptz, activo boolean, al_dia boolean)
language sql stable security definer set search_path = '' as $$
  select c.nombre, c.slug, c.color, c.logo_ruta, c.tipo, p.nombre,
         case when m.activo and c.activo then p.mote end,
         case when m.activo and c.activo then p.foto_ruta end,
         case when m.activo and c.activo then p.moto end,
         m.rol, m.cargo, m.alta_en,
         m.activo and c.activo,
         not exists (select 1 from public.cuotas q
                     where q.club_id = c.id and q.vence is not null
                       and q.vence < (now() at time zone 'Europe/Madrid')::date
                       and q.vence >= (m.alta_en at time zone 'Europe/Madrid')::date
                       and not exists (select 1 from public.cuota_pagos pg where pg.cuota_id = q.id and pg.usuario_id = m.usuario_id))
  from public.miembros m
  join public.clubes c on c.id = m.club_id
  join public.perfiles p on p.id = m.usuario_id
  where length(p_token) = 64 and m.carne_token = p_token
$$;

-- ---------------------------------------------------------------------------------------------
-- Moderación
-- ---------------------------------------------------------------------------------------------
create table public.registro_moderacion (
  id bigint generated always as identity primary key,
  club_id uuid references public.clubes (id) on delete cascade,
  quien uuid references public.perfiles (id) on delete set null,
  que text not null,
  sobre uuid,
  detalle text,
  creado_en timestamptz not null default now()
);
comment on table public.registro_moderacion is 'Lo que la junta o la administración retiran de los perfiles. Lo escriben las funciones.';
alter table public.registro_moderacion enable row level security;
grant select on public.registro_moderacion to authenticated;
create policy "lo ve la junta" on public.registro_moderacion for select to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]) or (select private.es_admin()));

-- Retirar la foto, la de la moto o los textos de un perfil: la junta de un club donde está, o la administración.
-- Devuelve las rutas de las fotos retiradas para borrarlas del almacén.
create function public.moderar_perfil(p_usuario uuid, p_foto boolean, p_moto boolean, p_textos boolean)
returns table (foto text, moto_foto text)
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_club uuid;
  v_foto text;
  v_moto text;
begin
  select m.club_id into v_club from public.miembros m
   where m.usuario_id = p_usuario and m.activo and private.puede('socios.gestionar', m.club_id)
   limit 1;
  if v_yo is null or (v_club is null and not private.es_admin()) then
    raise exception 'Solo la junta de su club o la administración retiran lo de un perfil.' using hint = 'JAU033';
  end if;
  select p.foto_ruta, p.moto_foto_ruta into v_foto, v_moto from public.perfiles p where p.id = p_usuario;
  update public.perfiles set
    foto_ruta = case when p_foto then null else foto_ruta end,
    moto_foto_ruta = case when p_moto then null else moto_foto_ruta end,
    mote = case when p_textos then null else mote end,
    sobre_mi = case when p_textos then null else sobre_mi end,
    moto = case when p_textos then null else moto end
  where id = p_usuario;
  insert into public.registro_moderacion (club_id, quien, que, sobre, detalle)
  values (v_club, v_yo, 'Retirar del perfil', p_usuario,
          concat_ws(', ', case when p_foto then 'foto' end, case when p_moto then 'foto de la moto' end, case when p_textos then 'textos' end));
  return query select case when p_foto then v_foto end, case when p_moto then v_moto end;
end
$$;
revoke all on function public.moderar_perfil(uuid, boolean, boolean, boolean) from public, anon;
grant execute on function public.moderar_perfil(uuid, boolean, boolean, boolean) to authenticated;

-- Denuncias: cualquiera del club denuncia algo; lo ve y lo resuelve la junta (y la administración de Jauría).
create table public.denuncias (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  tipo text not null check (tipo in ('mensaje', 'foto', 'perfil', 'salida', 'noticia', 'encuesta')),
  ref uuid not null,
  denunciado uuid references public.perfiles (id) on delete set null,
  motivo text check (length(motivo) <= 500),
  denunciante uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  estado text not null default 'abierta' check (estado in ('abierta', 'resuelta', 'descartada')),
  creada_en timestamptz not null default now(),
  resuelta_por uuid references public.perfiles (id) on delete set null,
  resuelta_en timestamptz
);
comment on table public.denuncias is 'Denuncias de contenido (mensajes, fotos, perfiles…). La junta del club y la administración las atienden.';
create index denuncias_club_idx on public.denuncias (club_id, estado, creada_en desc);

create function private.denuncias_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.estado := 'abierta';
    new.creada_en := now();
    new.resuelta_por := null;
    new.resuelta_en := null;
    if (select count(*) from public.denuncias d where d.denunciante = new.denunciante and d.estado = 'abierta') >= 20 then
      raise exception 'Tienes muchas denuncias abiertas: espera a que la junta las mire.' using hint = 'JAU047';
    end if;
    return new;
  end if;
  if new.estado <> old.estado then
    new.resuelta_por := (select auth.uid());
    new.resuelta_en := now();
  end if;
  return new;
end
$$;
create trigger a_reglas before insert or update on public.denuncias for each row execute function private.denuncias_reglas();

alter table public.denuncias enable row level security;
grant select, insert on public.denuncias to authenticated;
grant update (estado) on public.denuncias to authenticated;
create policy "denuncio en mis clubes" on public.denuncias for insert to authenticated
  with check (denunciante = (select auth.uid()) and club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "las veo si las atiendo o son mías" on public.denuncias for select to authenticated
  using (denunciante = (select auth.uid()) or club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
         or (select private.es_admin()));
create policy "las atiende la junta" on public.denuncias for update to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]) or (select private.es_admin()));

-- Bloquear a alguien: dejas de ver sus mensajes y sus fotos. Solo lo sabe quien bloquea.
create table public.bloqueos (
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  bloqueado_id uuid not null references public.perfiles (id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (usuario_id, bloqueado_id),
  check (usuario_id <> bloqueado_id)
);
comment on table public.bloqueos is 'A quién ha bloqueado cada uno (deja de ver sus mensajes y fotos). Solo lo ve quien bloquea.';
alter table public.bloqueos enable row level security;
grant select, insert, delete on public.bloqueos to authenticated;
create policy "los míos" on public.bloqueos for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- Solicitudes «Quiero unirme»: la junta las puede borrar, y las ya atendidas se borran solas a los 90 días.
grant delete on public.solicitudes to authenticated;
create policy "las borra la junta" on public.solicitudes for delete to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
select cron.schedule('jauria-borrar-solicitudes', '30 3 * * *',
  $c$delete from public.solicitudes where estado <> 'pendiente' and creado_en < now() - interval '90 days'
      and not (estado = 'aceptada' and traido_por is not null)$c$);

-- ---------------------------------------------------------------------------------------------
-- Puntos: las funciones con las reglas nuevas
-- ---------------------------------------------------------------------------------------------
create or replace function private.progreso_retos(p_club uuid, p_usuario uuid default null)
returns table (usuario_id uuid, mes text, orden int, codigo text, titulo text, meta int, n int)
language sql stable security definer set search_path = '' as $$
  with celebradas as (
    select s.id, to_char(s.fecha at time zone 'Europe/Madrid', 'YYYY-MM') as mes,
           extract(hour from s.fecha at time zone 'Europe/Madrid') as hora, coalesce(s.ruta_km, 0) as km, s.oficial, s.fecha
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
  ),
  fueron as (
    select x.usuario_id, x.mes, x.hora, x.km, x.oficial from (
      select a.usuario_id, c.mes, c.hora, c.km, c.oficial,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id
      where a.fue is not false and (p_usuario is null or a.usuario_id = p_usuario)
    ) x where x.n = 1
  ),
  actividad as (
    select f.usuario_id, f.mes, 'dos_salidas' as codigo, count(*)::int as n from fueron f group by 1, 2
    union all
    select f.usuario_id, f.mes, 'madrugar', (count(*) filter (where f.hora < 9))::int from fueron f group by 1, 2
    union all
    select f.usuario_id, f.mes, 'larga', (count(*) filter (where f.km >= 150 and f.oficial))::int from fueron f group by 1, 2
    union all
    select g.autor_id, to_char(g.creada_en at time zone 'Europe/Madrid', 'YYYY-MM'), 'fotos', count(*)::int
    from public.salida_fotos g join celebradas c on c.id = g.salida_id
    where p_usuario is null or g.autor_id = p_usuario
    group by 1, 2
    union all
    select v.votante_id, to_char(v.votado_en at time zone 'Europe/Madrid', 'YYYY-MM'), 'votar', count(*)::int
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    where p_usuario is null or v.votante_id = p_usuario
    group by 1, 2
  ),
  meses as (select distinct a.usuario_id, a.mes from actividad a)
  select m.usuario_id, m.mes, r.orden, r.codigo, r.titulo, r.meta, coalesce(sum(a.n), 0)::int
  from meses m
  cross join lateral private.retos_del_mes(m.mes) r
  left join actividad a on a.usuario_id = m.usuario_id and a.mes = m.mes and a.codigo = r.codigo
  group by m.usuario_id, m.mes, r.orden, r.codigo, r.titulo, r.meta
$$;

create or replace function public.manada(p_club uuid, p_anio int default null)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  puntos int, rutas int, km int, organizadas int, fotos int, motos_del_dia int, madrugadas int, meses text[],
  km_puntos int, organizar_puntos int, retos int, puntuales int, traidos int
)
language sql stable security definer set search_path = '' as $$
  with aj as (
    select (p.puntos->>'salida')::int as salida, (p.puntos->>'km_tope')::int as km_tope, (p.puntos->>'organizar')::int as organizar,
           (p.puntos->>'por_asistente')::int as por_asistente, (p.puntos->>'tope_asistentes')::int as tope_asistentes,
           (p.puntos->>'foto')::int as foto, (p.puntos->>'fotos_por_salida')::int as fotos_por_salida,
           (p.puntos->>'moto_del_dia')::int as moto_del_dia, (p.puntos->>'reto')::int as reto,
           (p.puntos->>'puntual')::int as puntual, (p.puntos->>'traer')::int as traer
    from public.ajustes_manada p where p.id = 1
  ),
  celebradas as (
    select s.id, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por, s.oficial
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
      and (p_anio is null or extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio)
  ),
  -- Quien fue a cada salida. Como mucho una salida que cuenta por persona y día (la oficial, si hay varias).
  fueron as (
    select x.usuario_id, x.salida_id, x.fecha, x.km, x.oficial from (
      select a.usuario_id, c.id as salida_id, c.fecha, c.km, c.oficial,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id
      where a.fue is not false
    ) x where x.n = 1
  ),
  asistencia as (
    select f.usuario_id, count(*)::int as rutas, floor(sum(case when f.oficial then f.km else 0 end))::int as km,
           floor(sum(case when f.oficial then least(f.km, (select aj.km_tope from aj)) else 0 end))::int as km_puntos,
           (count(*) filter (where extract(hour from f.fecha at time zone 'Europe/Madrid') < 9))::int as madrugadas,
           array_agg(distinct to_char(f.fecha at time zone 'Europe/Madrid', 'YYYY-MM')) as meses
    from fueron f group by f.usuario_id
  ),
  -- Cuántos fueron a cada salida, contado una vez (antes eran dos subconsultas por salida).
  por_salida as (
    select f.salida_id, count(*) as van, bool_or(f.usuario_id = c.creado_por) as fue_quien_organiza
    from fueron f join celebradas c on c.id = f.salida_id
    group by f.salida_id
  ),
  organizo as (
    select c.creado_por as usuario_id, count(*)::int as n,
           sum((select aj.organizar from aj) + least((select aj.por_asistente from aj) * (ps.van - case when ps.fue_quien_organiza then 1 else 0 end), (select aj.tope_asistentes from aj)))::int as puntos
    from celebradas c join por_salida ps on ps.salida_id = c.id
    where c.creado_por is not null and ps.van >= 2
    group by c.creado_por
  ),
  fotos as (
    select x.autor_id as usuario_id, sum(least(x.n, (select aj.fotos_por_salida from aj)))::int as n
    from (select g.autor_id, g.salida_id, count(*) as n
          from public.salida_fotos g join celebradas c on c.id = g.salida_id
          group by g.autor_id, g.salida_id) x
    group by x.autor_id
  ),
  -- Moto del día: solo votos de quien fue a quien fue; gana con 2 votos o más y sin empate.
  recuento as (
    select v.salida_id, v.elegido_id, count(*) as n
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    where exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.votante_id and a.fue is not false)
      and exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.elegido_id and a.fue is not false)
    group by v.salida_id, v.elegido_id
  ),
  ganadoras as (
    select r.salida_id, r.elegido_id from recuento r
    where r.n >= 2
      and r.n > coalesce((select max(r2.n) from recuento r2 where r2.salida_id = r.salida_id and r2.elegido_id <> r.elegido_id), 0)
  ),
  motos as (
    select g.elegido_id as usuario_id, count(*)::int as n from ganadoras g group by g.elegido_id
  ),
  retos as (
    select p.usuario_id, (count(*) filter (where p.n >= p.meta))::int as n
    from private.progreso_retos(p_club) p
    where p_anio is null or split_part(p.mes, '-', 1)::int = p_anio
    group by p.usuario_id
  ),
  puntuales as (
    select l.usuario_id, count(*)::int as n
    from public.llegadas l join celebradas c on c.id = l.salida_id
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
    where l.llegado_en <= c.fecha
    group by l.usuario_id
  ),
  -- Los fichajes cuentan en la clasificación de siempre; en la de una temporada, no (no tienen fecha propia).
  traidos as (
    select t.usuario_id, t.n from private.traidos(p_club) t where p_anio is null
  )
  select p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo,
         (coalesce(a.rutas, 0) * aj.salida + coalesce(a.km_puntos, 0) + coalesce(o.puntos, 0) + coalesce(f.n, 0) * aj.foto
          + coalesce(mo.n, 0) * aj.moto_del_dia + coalesce(r.n, 0) * aj.reto + coalesce(pu.n, 0) * aj.puntual + coalesce(tr.n, 0) * aj.traer)::int,
         coalesce(a.rutas, 0), coalesce(a.km, 0), coalesce(o.n, 0), coalesce(f.n, 0), coalesce(mo.n, 0), coalesce(a.madrugadas, 0),
         coalesce(a.meses, '{}'), coalesce(a.km_puntos, 0), coalesce(o.puntos, 0), coalesce(r.n, 0), coalesce(pu.n, 0), coalesce(tr.n, 0)
  from public.miembros m
  cross join aj
  join public.perfiles p on p.id = m.usuario_id
  left join asistencia a on a.usuario_id = m.usuario_id
  left join organizo o on o.usuario_id = m.usuario_id
  left join fotos f on f.usuario_id = m.usuario_id
  left join motos mo on mo.usuario_id = m.usuario_id
  left join retos r on r.usuario_id = m.usuario_id
  left join puntuales pu on pu.usuario_id = m.usuario_id
  left join traidos tr on tr.usuario_id = m.usuario_id
  where m.club_id = p_club and m.activo and private.puede('privado.ver', p_club)
  order by 6 desc, coalesce(p.mote, p.nombre)
$$;

create or replace function public.mis_puntos(p_club uuid, p_limite int default 10)
returns table (fecha timestamptz, concepto text, detalle text, puntos int)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  aj as (
    select (p.puntos->>'salida')::int as salida, (p.puntos->>'km_tope')::int as km_tope, (p.puntos->>'organizar')::int as organizar,
           (p.puntos->>'por_asistente')::int as por_asistente, (p.puntos->>'tope_asistentes')::int as tope_asistentes,
           (p.puntos->>'foto')::int as foto, (p.puntos->>'fotos_por_salida')::int as fotos_por_salida,
           (p.puntos->>'moto_del_dia')::int as moto_del_dia, (p.puntos->>'reto')::int as reto,
           (p.puntos->>'puntual')::int as puntual, (p.puntos->>'traer')::int as traer
    from public.ajustes_manada p where p.id = 1
  ),
  celebradas as (
    select s.id, s.titulo, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por, s.oficial
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
  ),
  fueron as (
    select x.usuario_id, x.salida_id from (
      select a.usuario_id, a.salida_id,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id where a.fue is not false
    ) x where x.n = 1
  ),
  -- Moto del día: solo votos de quien fue a quien fue; gana con 2 votos o más y sin empate.
  recuento as (
    select v.salida_id, v.elegido_id, count(*) as n
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    where exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.votante_id and a.fue is not false)
      and exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.elegido_id and a.fue is not false)
    group by v.salida_id, v.elegido_id
  ),
  ganadoras as (
    select r.salida_id, r.elegido_id from recuento r
    where r.n >= 2
      and r.n > coalesce((select max(r2.n) from recuento r2 where r2.salida_id = r.salida_id and r2.elegido_id <> r.elegido_id), 0)
  ),
  todo as (
    select c.fecha, 'salida' as concepto, c.titulo as detalle, ((select aj.salida from aj) + case when c.oficial then floor(least(c.km, (select aj.km_tope from aj))) else 0 end)::int as puntos
    from fueron f join celebradas c on c.id = f.salida_id cross join yo
    where f.usuario_id = yo.id
    union all
    select c.fecha, 'organizar', c.titulo,
           ((select aj.organizar from aj) + least((select aj.por_asistente from aj) * (select count(*) from fueron f where f.salida_id = c.id and f.usuario_id <> c.creado_por), (select aj.tope_asistentes from aj)))::int
    from celebradas c cross join yo
    where c.creado_por = yo.id and (select count(*) from fueron f where f.salida_id = c.id) >= 2
    union all
    select c.fecha, 'fotos', c.titulo, (least(count(*), (select aj.fotos_por_salida from aj)) * (select aj.foto from aj))::int
    from public.salida_fotos g join celebradas c on c.id = g.salida_id cross join yo
    where g.autor_id = yo.id
    group by c.id, c.fecha, c.titulo
    union all
    select c.fecha, 'moto', c.titulo, (select aj.moto_del_dia from aj)
    from ganadoras g join celebradas c on c.id = g.salida_id cross join yo
    where g.elegido_id = yo.id
    union all
    select least(now(), (p.mes || '-01')::date + interval '1 month' - interval '1 minute'), 'reto', p.titulo, (select aj.reto from aj)
    from private.progreso_retos(p_club, (select auth.uid())) p
    where p.n >= p.meta
    union all
    select l.llegado_en, 'puntual', c.titulo, (select aj.puntual from aj)
    from public.llegadas l join celebradas c on c.id = l.salida_id
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
    cross join yo
    where l.usuario_id = yo.id and l.llegado_en <= c.fecha
    union all
    select distinct on (i.aceptada_por) coalesce(i.aceptada_en, now()), 'traido', i.nombre, (select aj.traer from aj)
    from public.solicitudes s
    join public.invitaciones i on i.solicitud_id = s.id and i.estado = 'aceptada' and i.aceptada_por is not null
    cross join yo
    where s.club_id = p_club and s.traido_por = yo.id and i.aceptada_por <> yo.id
      and exists (select 1 from fueron f where f.usuario_id = i.aceptada_por)
  )
  select t.fecha, t.concepto, t.detalle, t.puntos
  from todo t
  where private.puede('privado.ver', p_club)
  order by t.fecha desc
  limit greatest(1, least(p_limite, 50))
$$;

create or replace function private.traidos(p_club uuid)
returns table (usuario_id uuid, n int)
language sql stable security definer set search_path = '' as $$
  select s.traido_por, count(distinct i.aceptada_por)::int
  from public.solicitudes s
  join public.invitaciones i on i.solicitud_id = s.id and i.estado = 'aceptada' and i.aceptada_por is not null
  where s.club_id = p_club and s.traido_por is not null and s.traido_por <> i.aceptada_por
    and exists (
      select 1 from public.asistencias a join public.salidas x on x.id = a.salida_id
      where a.usuario_id = i.aceptada_por and x.club_id = p_club and x.estado = 'programada' and x.fecha < now() and private.salida_cuenta(x.id) and a.fue is not false
    )
  group by s.traido_por
$$;

create or replace function public.km_del_club(p_club uuid, p_anio int)
returns table (km bigint, salidas int, rodadores int)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(least(coalesce(s.ruta_km, 0), (select (j.puntos->>'km_tope')::int from public.ajustes_manada j where j.id = 1))), 0)::bigint, count(distinct s.id)::int, count(distinct a.usuario_id)::int
  from public.salidas s
  join public.asistencias a on a.salida_id = s.id and a.fue is not false
  where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and s.oficial
    and extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio
    and private.puede('privado.ver', p_club)
$$;

create or replace function public.liga_clubes(p_mes text default null)
returns table (slug text, nombre text, color text, logo_ruta text, tipo text, miembros int, km bigint, km_por_miembro numeric)
language sql stable security definer set search_path = '' as $$
  with mes as (
    select coalesce(nullif(p_mes, ''), to_char(now() at time zone 'Europe/Madrid', 'YYYY-MM')) as m
  ),
  km as (
    select s.club_id, sum(least(coalesce(s.ruta_km, 0), (select (j.puntos->>'km_tope')::int from public.ajustes_manada j where j.id = 1)))::bigint as km
    from public.salidas s
    join public.asistencias a on a.salida_id = s.id and a.fue is not false
    -- Solo lo de quien sigue en el club (los mismos que reparten): no se infla dando de baja a nadie.
    join public.miembros mm on mm.club_id = s.club_id and mm.usuario_id = a.usuario_id and mm.activo and mm.rol <> 'simpatizante'
    cross join mes
    where s.estado = 'programada' and s.fecha < now() and s.oficial
      and to_char(s.fecha at time zone 'Europe/Madrid', 'YYYY-MM') = mes.m
    group by s.club_id
  ),
  gente as (
    select m.club_id, count(*)::int as n
    from public.miembros m
    where m.activo and m.rol <> 'simpatizante'
    group by m.club_id
  )
  select c.slug, c.nombre, c.color, c.logo_ruta, c.tipo::text, coalesce(g.n, 0), k.km,
         round(k.km::numeric / greatest(coalesce(g.n, 0), 3), 1)
  from km k
  join public.clubes c on c.id = k.club_id
  left join gente g on g.club_id = c.id
  where c.activo and c.en_liga and k.km > 0
  order by 8 desc, c.nombre
  limit 20
$$;

-- ---------------------------------------------------------------------------------------------
-- Avisos: salidas nuevas y canceladas
-- ---------------------------------------------------------------------------------------------
create or replace function public.mis_avisos(p_club uuid)
returns table (tipo text, ref uuid, titulo text, cuantos int, ultimo timestamptz)
language sql stable set search_path = '' as $$
  with yo as (
    select (select auth.uid()) as id
  ),
  pref as (
    select coalesce(p.chat_general, true) as chat_general, coalesce(p.chat_junta, true) as chat_junta,
           coalesce(p.chat_salidas, true) as chat_salidas, coalesce(p.noticias, true) as noticias,
           coalesce(p.comentarios, true) as comentarios
    from yo left join public.preferencias_avisos p on p.usuario_id = yo.id
  ),
  base as (
    select greatest(coalesce((select m.alta_en from public.miembros m, yo
                              where m.club_id = p_club and m.usuario_id = yo.id and m.activo), '-infinity'),
                    now() - interval '30 days') as desde
  ),
  vistos as (
    select v.canal, v.ref, v.visto_en from public.chat_vistos v, yo where v.usuario_id = yo.id
  ),
  club as (
    select m.canal as tipo, p_club as ref, case m.canal when 'junta' then 'Chat de la junta' else 'Chat del club' end as titulo,
           count(*)::int as cuantos, max(m.creado_en) as ultimo
    from public.chat_mensajes m, yo, base, pref
    where m.club_id = p_club and m.canal in ('general', 'junta') and m.autor_id <> yo.id
      and ((m.canal = 'general' and pref.chat_general) or (m.canal = 'junta' and pref.chat_junta))
      and m.creado_en > now() - interval '30 days'
      and m.creado_en > greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = m.canal and v.ref = p_club), '-infinity'))
    group by m.canal
  ),
  salidas as (
    select 'salida'::text, s.id, s.titulo, count(*)::int, max(m.creado_en)
    from public.chat_mensajes m
    join public.salidas s on s.id = m.salida_id, yo, base, pref
    where m.club_id = p_club and m.canal = 'salida' and m.autor_id <> yo.id and pref.chat_salidas
      and (s.creado_por = yo.id
           or exists (select 1 from public.asistencias a where a.salida_id = s.id and a.usuario_id = yo.id)
           or exists (select 1 from public.chat_mensajes mio where mio.salida_id = s.id and mio.autor_id = yo.id))
      and m.creado_en > now() - interval '30 days'
      and m.creado_en > greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity'))
    group by s.id, s.titulo
  ),
  noticias as (
    select 'noticia'::text, n.id, n.titulo, 1, n.publicada_en
    from public.noticias n, yo, pref
    where n.club_id = p_club and pref.noticias and n.autor_id is distinct from yo.id
      and n.publicada_en > now() - interval '30 days'
      and not exists (select 1 from public.noticias_leidas l where l.noticia_id = n.id and l.usuario_id = yo.id)
      and not exists (select 1 from vistos v where v.canal = 'noticia' and v.ref = n.id)
  ),
  comentarios as (
    select 'comentarios'::text, n.id, n.titulo, count(*)::int, max(m.creado_en)
    from public.chat_mensajes m
    join public.noticias n on n.id = m.noticia_id, yo, base, pref
    where m.club_id = p_club and m.canal = 'noticia' and m.autor_id <> yo.id and pref.comentarios
      and (n.autor_id = yo.id
           or exists (select 1 from vistos v where v.canal = 'noticia' and v.ref = n.id)
           or exists (select 1 from public.chat_mensajes mio where mio.noticia_id = n.id and mio.autor_id = yo.id))
      and m.creado_en > now() - interval '30 days'
      and m.creado_en > greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = 'noticia' and v.ref = n.id), '-infinity'))
    group by n.id, n.titulo
  ),
  -- Salidas nuevas que aún no has abierto (no las tuyas) y salidas canceladas a las que ibas.
  nuevas as (
    select 'salida_nueva'::text, s.id, s.titulo, 1, s.creado_en
    from public.salidas s, yo, base
    where s.club_id = p_club and s.estado = 'programada' and s.fecha > now()
      and s.creado_en > base.desde and s.creado_por is distinct from yo.id
      and not exists (select 1 from vistos v where v.canal = 'salida' and v.ref = s.id)
  ),
  canceladas as (
    select 'cancelada'::text, s.id, s.titulo, 1, s.cancelada_en
    from public.salidas s join public.asistencias a on a.salida_id = s.id, yo
    where s.club_id = p_club and a.usuario_id = yo.id and s.estado = 'cancelada'
      and s.cancelada_en > now() - interval '30 days'
      and s.cancelada_en > coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity')
  )
  select * from (
    select * from club
    union all select * from nuevas
    union all select * from canceladas
    union all select * from salidas
    union all select * from noticias
    union all select * from comentarios
  ) todo
  -- Solo de los clubes de uno (las noticias públicas las lee cualquiera, pero no son avisos para quien es de fuera).
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc
$$;
