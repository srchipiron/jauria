-- Migración 119: los libros que pide la ley a un club que es asociación (Ley Orgánica 1/2002, art. 14): el libro de
-- socios (relación de asociados con su alta y su baja) y el libro de actas (compendio de los estudios, punto 13).
--
-- `libro_socios`: una fila por cada vez que alguien es socio del club (presidencia, junta, jefe de ruta o socio; los
-- aspirantes y los simpatizantes no son asociados). La lleva la base de datos sola desde `miembros`: se abre al entrar
-- o al pasar a socio y se cierra (baja) al irse, al quitarlo o al pasar a simpatizante. Se numera por orden. Si alguien
-- borra su cuenta, su fila se queda con el nombre (la asociación tiene que guardar esa relación) y sin enlace a nadie.
-- Solo en clubes, no en grupos; un grupo que pasa a club empieza su libro con quienes estén entonces.
--
-- `actas`: las actas de las asambleas y de las reuniones de la junta. Las escribe la junta (`socios.gestionar`) como
-- borrador; al aprobarla queda cerrada para siempre (no se cambia ni se borra: se corrige en otra acta). Las aprobadas
-- las ven los socios (`privado.ver`): es su derecho a consultar los libros (art. 21). Se numeran por orden en cada club.
--
-- Errores nuevos:
--   JAU127  Un acta aprobada no se cambia ni se borra.
--   JAU128  Como mucho 500 actas por club.

-- ---------------------------------------------------------------------------------------------- Libro de socios

create table public.libro_socios (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  numero integer not null,
  usuario_id uuid references public.perfiles (id) on delete set null,
  nombre text not null,
  rol public.rol_club not null,
  alta date not null,
  baja date,
  unique (club_id, numero)
);
comment on table public.libro_socios is 'Libro de socios del club (art. 14 de la Ley 1/2002): cada alta y su baja. Lo lleva la base de datos desde miembros.';
create index libro_socios_usuario_idx on public.libro_socios (usuario_id);
create unique index libro_socios_abierta on public.libro_socios (club_id, usuario_id) where baja is null and usuario_id is not null;

alter table public.libro_socios enable row level security;
revoke all on public.libro_socios from anon, authenticated;
grant select on public.libro_socios to authenticated;
create policy "lo ve la junta" on public.libro_socios for select to authenticated
  using (private.puede('socios.gestionar', club_id));

-- Pone al día la fila de una persona en el libro de su club según cómo está en `miembros`.
create function private.libro_socios_al_dia(p_club uuid, p_usuario uuid, p_se_va boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_m public.miembros;
  v_abierta public.libro_socios;
  v_hoy date := (now() at time zone 'Europe/Madrid')::date;
  v_es_socio boolean;
begin
  if not exists (select 1 from public.clubes c where c.id = p_club and c.tipo = 'club') then
    return;
  end if;
  select * into v_m from public.miembros m where m.club_id = p_club and m.usuario_id = p_usuario;
  v_es_socio := not p_se_va and v_m.usuario_id is not null and v_m.activo and v_m.rol not in ('aspirante', 'simpatizante');
  select * into v_abierta from public.libro_socios l where l.club_id = p_club and l.usuario_id = p_usuario and l.baja is null;

  if v_es_socio and v_abierta.id is null then
    -- Un candado por club para que dos altas a la vez no se lleven el mismo número.
    perform pg_advisory_xact_lock(hashtext('libro_socios:' || p_club::text));
    insert into public.libro_socios (club_id, numero, usuario_id, nombre, rol, alta)
    values (p_club, coalesce((select max(l.numero) from public.libro_socios l where l.club_id = p_club), 0) + 1, p_usuario,
            coalesce((select p.nombre from public.perfiles p where p.id = p_usuario), 'Sin nombre'), v_m.rol,
            least(v_hoy, (v_m.alta_en at time zone 'Europe/Madrid')::date));
  elsif v_es_socio then
    update public.libro_socios l
       set rol = v_m.rol, nombre = coalesce((select p.nombre from public.perfiles p where p.id = p_usuario), l.nombre)
     where l.id = v_abierta.id;
  elsif v_abierta.id is not null then
    update public.libro_socios l set baja = greatest(v_hoy, l.alta) where l.id = v_abierta.id;
  end if;
end
$$;
revoke execute on function private.libro_socios_al_dia(uuid, uuid, boolean) from public, anon, authenticated;

create function private.libro_socios_por_cambio()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'miembros' then
    perform private.libro_socios_al_dia(coalesce(new.club_id, old.club_id), coalesce(new.usuario_id, old.usuario_id), tg_op = 'DELETE');
  elsif tg_table_name = 'clubes' then
    perform private.libro_socios_al_dia(new.id, m.usuario_id) from public.miembros m where m.club_id = new.id;
  elsif tg_table_name = 'perfiles' then
    -- Quien cambia su nombre, cambia también en las filas abiertas.
    update public.libro_socios l set nombre = new.nombre where l.usuario_id = new.id and l.baja is null;
  end if;
  return null;
end
$$;
revoke execute on function private.libro_socios_por_cambio() from public, anon, authenticated;

create trigger zz_libro_socios after insert or update of rol, activo or delete on public.miembros
  for each row execute function private.libro_socios_por_cambio();
create trigger zz_libro_socios after update of tipo on public.clubes
  for each row when (new.tipo = 'club' and old.tipo is distinct from new.tipo) execute function private.libro_socios_por_cambio();
create trigger zz_libro_socios after update of nombre on public.perfiles
  for each row execute function private.libro_socios_por_cambio();

-- Quien borra su cuenta causa baja ese día (antes de que su fila pierda el enlace a la persona).
create function private.libro_socios_cuenta_borrada()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.libro_socios l set baja = greatest((now() at time zone 'Europe/Madrid')::date, l.alta)
  where l.usuario_id = old.id and l.baja is null;
  return old;
end
$$;
revoke execute on function private.libro_socios_cuenta_borrada() from public, anon, authenticated;
create trigger a_libro_socios before delete on public.perfiles
  for each row execute function private.libro_socios_cuenta_borrada();

-- El libro empieza con quienes ya son socios, por orden de alta.
do $$
declare
  v record;
begin
  for v in
    select m.club_id, m.usuario_id from public.miembros m join public.clubes c on c.id = m.club_id
    where c.tipo = 'club' and m.activo and m.rol not in ('aspirante', 'simpatizante')
    order by m.club_id, m.alta_en, m.usuario_id
  loop
    perform private.libro_socios_al_dia(v.club_id, v.usuario_id);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------------------------- Libro de actas

create table public.actas (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  numero integer not null,
  organo text not null check (organo in ('asamblea_ordinaria', 'asamblea_extraordinaria', 'junta_directiva')),
  fecha date not null,
  lugar text check (lugar is null or char_length(lugar) between 1 and 160),
  asistentes text check (asistentes is null or char_length(asistentes) <= 3000),
  orden_del_dia text check (orden_del_dia is null or char_length(orden_del_dia) <= 4000),
  acuerdos text not null check (char_length(btrim(acuerdos)) between 1 and 30000),
  aprobada boolean not null default false,
  aprobada_en timestamptz,
  creada_por uuid references public.perfiles (id) on delete set null default auth.uid(),
  creada_en timestamptz not null default now(),
  cambiada_en timestamptz not null default now(),
  unique (club_id, numero)
);
comment on table public.actas is 'Libro de actas del club (asambleas y junta). Borrador hasta que se aprueba; aprobada, no se toca. Los socios ven las aprobadas.';
create index actas_creada_por_idx on public.actas (creada_por);

create function private.actas_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.aprobada and exists (select 1 from public.clubes c where c.id = old.club_id) then
      raise exception 'Un acta aprobada no se cambia ni se borra: si hay algo que corregir, se hace en la siguiente.' using hint = 'JAU127';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    if old.aprobada then
      raise exception 'Un acta aprobada no se cambia ni se borra: si hay algo que corregir, se hace en la siguiente.' using hint = 'JAU127';
    end if;
    if new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    new.numero := old.numero;
    new.creada_por := old.creada_por;
    new.creada_en := old.creada_en;
  else
    perform pg_advisory_xact_lock(hashtext('actas:' || new.club_id::text));
    if (select count(*) from public.actas a where a.club_id = new.club_id) >= 500 then
      raise exception 'Como mucho 500 actas por club.' using hint = 'JAU128';
    end if;
    new.numero := coalesce((select max(a.numero) from public.actas a where a.club_id = new.club_id), 0) + 1;
    new.creada_por := (select auth.uid());
    new.creada_en := now();
  end if;
  new.aprobada_en := case when new.aprobada then now() end;
  new.cambiada_en := now();
  return new;
end
$$;
create trigger a0_reglas before insert or update or delete on public.actas
  for each row execute function private.actas_reglas();
create trigger zz_registro_admin after insert or update or delete on public.actas
  for each row execute function private.anotar_admin_en_club('acta', 'socios.gestionar');

alter table public.actas enable row level security;
revoke all on public.actas from anon, authenticated;
grant select, insert, update, delete on public.actas to authenticated;
create policy "las aprobadas, los socios; todas, la junta" on public.actas for select to authenticated
  using (private.puede('socios.gestionar', club_id) or (aprobada and private.puede('privado.ver', club_id)));
create policy "las escribe la junta" on public.actas for insert to authenticated
  with check (private.puede('socios.gestionar', club_id));
create policy "las cambia la junta" on public.actas for update to authenticated
  using (private.puede('socios.gestionar', club_id)) with check (private.puede('socios.gestionar', club_id));
create policy "las borra la junta" on public.actas for delete to authenticated
  using (private.puede('socios.gestionar', club_id));
