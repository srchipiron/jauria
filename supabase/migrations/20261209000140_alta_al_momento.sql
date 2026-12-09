-- Migración 140: «Crea tu club o grupo» da de alta al momento. Antes la petición esperaba a que la administración la
-- atendiera a mano; ahora, si deja email, la app crea el club (o grupo) y le manda su invitación de presidente en el
-- acto. La administración sigue recibiendo el aviso y puede desactivar los que sean de broma.

-- 1. Alta desde una petición (solo el servidor, con la clave de servicio). Busca una dirección libre a partir de la
--    que propone la app («moteros-del-cabo», «moteros-del-cabo-2»…), crea el club y la invitación de presidente, pone
--    el padrino si lo trae y da la petición por hecha.
create function public.alta_desde_peticion(p_peticion uuid, p_direccion text)
returns table (club_id uuid, token text, direccion text)
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.peticiones_alta;
  v_base text := left(trim(both '-' from regexp_replace(lower(coalesce(p_direccion, '')), '[^a-z0-9]+', '-', 'g')), 36);
  v_slug text;
  v_n int := 1;
  v_club uuid;
  v_token text;
  v_padrino uuid;
begin
  select * into v_p from public.peticiones_alta p where p.id = p_peticion for update;
  if v_p.id is null or v_p.estado <> 'pendiente' or v_p.contacto_email is null then
    raise exception 'Esa petición ya no se puede dar de alta.' using hint = 'JAU140';
  end if;
  if length(v_base) < 2 then
    v_base := case when v_p.tipo = 'grupo' then 'grupo' else 'club' end;
  end if;
  v_slug := v_base;
  while exists (select 1 from public.clubes c where c.slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  insert into public.clubes (slug, nombre, localidad, provincia, tipo)
  values (v_slug, btrim(v_p.nombre_club), nullif(btrim(v_p.localidad), ''), nullif(btrim(v_p.provincia), ''), v_p.tipo)
  returning id into v_club;
  insert into public.invitaciones (club_id, nombre, rol, cargo, creada_por)
  values (v_club, btrim(v_p.contacto_nombre), 'presidente', case when v_p.tipo = 'grupo' then null else 'Presidente' end, null)
  returning invitaciones.token into v_token;

  if v_p.padrino is not null then
    select c.id into v_padrino from public.clubes c where c.slug = v_p.padrino and c.activo and c.id <> v_club;
    if v_padrino is not null then
      update public.suscripciones set padrino_id = v_padrino, cambiada_en = now() where suscripciones.club_id = v_club and padrino_id is null;
    end if;
  end if;

  update public.peticiones_alta set estado = 'hecha' where id = v_p.id;
  perform private.anotar(null, 'Alta al momento', jsonb_build_object('club', btrim(v_p.nombre_club), 'direccion', v_slug, 'tipo', v_p.tipo));
  return query select v_club, v_token, v_slug;
end
$$;
revoke all on function public.alta_desde_peticion(uuid, text) from public, anon, authenticated;
grant execute on function public.alta_desde_peticion(uuid, text) to service_role;

-- 2. El freno, pensado para altas al momento: hasta 60 por hora entre todos (un anuncio en un foro trae muchas a la
--    vez) y, por email o teléfono, 3 al día, estén pendientes o ya dadas de alta (antes contaban solo las pendientes, y
--    con el alta al momento ninguna se queda pendiente).
create or replace function private.peticiones_alta_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.estado := 'pendiente';
  new.creada_en := now();
  if (select count(*) from public.peticiones_alta p where p.creada_en > now() - interval '1 hour') >= 60
     or (select count(*) from public.peticiones_alta p
         where p.creada_en > now() - interval '1 day' and p.estado <> 'descartada'
           and (lower(p.contacto_email) = lower(new.contacto_email) or p.contacto_telefono = new.contacto_telefono)) >= 3 then
    raise exception 'Ya tenemos tu petición. Mira tu correo, también en «Correo no deseado».' using hint = 'JAU045';
  end if;
  return new;
end
$$;
