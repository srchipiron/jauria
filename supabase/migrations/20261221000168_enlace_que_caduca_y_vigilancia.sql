-- Jauría · revisión de seguridad del 21/12/2026 (pedida por el dueño: «Quiero que no me hackeen la aplicación»).
--
-- 1. El enlace de entrada de un club o grupo caduca a los 90 días de abrirlo, cambiarlo o alargarlo. Antes valía para
--    siempre: un enlace pasado por WhatsApp hace un año seguía metiendo gente. Quien lleva a la gente lo alarga con un
--    botón (mismo enlace, 90 días más) o lo cambia. Los abiertos hoy cuentan los 90 días desde hoy.
-- 2. Vigilar actividad rara: la administración ve, de un vistazo, los fallos al entrar, las cuentas y conexiones frenadas
--    por probar contraseñas, las cuentas nuevas y los errores de las últimas 24 horas (`admin_vigilancia`).
--
-- Sin errores nuevos: el enlace caducado da el mismo JAU040 que uno cerrado.

-- ---------------------------------------------------------------------------------------------
-- 1. Enlace de entrada con fecha de caducidad
-- ---------------------------------------------------------------------------------------------
create function private.enlace_entrada_vigente(p_e public.enlaces_entrada)
returns boolean language sql stable set search_path = '' as $$
  select p_e.activo and p_e.cambiado_en > now() - interval '90 days'
$$;
revoke execute on function private.enlace_entrada_vigente(public.enlaces_entrada) from public;

comment on column public.enlaces_entrada.cambiado_en is 'Cuándo se abrió, cambió o alargó por última vez. El enlace caduca a los 90 días.';

-- Los abiertos ahora no caducan de golpe al publicar esto: empiezan a contar hoy.
update public.enlaces_entrada set cambiado_en = now() where activo;

create or replace function public.enlace_entrada_ver(p_token text)
returns table (club_slug text, club_nombre text, club_color text, club_tipo text, rol public.rol_club, valida boolean)
language sql stable security definer set search_path = '' as $$
  select c.slug, c.nombre, c.color, c.tipo, e.rol, private.enlace_entrada_vigente(e) and c.activo
  from public.enlaces_entrada e join public.clubes c on c.id = e.club_id
  where length(p_token) = 64 and e.token = p_token
$$;

create or replace function public.enlace_entrada_aceptar(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_e public.enlaces_entrada;
  v_slug text;
begin
  if v_yo is null then
    raise exception 'Entra con tu cuenta para unirte.' using errcode = '42501';
  end if;
  -- Bloquea el enlace mientras se entra: el freno de ritmo cuenta bien aunque entren dos a la vez.
  select * into v_e from public.enlaces_entrada e where length(p_token) = 64 and e.token = p_token for update;
  if v_e.club_id is null or not private.enlace_entrada_vigente(v_e)
     or not exists (select 1 from public.clubes c where c.id = v_e.club_id and c.activo) then
    raise exception 'Este enlace ya no sirve: lo han cerrado, cambiado por otro o ha caducado. Pide el nuevo a quien te lo pasó.' using hint = 'JAU040';
  end if;
  if exists (select 1 from public.miembros m where m.club_id = v_e.club_id and m.usuario_id = v_yo and m.activo) then
    raise exception 'Ya perteneces a este club.' using hint = 'JAU042';
  end if;
  -- Quien se fue o fue dado de baja no vuelve por la puerta abierta: tiene que invitarle alguien.
  if exists (select 1 from public.miembros m where m.club_id = v_e.club_id and m.usuario_id = v_yo) then
    raise exception 'Ya estuviste aquí. Para volver, pide que te manden una invitación personal.' using hint = 'JAU039';
  end if;
  if (select count(*) from public.miembros m where m.club_id = v_e.club_id and m.alta_en > now() - interval '1 hour') >= 30 then
    raise exception 'Han entrado muchas personas seguidas con este enlace. Prueba dentro de un rato.' using hint = 'JAU048';
  end if;

  perform set_config('jauria.canje', '1', true);
  insert into public.miembros (club_id, usuario_id, rol) values (v_e.club_id, v_yo, v_e.rol);
  perform set_config('jauria.canje', '', true);
  update public.enlaces_entrada set usos = usos + 1 where club_id = v_e.club_id;

  select c.slug into v_slug from public.clubes c where c.id = v_e.club_id;
  return v_slug;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Vigilancia: lo raro de las últimas 24 horas, solo para la administración
-- ---------------------------------------------------------------------------------------------
create function public.admin_vigilancia()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return jsonb_build_object(
    -- Contraseñas mal escritas al entrar por la app (se guardan 24 h, como huellas: ni emails ni IP en claro).
    'fallos_entrada', (select count(*)::int from public.intentos_entrada i where i.creado_en > now() - interval '24 hours'),
    -- Cuentas y conexiones que ahora mismo no pueden entrar por demasiados fallos (5 por cuenta, 20 por conexión, en 15 min).
    'cuentas_frenadas', (select count(*)::int from (
        select 1 from public.intentos_entrada i where i.creado_en > now() - interval '15 minutes'
        group by i.email_huella having count(*) >= 5) x),
    'conexiones_frenadas', (select count(*)::int from (
        select 1 from public.intentos_entrada i where i.creado_en > now() - interval '15 minutes' and i.ip_huella is not null
        group by i.ip_huella having count(*) >= 20) x),
    -- Lo más que ha fallado una sola cuenta o una sola conexión en 24 h (muchos fallos de uno = alguien probando).
    'peor_cuenta', coalesce((select max(n)::int from (
        select count(*) as n from public.intentos_entrada i where i.creado_en > now() - interval '24 hours' group by i.email_huella) x), 0),
    'peor_conexion', coalesce((select max(n)::int from (
        select count(*) as n from public.intentos_entrada i where i.creado_en > now() - interval '24 hours' and i.ip_huella is not null
        group by i.ip_huella) x), 0),
    'cuentas_nuevas', (select count(*)::int from auth.users u where u.created_at > now() - interval '24 hours'),
    'errores', (select count(*)::int from public.metricas m where m.tipo = 'error' and m.creado_en > now() - interval '24 hours')
  );
end
$$;
revoke execute on function public.admin_vigilancia() from public, anon;
grant execute on function public.admin_vigilancia() to authenticated;
