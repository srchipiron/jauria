-- Migración 142: «Crea tu club o grupo» a prueba de trolls (tras presentar Jauría en Forocoches).
--
-- 1. Nada se crea hasta confirmar el correo: la petición guarda una clave y el club nace solo cuando se toca el botón
--    del correo (`public.confirmar_alta`). Una petición sin confirmar caduca a las 48 horas.
-- 2. Un club o grupo creado así nace privado y «sin revisar»: no sale en la lista de clubes, ni en el mapa del sitio,
--    ni en las rutas abiertas. Quien lo lleva no puede hacerlo público ni darlo por revisado: solo la administración.
-- 3. Un nombre feo (palabrotas, insultos) no se crea solo: queda para la administración. Y no se puede poner luego.
-- 4. «Rechazar» (falso u ofensivo): la administración borra el club y veta los correos de quien lo pidió y de quien lo lleva (para
--    siempre) y la conexión desde la que se pidió (7 días: las de los móviles las comparte mucha gente).
-- 5. Por conexión (una huella cifrada de la IP, nunca la IP), como mucho 3 peticiones al día.

-- ---------------------------------------------------------------------------------------------
-- Columnas y tabla de vetados
-- ---------------------------------------------------------------------------------------------
alter table public.peticiones_alta
  add column clave text unique,
  add column confirmada_en timestamptz,
  add column club_id uuid references public.clubes (id) on delete set null;
create index peticiones_alta_club_id_idx on public.peticiones_alta (club_id);
alter table public.peticiones_alta add column ip_huella text check (ip_huella ~ '^[0-9a-f]{32}$');
create index peticiones_alta_ip_huella_idx on public.peticiones_alta (ip_huella, creada_en);
comment on column public.peticiones_alta.ip_huella is 'Huella cifrada de la conexión desde la que se pidió (no la IP): para el tope diario y el veto.';
comment on column public.peticiones_alta.clave is 'Secreto del enlace «Confirma tu correo»: lo pone la base de datos.';

alter table public.clubes add column revisado boolean not null default true;
comment on column public.clubes.revisado is 'false: creado desde «Crea tu club» y aún sin revisar. Se queda privado hasta que la administración lo dé por bueno.';

create table private.vetados (
  email text primary key check (email = lower(btrim(email))),
  motivo text,
  creado_en timestamptz not null default now()
);
comment on table private.vetados is 'Correos que no pueden pedir clubes («Rechazar» en la administración). Solo por funciones.';
revoke all on private.vetados from public, anon, authenticated;
grant all on private.vetados to service_role;

create table private.conexiones_vetadas (
  huella text primary key check (huella ~ '^[0-9a-f]{32}$'),
  hasta timestamptz not null,
  motivo text
);
comment on table private.conexiones_vetadas is 'Conexiones (huella cifrada de la IP) que no pueden pedir clubes hasta `hasta`. Solo por funciones.';
revoke all on private.conexiones_vetadas from public, anon, authenticated;
grant all on private.conexiones_vetadas to service_role;

-- ---------------------------------------------------------------------------------------------
-- Nombres feos
-- ---------------------------------------------------------------------------------------------
-- Pasa a minúsculas sin tildes y deshace los números por letras (p0ll4 → polla). Mira palabras sueltas y, sin
-- espacios, las más claras (para «P O L L A» o «hijo-puta»). Un falso aviso solo hace que lo revise una persona.
create function private.nombre_feo(p_nombre text)
returns boolean language sql immutable set search_path = '' as $$
  with t as (
    select translate(lower(coalesce(p_nombre, '')), 'áàäâéèëêíìïîóòöôúùüûñç0134578@$', 'aaaaeeeeiiiioooouuuuncoieastbas') as n
  )
  select n ~ ('(^|[^a-z])(pollas?|pollon|penes?|pichas?|coños?|conos?|chochos?|chuminos?|follar?|follad[oa]r?e?s?|follan?'
              || '|putas?|putos?|puteros?|zorras?|maricon(es)?|maricas?|mierdas?|cabron(es|a|as)?|gilipollas|subnormal(es)?'
              || '|retrasad[oa]s?|mongol(os|as)?|nazis?|hitler|jodid[oa]s?|joder|ojetes?|cipotes?|vergas?|nabos?|pajas?|pajero?s?'
              || '|culos?|tetas?|sexo|porno|orgia|corrida|semen|anal|violad[oa]r?e?s?|negrata|moro de mierda|sudaca)([^a-z]|$)')
      or regexp_replace(n, '[^a-z]', '', 'g') ~ '(pollagorda|hijoputa|hijodeputa|hijosdeputa|gilipollas|maricon|follamos|porno|hitler|nazi|cipote|chupamela|comepollas|tontopolla)'
  from t
$$;
revoke all on function private.nombre_feo(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Clubes: quien lo lleva no se salta la revisión ni pone un nombre feo
-- ---------------------------------------------------------------------------------------------
create function private.clubes_revision()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Fuera de la app (la administración vacía la sesión con `exigir_admin`, el alta va con la clave de servicio) no aplica.
  if (select auth.uid()) is null then
    return new;
  end if;
  if new.revisado is distinct from old.revisado then
    raise exception 'Eso lo cambia la administración de Jauría.' using hint = 'JAU051';
  end if;
  -- Sin revisar, se queda privado aunque se desmarque la casilla (sin error: se guarda lo demás).
  if not new.revisado then
    new.privado := true;
  end if;
  if new.nombre is distinct from old.nombre and private.nombre_feo(new.nombre) then
    raise exception 'Ese nombre no se puede poner. Si crees que es un error, escríbenos a hola@jauria.club.' using hint = 'JAU141';
  end if;
  return new;
end
$$;
create trigger a1_revision before update on public.clubes for each row execute function private.clubes_revision();

-- La casilla «Club privado» de la junta sabe si aún está sin revisar.
grant select (revisado) on public.clubes to anon;

-- ---------------------------------------------------------------------------------------------
-- Peticiones: clave, caducidad y vetados
-- ---------------------------------------------------------------------------------------------
create or replace function private.peticiones_alta_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.estado := 'pendiente';
  new.creada_en := now();
  new.clave := encode(extensions.gen_random_bytes(24), 'hex');
  new.confirmada_en := null;
  new.club_id := null;
  -- Un correo vetado recibe la misma respuesta que quien ya lo ha pedido: no se le dice que está vetado.
  if (new.contacto_email is not null and exists (select 1 from private.vetados v where v.email = lower(btrim(new.contacto_email))))
     or (new.ip_huella is not null and (
           exists (select 1 from private.conexiones_vetadas cv where cv.huella = new.ip_huella and cv.hasta > now())
           or (select count(*) from public.peticiones_alta p where p.ip_huella = new.ip_huella and p.creada_en > now() - interval '1 day') >= 3))
     or (select count(*) from public.peticiones_alta p where p.creada_en > now() - interval '1 hour') >= 60
     or (select count(*) from public.peticiones_alta p
         where p.creada_en > now() - interval '1 day' and p.estado <> 'descartada'
           and (lower(p.contacto_email) = lower(new.contacto_email) or p.contacto_telefono = new.contacto_telefono)) >= 3 then
    raise exception 'Ya tenemos tu petición. Mira tu correo, también en «Correo no deseado».' using hint = 'JAU045';
  end if;
  return new;
end
$$;

-- El alta crea el club privado y sin revisar, y apunta en la petición qué club salió de ella.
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
  insert into public.invitaciones (club_id, nombre, rol, cargo, creada_por)
  values (v_club, btrim(v_p.contacto_nombre), 'presidente', case when v_p.tipo = 'grupo' then null else 'Presidente' end, null)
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

-- ---------------------------------------------------------------------------------------------
-- Confirmar el correo (solo el servidor)
-- ---------------------------------------------------------------------------------------------
-- Devuelve `estado`:
--   'creado'  → se acaba de crear: `token` y `direccion` llevan a su invitación de presidente.
--   'ya'      → ya se creó antes (otro toque al enlace): igual, si la invitación sigue sin usar; si no, sin token.
--   'revisar' → nombre feo: queda para la administración.
-- JAU141 si el enlace no vale (no existe, caducado, descartada o vetado).
create function public.confirmar_alta(p_clave text, p_direccion text)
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
-- La administración: darlo por bueno o «Rechazar»
-- ---------------------------------------------------------------------------------------------
create function public.admin_revisar_club(p_club uuid, p_bueno boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_nombre text;
  v_vetados int := 0;
begin
  select c.nombre into v_nombre from public.clubes c where c.id = p_club;
  if v_nombre is null then
    raise exception 'Ese club no existe.' using hint = 'JAU090';
  end if;
  if p_bueno then
    -- Bueno: como cualquier club (público); su junta puede hacerlo privado si quiere.
    update public.clubes set revisado = true, privado = false where id = p_club;
  else
    insert into private.conexiones_vetadas (huella, hasta, motivo)
    select distinct p.ip_huella, now() + interval '7 days', 'Rechazado: ' || v_nombre
    from public.peticiones_alta p where p.club_id = p_club and p.ip_huella is not null
    on conflict (huella) do update set hasta = excluded.hasta, motivo = excluded.motivo;
    insert into private.vetados (email, motivo)
    select distinct lower(btrim(e.email)), 'Rechazado: ' || v_nombre
    from (
      select p.contacto_email as email from public.peticiones_alta p where p.club_id = p_club
      union all
      select u.email from public.miembros m join auth.users u on u.id = m.usuario_id
      where m.club_id = p_club and m.rol = 'presidente'
    ) e
    where e.email is not null
    on conflict (email) do nothing;
    get diagnostics v_vetados = row_count;
    -- Fuera entero (sus fotos las quita el servidor, que tiene la lista antes de borrar).
    delete from public.clubes where id = p_club;
  end if;
  perform private.anotar(v_yo, case when p_bueno then 'Club revisado: está bien' else 'Club rechazado: borrado y bloqueado' end,
    jsonb_build_object('club', v_nombre, 'correos_vetados', v_vetados));
end
$$;
revoke all on function public.admin_revisar_club(uuid, boolean) from public, anon;
grant execute on function public.admin_revisar_club(uuid, boolean) to authenticated;
