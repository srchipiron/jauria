-- Jauría · peticiones de alta repetidas (22/12/2026, pedido por el dueño tras Segomingueros: «que no pase más esto»).
--
-- Qué pasó: alguien pidió su grupo con un correo, no tocó el botón del correo, y media hora después lo volvió a pedir
-- con otro correo desde la misma conexión. El segundo lo confirmó y el grupo se creó solo («alta al momento»). El
-- primero se quedó «pendiente» en la administración y, al darlo de alta a mano, la dirección ya estaba cogida.
-- En el registro salía «Cuenta borrada» porque esa alta no la hace nadie de la administración.
--
-- 1. Al crearse un club o grupo desde una petición, las otras peticiones pendientes que son claramente la misma se
--    dan por hechas con ese club: mismo tipo y mismo nombre (sin mayúsculas, tildes ni signos), pedidas en los dos días
--    de alrededor, y además desde la misma conexión, con el mismo correo o con el mismo teléfono. Un grupo distinto que
--    se llame igual no cumple lo último y sigue pendiente.
-- 2. El enlace del correo de una de esas peticiones ya no lleva a una invitación que es de otro correo: lleva a entrar.
-- 3. «Alta al momento» guarda quién lo pidió y el registro lo enseña en lugar de «Cuenta borrada».

-- ---------------------------------------------------------------------------------------------
-- Nombre comparable: minúsculas, sin tildes ni signos
-- ---------------------------------------------------------------------------------------------
create function private.nombre_comparable(p_nombre text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(translate(lower(coalesce(p_nombre, '')), 'áàäâéèëêíìïîóòöôúùüûñç', 'aaaaeeeeiiiioooouuuunc'), '[^a-z0-9]', '', 'g')
$$;
revoke all on function private.nombre_comparable(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1. Cerrar las repetidas
-- ---------------------------------------------------------------------------------------------
create function private.cerrar_peticiones_repetidas(p_peticion uuid, p_club uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_p public.peticiones_alta;
  v_n int;
begin
  select * into v_p from public.peticiones_alta p where p.id = p_peticion;
  if v_p.id is null or p_club is null then
    return 0;
  end if;
  update public.peticiones_alta o set estado = 'hecha', club_id = p_club
  where o.estado = 'pendiente'
    and o.id <> v_p.id
    and o.tipo = v_p.tipo
    and private.nombre_comparable(o.nombre_club) = private.nombre_comparable(v_p.nombre_club)
    and private.nombre_comparable(v_p.nombre_club) <> ''
    and o.creada_en between v_p.creada_en - interval '48 hours' and v_p.creada_en + interval '48 hours'
    and (
      (o.ip_huella is not null and o.ip_huella = v_p.ip_huella)
      or (o.contacto_email is not null and lower(btrim(o.contacto_email)) = lower(btrim(v_p.contacto_email)))
      or (o.contacto_telefono is not null and o.contacto_telefono = v_p.contacto_telefono)
    );
  get diagnostics v_n = row_count;
  return v_n;
end
$$;
revoke all on function private.cerrar_peticiones_repetidas(uuid, uuid) from public, anon, authenticated;

-- El alta desde una petición (como en la 169, con sus direcciones reservadas) cierra además las repetidas y anota quién lo pidió.
create or replace function public.alta_desde_peticion(p_peticion uuid, p_direccion text)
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
  v_repetidas int;
begin
  select * into v_p from public.peticiones_alta p where p.id = p_peticion for update;
  if v_p.id is null or v_p.estado <> 'pendiente' or v_p.contacto_email is null then
    raise exception 'Esa petición ya no se puede dar de alta.' using hint = 'JAU140';
  end if;
  if length(v_base) < 2 then
    v_base := case when v_p.tipo = 'grupo' then 'grupo' else 'club' end;
  end if;
  if private.direccion_reservada(v_base) then
    v_base := v_p.tipo || '-' || v_base;
  end if;
  v_slug := v_base;
  while exists (select 1 from public.clubes c where c.slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  insert into public.clubes (slug, nombre, localidad, provincia, tipo, privado, revisado)
  values (v_slug, btrim(v_p.nombre_club), nullif(btrim(v_p.localidad), ''), nullif(btrim(v_p.provincia), ''), v_p.tipo, true, false)
  returning id into v_club;
  insert into public.invitaciones (club_id, nombre, email, rol, cargo, creada_por)
  values (v_club, btrim(v_p.contacto_nombre), lower(btrim(v_p.contacto_email)), 'presidente', case when v_p.tipo = 'grupo' then null else 'Presidente' end, null)
  returning invitaciones.token into v_token;

  if v_p.padrino is not null then
    select c.id into v_padrino from public.clubes c where c.slug = v_p.padrino and c.activo and c.id <> v_club;
    if v_padrino is not null then
      update public.suscripciones set padrino_id = v_padrino, cambiada_en = now() where suscripciones.club_id = v_club and padrino_id is null;
    end if;
  end if;

  update public.peticiones_alta set estado = 'hecha', club_id = v_club where id = v_p.id;
  v_repetidas := private.cerrar_peticiones_repetidas(v_p.id, v_club);
  perform private.anotar(null, 'Alta al momento', jsonb_build_object('club', btrim(v_p.nombre_club), 'direccion', v_slug, 'tipo', v_p.tipo,
    'pedido_por', btrim(v_p.contacto_nombre))
    || case when v_repetidas > 0 then jsonb_build_object('repetidas', v_repetidas || ' ' || case when v_repetidas = 1 then 'petición repetida cerrada' else 'peticiones repetidas cerradas' end) else '{}'::jsonb end);
  return query select v_club, v_token, v_slug;
end
$$;
revoke all on function public.alta_desde_peticion(uuid, text) from public, anon, authenticated;
grant execute on function public.alta_desde_peticion(uuid, text) to service_role;

-- Cuando la administración da de alta a mano una petición, también cierra las repetidas (la app la llama al terminar).
create function public.admin_cerrar_repetidas(p_peticion uuid, p_club uuid)
returns int language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return private.cerrar_peticiones_repetidas(p_peticion, p_club);
end
$$;
revoke all on function public.admin_cerrar_repetidas(uuid, uuid) from public, anon;
grant execute on function public.admin_cerrar_repetidas(uuid, uuid) to authenticated;

-- Las que ya se quedaron así (como la primera de Segomingueros en pruebas): se cierran ahora con su club.
select private.cerrar_peticiones_repetidas(p.id, p.club_id)
from public.peticiones_alta p
where p.estado = 'hecha' and p.club_id is not null;

-- ---------------------------------------------------------------------------------------------
-- 2. El enlace de una petición ya hecha solo da la invitación si es de su mismo correo
-- ---------------------------------------------------------------------------------------------
create or replace function public.confirmar_alta(p_clave text, p_direccion text)
returns table (estado text, club_id uuid, token text, direccion text, peticion_id uuid)
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.peticiones_alta;
  v_alta record;
begin
  select * into v_p from public.peticiones_alta p where p.clave = p_clave for update;
  if v_p.id is null or v_p.estado = 'descartada'
     or exists (select 1 from private.vetados v where v.email = lower(btrim(v_p.contacto_email))) then
    raise exception 'Este enlace ya no vale. Si quieres crear tu club o grupo, vuelve a pedirlo.' using hint = 'JAU141';
  end if;

  if v_p.estado = 'hecha' then
    return query
      select 'ya'::text, c.id, i.token, c.slug, v_p.id
      from public.clubes c
      left join public.invitaciones i
        on i.club_id = c.id and i.rol = 'presidente' and i.estado = 'pendiente' and i.caduca_en > now()
       and (i.email is null or i.email = lower(btrim(v_p.contacto_email)))
      where c.id = v_p.club_id and c.activo
      limit 1;
    if not found then
      raise exception 'Este enlace ya no vale. Si quieres crear tu club o grupo, vuelve a pedirlo.' using hint = 'JAU141';
    end if;
    return;
  end if;

  if v_p.creada_en < now() - interval '48 hours' then
    raise exception 'Este enlace ha caducado. Vuelve a pedir tu club o grupo: es un minuto.' using hint = 'JAU141';
  end if;

  if v_p.confirmada_en is null then
    update public.peticiones_alta set confirmada_en = now() where id = v_p.id;
  end if;
  if private.nombre_feo(v_p.nombre_club) or private.nombre_feo(v_p.contacto_nombre) then
    return query select 'revisar'::text, null::uuid, null::text, null::text, v_p.id;
    return;
  end if;

  select * into v_alta from public.alta_desde_peticion(v_p.id, p_direccion);
  return query select 'creado'::text, v_alta.club_id, v_alta.token, v_alta.direccion, v_p.id;
end
$$;
revoke all on function public.confirmar_alta(text, text) from public, anon, authenticated;
grant execute on function public.confirmar_alta(text, text) to service_role;

-- ---------------------------------------------------------------------------------------------
-- 3. Registro: quién pidió el alta al momento, en lugar de «Cuenta borrada»
-- ---------------------------------------------------------------------------------------------
-- Las anotadas antes de hoy: el nombre de quien lo pidió sale de su petición (por la dirección del club).
update private.registro_admin r
set detalle = r.detalle || jsonb_build_object('pedido_por', coalesce((
  select btrim(p.contacto_nombre)
  from public.peticiones_alta p join public.clubes c on c.id = p.club_id
  where c.slug = r.detalle ->> 'direccion' and p.confirmada_en is not null
  order by p.confirmada_en desc limit 1), 'quien lo pidió'))
where r.accion = 'Alta al momento' and r.usuario_id is null and not (r.detalle ? 'pedido_por');

create or replace function public.admin_registro()
returns table (creado_en timestamptz, quien text, accion text, detalle jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query
  select r.creado_en,
         coalesce(p.nombre, case when r.detalle ? 'pedido_por' then (r.detalle ->> 'pedido_por') || ' (lo pidió)' else 'Cuenta borrada' end),
         r.accion,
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
           from jsonb_each(r.detalle - 'pedido_por') k), '{}'::jsonb)
  from private.registro_admin r left join public.perfiles p on p.id = r.usuario_id
  order by r.creado_en desc
  limit 100;
end
$$;
