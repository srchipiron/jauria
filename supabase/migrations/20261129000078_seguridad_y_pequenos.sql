-- Jauría · segunda tanda de seguridad y fallos pequeños de las primeras revisiones (29/11/2026, pedido por el dueño).
--
-- Seguridad:
--   1. Freno propio en «Entrar»: `intentos_entrada` (huellas de email e IP, nunca el email ni la IP en claro). Lo usa el
--      servidor con su clave: 5 fallos por cuenta o 20 por conexión en 15 minutos y se para (además del de Supabase).
--   2. Los formularios sin cuenta («Quiero unirme», «Crea tu club o grupo», inscribirse en una salida abierta) ya no se
--      pueden mandar a la base de datos directamente: pasan por el servidor, que mira antes el control antirrobots.
--   3. Correo comprobado: `correo_verificado`. Quien entra por el enlace abierto (o por una invitación sin email) tiene
--      que confirmar su correo con un enlace antes de que Jauría le mande nada; sin fila = de antes, se da por bueno.
--   4. Métricas: el texto que llega se limpia (solo letras, números y signos corrientes); la tarea diaria lo lee como dato.
--   5. Galería: sus fotos ya no gastan el cupo de imágenes del club (tienen el suyo, 600 por club). Antes, entre unos
--      cuantos podían llenar el cupo y dejar al club sin poder subir el logo o las fotos de las noticias.
--   6. Liga de clubes: cada persona cuenta como mucho 300 km al día.
-- Fallos pequeños:
--   7. `quitar_de_la_lista`: quien organiza quita de una salida ya celebrada a quien se añadió por error (14 días).
--   8. Ajustar puntos (administración) no deja a nadie en negativo (JAU097).
--   9. Deshacer un ajuste de puntos deja que el rango más alto se vuelva a calcular (antes se quedaba arriba).
--  10. Registro de la administración con nombres en vez de códigos.
--  11. Invitaciones de presidente pendientes de un club: verlas y anularlas (administración).
--  12. Al simpatizante (no se apunta desde la app) no le sale «Salida nueva: ¿te apuntas?».
-- Errores nuevos (HINT): JAU079 (quitar de la lista: solo quien organiza, en las dos semanas siguientes).

-- ---------------------------------------------------------------------------------------------
-- 1. Freno de «Entrar»
-- ---------------------------------------------------------------------------------------------
create table public.intentos_entrada (
  id bigint generated always as identity primary key,
  email_huella text not null,
  ip_huella text,
  creado_en timestamptz not null default now()
);
comment on table public.intentos_entrada is 'Fallos al entrar (huellas, no datos en claro). Solo el servidor. Se borran a las 24 h.';
create index intentos_entrada_email_idx on public.intentos_entrada (email_huella, creado_en desc);
create index intentos_entrada_ip_idx on public.intentos_entrada (ip_huella, creado_en desc);
alter table public.intentos_entrada enable row level security;
revoke all on public.intentos_entrada from anon, authenticated;
grant all on public.intentos_entrada to service_role;

-- ¿Puede intentarlo ahora? (false si lleva demasiados fallos.) De paso borra lo viejo.
create function public.entrada_permitida(p_email text, p_ip text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.intentos_entrada where creado_en < now() - interval '24 hours';
  return (select count(*) from public.intentos_entrada i where i.email_huella = p_email and i.creado_en > now() - interval '15 minutes') < 5
     and (p_ip is null or (select count(*) from public.intentos_entrada i where i.ip_huella = p_ip and i.creado_en > now() - interval '15 minutes') < 20);
end
$$;
create function public.entrada_fallida(p_email text, p_ip text)
returns void language sql security definer set search_path = '' as $$
  insert into public.intentos_entrada (email_huella, ip_huella) values (left(p_email, 128), left(p_ip, 128))
$$;
create function public.entrada_correcta(p_email text)
returns void language sql security definer set search_path = '' as $$
  delete from public.intentos_entrada where email_huella = p_email
$$;
revoke all on function public.entrada_permitida(text, text), public.entrada_fallida(text, text), public.entrada_correcta(text) from public, anon, authenticated;
grant execute on function public.entrada_permitida(text, text), public.entrada_fallida(text, text), public.entrada_correcta(text) to service_role;

-- ---------------------------------------------------------------------------------------------
-- 2. Sin cuenta, solo a través del servidor (que mira el control antirrobots)
-- ---------------------------------------------------------------------------------------------
revoke insert on public.solicitudes from anon;
revoke insert on public.peticiones_alta from anon;
revoke execute on function public.inscribirse(uuid, text, text, text, text, text, text, boolean, int, text) from anon;
grant insert on public.solicitudes, public.peticiones_alta to service_role;
grant execute on function public.inscribirse(uuid, text, text, text, text, text, text, boolean, int, text) to service_role;

-- ---------------------------------------------------------------------------------------------
-- 3. Correo comprobado
-- ---------------------------------------------------------------------------------------------
create table public.correo_verificado (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  verificado_en timestamptz,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  mandado_en timestamptz
);
comment on table public.correo_verificado is 'Si el correo de una cuenta está comprobado. Sin fila: cuenta de antes, se da por bueno. Solo el servidor.';
alter table public.correo_verificado enable row level security;
revoke all on public.correo_verificado from anon, authenticated;
grant all on public.correo_verificado to service_role;

-- ¿Tengo el correo sin confirmar? (para el aviso en Perfil)
create function public.mi_correo_sin_confirmar()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.correo_verificado v where v.usuario_id = (select auth.uid()) and v.verificado_en is null)
$$;
revoke all on function public.mi_correo_sin_confirmar() from public, anon;
grant execute on function public.mi_correo_sin_confirmar() to authenticated;

-- El enlace del correo: lo marca como comprobado (sin sesión: basta el token, que solo llega a ese correo).
create function public.correo_confirmar(p_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_n int;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{48}$' then
    return false;
  end if;
  update public.correo_verificado set verificado_en = coalesce(verificado_en, now()) where token = p_token;
  get diagnostics v_n = row_count;
  return v_n > 0;
end
$$;
revoke all on function public.correo_confirmar(text) from public;
grant execute on function public.correo_confirmar(text) to anon, authenticated;

-- A quien tiene el correo sin confirmar no se le manda nada (salvo el propio correo de confirmar, que va aparte).
create or replace function public.correo_destinatarios(p_usuarios uuid[])
returns table (usuario_id uuid, email text, nombre text, salidas boolean, recordatorios boolean, club boolean, todo boolean, token text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  insert into public.preferencias_correo (usuario_id)
  select p.id from public.perfiles p where p.id = any (p_usuarios)
  on conflict (usuario_id) do nothing;

  return query
  select u.id, u.email::text, coalesce(nullif(btrim(pe.mote), ''), pe.nombre), pc.salidas, pc.recordatorios, pc.club, pc.todo, pc.token
  from auth.users u
  join public.perfiles pe on pe.id = u.id
  join public.preferencias_correo pc on pc.usuario_id = u.id
  where u.id = any (p_usuarios) and u.email is not null and (u.banned_until is null or u.banned_until < now())
    and not exists (select 1 from public.correo_verificado v where v.usuario_id = u.id and v.verificado_en is null);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Métricas: texto limpio
-- ---------------------------------------------------------------------------------------------
create function private.metricas_limpias()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Solo letras, números y signos corrientes; nada de símbolos raros, saltos de línea ni marcas.
  new.nombre := left(btrim(regexp_replace(new.nombre, '[^[:alnum:] .,:;/·()_\-#?¿!¡%+=]', ' ', 'g')), 120);
  if new.nombre = '' then
    return null;
  end if;
  new.detalle := nullif(left(btrim(regexp_replace(regexp_replace(coalesce(new.detalle, ''), '[^[:alnum:] .,:;/·()_\-#?¿!¡%+=«»]', ' ', 'g'), '\s+', ' ', 'g')), 300), '');
  return new;
end
$$;
create trigger a_limpias before insert on public.metricas for each row execute function private.metricas_limpias();

-- ---------------------------------------------------------------------------------------------
-- 5. La galería tiene su propio cupo
-- ---------------------------------------------------------------------------------------------
create or replace function private.imagenes_de_club(p_club uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.imagenes i where i.ruta like p_club::text || '/%' and split_part(i.ruta, '/', 2) not like 'g.%'
$$;
create function private.galeria_tiene_hueco(p_ruta text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.imagenes i where i.ruta like split_part(p_ruta, '/', 1) || '/g.%') < 600
$$;
revoke all on function private.galeria_tiene_hueco(text) from public;
grant execute on function private.galeria_tiene_hueco(text) to authenticated, service_role;
drop policy "subir" on public.imagenes;
create policy "subir" on public.imagenes for insert to authenticated
  with check (
    (private.puede_con_imagenes(ruta) and private.club_tiene_hueco(ruta))
    or (private.es_mi_fichero(ruta) and private.me_cabe_otra_foto())
    or (private.es_mi_foto_de_galeria(ruta) and private.galeria_tiene_hueco(ruta) and private.me_caben_fotos_de_galeria(ruta))
  );

-- ---------------------------------------------------------------------------------------------
-- 6. Liga con tope diario
-- ---------------------------------------------------------------------------------------------
create or replace function public.liga_clubes(p_mes text default null)
returns table (slug text, nombre text, color text, logo_ruta text, tipo text, miembros int, km bigint, km_por_miembro numeric)
language sql stable security definer set search_path = '' as $$
  with mes as (
    select coalesce(nullif(p_mes, ''), to_char(now() at time zone 'Europe/Madrid', 'YYYY-MM')) as m
  ),
  -- Cada persona cuenta como mucho 300 km al día (aunque haga varias salidas ese día): sin tope diario, un club podía
  -- inflar la Liga con muchas salidas cortas seguidas.
  por_dia as (
    select s.club_id, a.usuario_id, (s.fecha at time zone 'Europe/Madrid')::date as dia,
           least(300, sum(least(coalesce(s.ruta_km, 0), (select (j.puntos->>'km_tope')::int from public.ajustes_manada j where j.id = 1)))) as km
    from public.salidas s
    join public.asistencias a on a.salida_id = s.id and a.fue is not false
    -- Solo lo de quien sigue en el club (los mismos que reparten): no se infla dando de baja a nadie.
    join public.miembros mm on mm.club_id = s.club_id and mm.usuario_id = a.usuario_id and mm.activo and mm.rol <> 'simpatizante'
    cross join mes
    where s.estado = 'programada' and s.fecha < now() and s.oficial and private.salida_cuenta(s.id)
      and to_char(s.fecha at time zone 'Europe/Madrid', 'YYYY-MM') = mes.m
    group by s.club_id, a.usuario_id, (s.fecha at time zone 'Europe/Madrid')::date
  ),
  km as (
    select d.club_id, sum(d.km)::bigint as km from por_dia d group by d.club_id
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
-- 7. Quitar de la lista a quien se añadió por error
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
  if cardinality(v_salida.tipos_moto) > 0 and (select auth.uid()) is not null then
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


create function public.quitar_de_la_lista(p_salida uuid, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas s where s.id = p_salida;
  if v_salida.id is null or not private.puede('salidas.organizar', v_salida.club_id) then
    raise exception 'Solo quien organiza salidas quita a alguien de la lista.' using hint = 'JAU079';
  end if;
  if v_salida.fecha > now() or (v_salida.fecha < now() - interval '14 days' and not private.es_admin()) then
    raise exception 'Se quita a alguien de la lista en las dos semanas siguientes a la salida (antes, que se borre él).' using hint = 'JAU079';
  end if;
  perform set_config('jauria.lista', 'si', true);
  delete from public.asistencias a where a.salida_id = p_salida and a.usuario_id = p_usuario;
  perform set_config('jauria.lista', '', true);
end
$$;
revoke all on function public.quitar_de_la_lista(uuid, uuid) from public, anon;
grant execute on function public.quitar_de_la_lista(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 8 y 9. Ajustes de puntos: sin negativos, y deshacer recalcula el rango
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_ajustar_puntos(p_club uuid, p_usuario uuid, p_puntos int, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_tiene int;
begin
  if p_usuario = v_yo then
    raise exception 'No puedes ajustar tus propios puntos.' using hint = 'JAU097';
  end if;
  if p_puntos is null or p_puntos = 0 or abs(p_puntos) > 1000 then
    raise exception 'Los puntos van de 1 a 1.000 (para quitar, en negativo).' using hint = 'JAU097';
  end if;
  if length(v_motivo) < 5 or length(v_motivo) > 120 then
    raise exception 'Escribe el motivo (de 5 a 120 letras): lo verá la persona.' using hint = 'JAU097';
  end if;
  if not exists (select 1 from public.miembros m where m.usuario_id = p_usuario and m.club_id = p_club and m.activo) then
    raise exception 'Esa persona no es de ese club.' using hint = 'JAU097';
  end if;
  if p_puntos < 0 then
    select coalesce(sum(x.puntos), 0) into v_tiene from private.puntos_de(p_club, p_usuario, 1000) x;
    if v_tiene + p_puntos < 0 then
      raise exception 'No se le pueden quitar más puntos de los que tiene (%).', v_tiene using hint = 'JAU097';
    end if;
  end if;
  insert into public.puntos_extra (club_id, usuario_id, puntos, motivo) values (p_club, p_usuario, p_puntos, v_motivo);
  perform private.anotar(v_yo, 'Ajuste de puntos',
    jsonb_build_object('usuario', p_usuario, 'club', p_club, 'puntos', p_puntos, 'motivo', v_motivo));
end
$$;

create or replace function public.admin_quitar_ajuste(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v public.puntos_extra;
begin
  delete from public.puntos_extra where id = p_id returning * into v;
  if v.id is null then
    raise exception 'Ese ajuste ya no existe.' using hint = 'JAU097';
  end if;
  -- El rango más alto solo sube; al deshacer un ajuste se vuelve a calcular desde abajo (lo sube `manada_con_rango`
  -- la próxima vez que alguien del club mira La Manada), para que un ajuste equivocado no deje un rango que no toca.
  update public.miembros set rango_max = 1 where club_id = v.club_id and usuario_id = v.usuario_id;
  perform private.anotar(v_yo, 'Ajuste de puntos deshecho',
    jsonb_build_object('usuario', v.usuario_id, 'club', v.club_id, 'puntos', v.puntos, 'motivo', v.motivo));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 10. Registro de la administración con nombres
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_registro()
returns table (creado_en timestamptz, quien text, accion text, detalle jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select r.creado_en, coalesce(p.nombre, 'Cuenta borrada'), r.accion,
         coalesce((
           select jsonb_object_agg(k.key, case
             when jsonb_typeof(k.value) = 'string' and (k.value #>> '{}') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
               to_jsonb(coalesce(
                 (select c.nombre from public.clubes c where c.id = (k.value #>> '{}')::uuid),
                 (select coalesce(nullif(btrim(pp.mote), ''), pp.nombre) from public.perfiles pp where pp.id = (k.value #>> '{}')::uuid),
                 (select 'salida «' || s.titulo || '»' from public.salidas s where s.id = (k.value #>> '{}')::uuid),
                 (select 'noticia «' || n.titulo || '»' from public.noticias n where n.id = (k.value #>> '{}')::uuid),
                 'algo ya borrado'))
             else k.value end)
           from jsonb_each(r.detalle) k), '{}'::jsonb)
  from private.registro_admin r left join public.perfiles p on p.id = r.usuario_id
  order by r.creado_en desc
  limit 100;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 11. Invitaciones de presidente pendientes (administración)
-- ---------------------------------------------------------------------------------------------
create function public.admin_invitaciones_presidente(p_club uuid)
returns table (id uuid, nombre text, email text, creada_en timestamptz, caduca_en timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select i.id, i.nombre, i.email, i.creada_en, i.caduca_en from public.invitaciones i
  where i.club_id = p_club and i.rol = 'presidente' and i.estado = 'pendiente' and i.caduca_en > now()
  order by i.creada_en desc;
end
$$;
create function public.admin_anular_invitacion(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_club uuid;
begin
  update public.invitaciones set estado = 'anulada' where id = p_id and estado = 'pendiente' returning club_id into v_club;
  if v_club is null then
    raise exception 'Esa invitación ya no está pendiente.' using hint = 'JAU040';
  end if;
  perform private.anotar(v_yo, 'Invitación de presidente anulada', jsonb_build_object('club', v_club));
end
$$;
revoke all on function public.admin_invitaciones_presidente(uuid), public.admin_anular_invitacion(uuid) from public, anon;
grant execute on function public.admin_invitaciones_presidente(uuid), public.admin_anular_invitacion(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 12. «Salida nueva» solo a quien puede apuntarse (copia de `mis_avisos` de la migración 74 con ese cambio)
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
  nuevas as (
    select 'salida_nueva'::text, s.id, s.titulo, 1, s.creado_en
    from public.salidas s, yo, base
    where s.club_id = p_club and s.estado = 'programada' and s.fecha > now()
      and s.creado_en > base.desde and s.creado_por is distinct from yo.id
      and not exists (select 1 from vistos v where v.canal = 'salida' and v.ref = s.id)
      and not exists (select 1 from public.asistencias a where a.salida_id = s.id and a.usuario_id = yo.id)
      -- A quien no puede apuntarse desde la app (el simpatizante) no se le invita a apuntarse.
      and private.puede('salidas.apuntarse', p_club)
  ),
  canceladas as (
    select 'cancelada'::text, s.id, s.titulo, 1, s.cancelada_en
    from public.salidas s join public.asistencias a on a.salida_id = s.id, yo
    where s.club_id = p_club and a.usuario_id = yo.id and s.estado = 'cancelada'
      and s.cancelada_en > now() - interval '30 days'
      and s.cancelada_en > coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity')
  ),
  -- Para quien lleva la gente: lo nuevo desde la última vez que abrió el panel.
  gente_vista as (
    select greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = 'gente' and v.ref = p_club), '-infinity')) as desde
    from base
  ),
  solicitudes as (
    select 'solicitud'::text, p_club, 'Quieren unirse'::text, count(*)::int, max(s.creado_en)
    from public.solicitudes s, gente_vista g
    where s.club_id = p_club and s.estado = 'pendiente' and private.puede('socios.gestionar', p_club)
      and s.creado_en > g.desde
    having count(*) > 0
  ),
  altas as (
    select 'altas'::text, p_club, 'Gente nueva'::text, count(*)::int, max(m.alta_en)
    from public.miembros m, gente_vista g, yo
    where m.club_id = p_club and m.activo and m.usuario_id <> yo.id and private.puede('socios.gestionar', p_club)
      and m.alta_en > g.desde
    having count(*) > 0
  ),
  -- Salidas en las que espero y en las que ha quedado sitio después de la última vez que abrí la salida.
  huecos as (
    select 'hueco'::text, s.id, s.titulo, 1, e.hueco_en
    from public.salida_espera e join public.salidas s on s.id = e.salida_id, yo
    where e.usuario_id = yo.id and s.club_id = p_club and s.estado = 'programada' and s.fecha > now()
      and e.hueco_en is not null
      and (s.plazas is null or s.apuntados < s.plazas)
      and e.hueco_en > coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity')
  )
  select * from (
    select * from club
    union all select * from nuevas
    union all select * from canceladas
    union all select * from salidas
    union all select * from noticias
    union all select * from comentarios
    union all select * from solicitudes
    union all select * from altas
    union all select * from huecos
  ) todo
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc
$$;
