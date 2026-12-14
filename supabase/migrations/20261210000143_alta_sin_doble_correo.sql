-- Al crear un club o grupo desde «Crea tu club», quien lo pide ya ha confirmado su correo tocando el botón del correo
-- (migración 142). La invitación de presidente nacía sin correo y, al hacerse la cuenta, se le pedía confirmarlo otra
-- vez: le llegaban dos correos casi iguales. Ahora la invitación lleva su correo, así que la cuenta nace confirmada
-- (y la invitación solo vale para ese correo).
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
  perform private.anotar(null, 'Alta al momento', jsonb_build_object('club', btrim(v_p.nombre_club), 'direccion', v_slug, 'tipo', v_p.tipo));
  return query select v_club, v_token, v_slug;
end
$$;
revoke all on function public.alta_desde_peticion(uuid, text) from public, anon, authenticated;
grant execute on function public.alta_desde_peticion(uuid, text) to service_role;
