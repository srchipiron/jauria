-- Jauría · grupos moteros (no solo motoclubs) y peticiones de alta.
--
-- · `clubes.tipo`: `club` (motoclub con junta y cargos) o `grupo` (gente que queda para rodar, con su nombre y su logo
--   pero sin junta). En un grupo cualquier miembro puede proponer salidas (el socio tiene `salidas.proponer`) y la
--   app usa nombres más sencillos para los roles. Lo cambia quien administra el club.
-- · `peticiones_alta`: «Crea tu club o grupo» desde la portada de Jauría, sin cuenta. La administración las ve y,
--   si le parece, crea el club y manda la invitación de presidente como siempre.
--
-- Error nuevo (HINT):
--   JAU045  Demasiadas peticiones de alta pendientes.

alter table public.clubes add column tipo text not null default 'club' check (tipo in ('club', 'grupo'));
comment on column public.clubes.tipo is '`club`: motoclub con junta y cargos. `grupo`: gente que queda para rodar; cualquiera propone salidas.';
grant select (tipo) on public.clubes to anon;

-- Proponer salidas: crearlas y llevar las propias (editarlas, cancelarlas, pasar lista), y nada más. A diferencia de
-- `salidas.organizar`, no abre datos reservados de nadie (teléfonos, emergencia, ubicaciones) ni toca salidas ajenas.
insert into public.permisos (codigo, descripcion, orden) values ('salidas.proponer', 'Proponer salidas y llevar las propias', 45);

create policy "proponer" on public.salidas for insert to authenticated
  with check (club_id = any ((select private.clubes_con('salidas.proponer'))::uuid[]) and creado_por = (select auth.uid()));
create policy "llevar las mías" on public.salidas for update to authenticated
  using (creado_por = (select auth.uid()) and club_id = any ((select private.clubes_con('salidas.proponer'))::uuid[]))
  with check (creado_por = (select auth.uid()) and club_id = any ((select private.clubes_con('salidas.proponer'))::uuid[]));

-- Pasar lista: quien organiza salidas, o quien propuso esa salida.
create or replace function public.pasar_lista(p_salida uuid, p_fueron uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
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
  update public.asistencias a set fue = (a.usuario_id = any (coalesce(p_fueron, '{}'))) where a.salida_id = p_salida;
  select count(*) into v_fueron from public.asistencias a where a.salida_id = p_salida and a.fue;
  return v_fueron;
end
$$;

-- Reparto propio de los grupos: el miembro (rol socio) también propone salidas.
create function private.club_reparto_por_tipo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo = 'grupo' then
    insert into public.permisos_rol (club_id, rol, permiso) values (new.id, 'socio', 'salidas.proponer')
    on conflict do nothing;
  elsif tg_op = 'UPDATE' and old.tipo = 'grupo' then
    delete from public.permisos_rol where club_id = new.id and rol = 'socio' and permiso = 'salidas.proponer';
  end if;
  return new;
end
$$;
-- Después de `permisos_iniciales` (orden alfabético de disparadores).
create trigger zz_reparto_por_tipo after insert or update of tipo on public.clubes
  for each row execute function private.club_reparto_por_tipo();

-- La administración crea clubes y grupos.
drop function public.admin_crear_club(text, text, text, text, text, text);
create function public.admin_crear_club(p_slug text, p_nombre text, p_localidad text, p_provincia text, p_color text, p_presidente text,
                                        p_tipo text default 'club')
returns table (club_id uuid, token text)
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_club uuid;
  v_token text;
begin
  if exists (select 1 from public.clubes c where c.slug = lower(btrim(p_slug))) then
    raise exception 'Esa dirección ya la usa otro club. Elige otra.' using hint = 'JAU091';
  end if;
  insert into public.clubes (slug, nombre, localidad, provincia, color, tipo)
  values (lower(btrim(p_slug)), btrim(p_nombre), nullif(btrim(p_localidad), ''), nullif(btrim(p_provincia), ''),
          coalesce(nullif(btrim(p_color), ''), '#f97316'), case when p_tipo = 'grupo' then 'grupo' else 'club' end)
  returning id into v_club;
  insert into public.invitaciones (club_id, nombre, rol, cargo, creada_por)
  values (v_club, coalesce(nullif(btrim(p_presidente), ''), 'Presidente del club'), 'presidente',
          case when p_tipo = 'grupo' then null else 'Presidente' end, v_yo)
  returning invitaciones.token into v_token;
  perform private.anotar(v_yo, 'Crear club', jsonb_build_object('club', btrim(p_nombre), 'direccion', lower(btrim(p_slug)), 'tipo', p_tipo));
  return query select v_club, v_token;
end
$$;
revoke all on function public.admin_crear_club(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.admin_crear_club(text, text, text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Peticiones de alta
-- ---------------------------------------------------------------------------------------------
create table public.peticiones_alta (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'club' check (tipo in ('club', 'grupo')),
  nombre_club text not null check (btrim(nombre_club) <> '' and length(nombre_club) <= 80),
  localidad text check (length(localidad) <= 80),
  provincia text check (length(provincia) <= 80),
  miembros text check (length(miembros) <= 40),
  contacto_nombre text not null check (btrim(contacto_nombre) <> '' and length(contacto_nombre) <= 80),
  contacto_email text check (contacto_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(contacto_email) <= 160),
  contacto_telefono text check (length(contacto_telefono) <= 30),
  mensaje text check (length(mensaje) <= 1000),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'hecha', 'descartada')),
  creada_en timestamptz not null default now(),
  check (contacto_email is not null or contacto_telefono is not null)
);
comment on table public.peticiones_alta is '«Crea tu club o grupo» desde la portada. Solo la administración las lee.';

-- Freno contra el envío masivo: lo pone la base de datos, no la pantalla.
create function private.peticiones_alta_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.estado := 'pendiente';
  new.creada_en := now();
  if (select count(*) from public.peticiones_alta p where p.creada_en > now() - interval '1 hour') >= 20
     or (select count(*) from public.peticiones_alta p
         where p.estado = 'pendiente'
           and (lower(p.contacto_email) = lower(new.contacto_email) or p.contacto_telefono = new.contacto_telefono)) >= 2 then
    raise exception 'Ya tenemos tu petición. Te escribimos enseguida.' using hint = 'JAU045';
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert on public.peticiones_alta for each row execute function private.peticiones_alta_reglas();

alter table public.peticiones_alta enable row level security;
revoke all on public.peticiones_alta from anon, authenticated;
grant insert on public.peticiones_alta to anon, authenticated;
create policy "cualquiera la manda" on public.peticiones_alta for insert to anon, authenticated with check (true);

create function public.admin_peticiones_alta()
returns setof public.peticiones_alta language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return query select * from public.peticiones_alta p order by (p.estado = 'pendiente') desc, p.creada_en desc limit 200;
end
$$;
revoke all on function public.admin_peticiones_alta() from public, anon;
grant execute on function public.admin_peticiones_alta() to authenticated;

create function public.admin_cerrar_peticion(p_id uuid, p_estado text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  update public.peticiones_alta set estado = case when p_estado = 'hecha' then 'hecha' else 'descartada' end where id = p_id;
  perform private.anotar(v_yo, 'Cerrar petición de alta', jsonb_build_object('peticion', p_id, 'estado', p_estado));
end
$$;
revoke all on function public.admin_cerrar_peticion(uuid, text) from public, anon;
grant execute on function public.admin_cerrar_peticion(uuid, text) to authenticated;
