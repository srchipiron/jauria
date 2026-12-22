-- Que quien abre un enlace acabe entrando (22/12/2026). En pruebas, el enlace de un grupo nuevo se abrió tres ratos
-- distintos sin cuenta y no entró nadie: la pantalla no contaba qué había dentro.
--   1. `que_te_espera`: lo que se enseña a quien trae un enlace de entrada o una invitación que valen.
--   2. `enlace_entrada_aperturas`: cuántas veces se ha abierto sin cuenta, para quien lleva a la gente.
--   3. `admin_clubes_sin_nadie`: clubes sin nadie al mando y sin invitación que valga (o a punto de caducar).

-- ---------------------------------------------------------------------------------------------
-- 1. Qué hay dentro, para quien trae el enlace (el secreto es el propio enlace, como en `enlace_entrada_ver`).
--    Sin nombres de nadie ni el punto de encuentro. Cuántos son, solo desde tres: «ya sois 1» no anima.
-- ---------------------------------------------------------------------------------------------
create function public.que_te_espera(p_token text)
returns table (logo_ruta text, gente int, salida text, salida_fecha timestamptz)
language sql stable security definer set search_path = '' as $$
  with el_club as (
    select c.id, c.logo_ruta
    from public.clubes c
    where length(p_token) = 64 and c.activo and c.id = coalesce(
      (select e.club_id from public.enlaces_entrada e where e.token = p_token and private.enlace_entrada_vigente(e)),
      (select i.club_id from public.invitaciones i where i.token = p_token and i.estado = 'pendiente' and i.caduca_en > now())
    )
  )
  select k.logo_ruta, case when g.n >= 3 then g.n end, s.titulo, s.fecha
  from el_club k
  cross join lateral (select count(*)::int as n from public.miembros m where m.club_id = k.id and m.activo) g
  left join lateral (
    select x.titulo, x.fecha from public.salidas x
    where x.club_id = k.id and x.estado = 'programada' and x.fecha > now()
    order by x.fecha limit 1
  ) s on true
$$;
revoke execute on function public.que_te_espera(text) from public;
grant execute on function public.que_te_espera(text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. Cuántas veces se ha abierto el enlace de ahora sin haber entrado con una cuenta. Sale del medidor de uso, que no
--    guarda quién es: son veces, no personas.
-- ---------------------------------------------------------------------------------------------
create function public.enlace_entrada_aperturas(p_club uuid)
returns int language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not private.puede('socios.gestionar', p_club) then
    raise exception 'Solo quien lleva a la gente abre, cambia o cierra el enlace de entrada.' using hint = 'JAU049';
  end if;
  return (
    select count(*)::int from public.metricas m join public.enlaces_entrada e on e.club_id = m.club_id
    where m.club_id = p_club and m.tipo = 'vista' and m.nombre = '/c/:club/entra/:id' and m.usuario_id is null
      and m.creado_en >= e.cambiado_en
  );
end
$$;
revoke execute on function public.enlace_entrada_aperturas(uuid) from public, anon;
grant execute on function public.enlace_entrada_aperturas(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 3. Clubes activos sin presidente dentro cuya invitación ha caducado, no existe o caduca en tres días.
-- ---------------------------------------------------------------------------------------------
create function public.admin_clubes_sin_nadie()
returns table (club_id uuid, nombre text, caduca_en timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select c.id, c.nombre, i.hasta
  from public.clubes c
  left join lateral (
    select max(x.caduca_en) as hasta from public.invitaciones x
    where x.club_id = c.id and x.rol = 'presidente' and x.estado = 'pendiente'
  ) i on true
  where c.activo
    and not exists (select 1 from public.miembros m where m.club_id = c.id and m.activo and m.rol = 'presidente')
    and (i.hasta is null or i.hasta < now() + interval '3 days')
  order by c.nombre;
end
$$;
revoke execute on function public.admin_clubes_sin_nadie() from public, anon;
grant execute on function public.admin_clubes_sin_nadie() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 4. La app, despierta de día. Tras 10-15 minutos sin nadie, la primera pantalla tarda unos 3 s (medido en pruebas el
--    22/12/2026; recién usada, 0,5 s), y quien abre un enlace de WhatsApp suele ser esa primera visita. La base pide
--    «Entrar» cada 4 minutos, de 7 a 24 h más o menos (el reloj de aquí va en UTC). Sin `avisos_url` (la dirección del
--    sitio que ya usan los avisos con la app cerrada) o si no es https, no hace nada: en el ordenador no llama a nadie.
-- ---------------------------------------------------------------------------------------------
create function private.despertar_app()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_sitio text;
begin
  select substring(s.decrypted_secret from '^https://[^/]+') into v_sitio from vault.decrypted_secrets s where s.name = 'avisos_url';
  if v_sitio is null then
    return null;
  end if;
  perform net.http_get(url := v_sitio || '/entrar', timeout_milliseconds := 8000);
  return v_sitio || '/entrar';
end
$$;
revoke execute on function private.despertar_app() from public, anon, authenticated;

select cron.schedule('jauria-despertar-app', '*/4 6-22 * * *', 'select private.despertar_app()');
