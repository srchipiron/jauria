-- Jauría · encuestas, cuotas y carné digital.
--
-- · Encuestas: una pregunta con 2 a 8 opciones («¿Dónde comemos el domingo?»). Las crean quienes publican noticias
--   u organizan salidas (en un grupo, cualquiera); votan quienes ven lo privado del club, un voto (o varios, si la
--   encuesta lo admite) que se puede cambiar hasta que cierra. Cada uno ve su voto y el recuento, no el de otros.
-- · Cuotas: la junta (quien gestiona socios) pone las cuotas («Cuota 2027», 40 €) y apunta quién ha pagado. Cada socio
--   ve las suyas. No se cobra nada desde la app: es el cuaderno del tesorero.
-- · Carné digital: cada miembro tiene un enlace secreto (`miembros.carne_token`) que abre su carné con un QR. Quien lo
--   escanea ve nombre, foto, club, rol, desde cuándo y si está al día; sin teléfono ni nada más.
--
-- Errores nuevos (HINT):
--   JAU100  La encuesta está cerrada.
--   JAU101  Esa opción no existe en la encuesta.
--   JAU102  En esta encuesta solo se elige una opción.
--   JAU103  Solo votan los socios del club.

-- ---------------------------------------------------------------------------------------------
-- Encuestas
-- ---------------------------------------------------------------------------------------------
create table public.encuestas (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  pregunta text not null check (btrim(pregunta) <> '' and length(pregunta) <= 200),
  opciones text[] not null check (cardinality(opciones) between 2 and 8),
  varias boolean not null default false,
  cierra_en timestamptz,
  creada_por uuid default auth.uid() references public.perfiles (id) on delete set null,
  creada_en timestamptz not null default now()
);
comment on table public.encuestas is 'Encuestas del club. `opciones`: los textos; se vota por su posición (1, 2…). `varias`: se puede elegir más de una.';
create index encuestas_club_idx on public.encuestas (club_id, creada_en desc);

create function private.encuestas_reglas()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (new.club_id <> old.club_id or new.opciones <> old.opciones) then
    raise exception 'Una encuesta no cambia de club ni de opciones.' using hint = 'JAU010';
  end if;
  if exists (select 1 from unnest(new.opciones) o where btrim(o) = '' or length(o) > 80) then
    raise exception 'Cada opción tiene que tener texto (80 letras como mucho).' using hint = 'JAU101';
  end if;
  if tg_op = 'INSERT' then
    new.creada_en := now();
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert or update on public.encuestas for each row execute function private.encuestas_reglas();

alter table public.encuestas enable row level security;
revoke all on public.encuestas from anon, authenticated;
grant select, insert, update, delete on public.encuestas to authenticated;
create policy "la ven los socios" on public.encuestas for select to authenticated
  using (private.puede('privado.ver', club_id));
create policy "la crea quien publica u organiza" on public.encuestas for insert to authenticated
  with check (creada_por = (select auth.uid())
              and (private.puede('noticias.publicar', club_id) or private.puede('salidas.organizar', club_id)
                   or private.puede('salidas.proponer', club_id)));
create policy "la cierra quien la creó o la junta" on public.encuestas for update to authenticated
  using (creada_por = (select auth.uid()) or private.puede('socios.gestionar', club_id));
create policy "la borra quien la creó o la junta" on public.encuestas for delete to authenticated
  using (creada_por = (select auth.uid()) or private.puede('socios.gestionar', club_id));

create table public.encuesta_votos (
  encuesta_id uuid not null references public.encuestas (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  opcion int not null check (opcion >= 1),
  votado_en timestamptz not null default now(),
  primary key (encuesta_id, usuario_id, opcion)
);
alter table public.encuesta_votos enable row level security;
revoke all on public.encuesta_votos from anon, authenticated;
grant select on public.encuesta_votos to authenticated;
create policy "los míos" on public.encuesta_votos for select to authenticated using (usuario_id = (select auth.uid()));

-- Votar (o cambiar el voto). Una lista vacía retira el voto.
create function public.votar_encuesta(p_encuesta uuid, p_opciones int[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_e public.encuestas;
  v_yo uuid := (select auth.uid());
begin
  select * into v_e from public.encuestas e where e.id = p_encuesta;
  if v_e.id is null or v_yo is null or not private.puede('privado.ver', v_e.club_id) then
    raise exception 'Solo votan los socios del club.' using hint = 'JAU103';
  end if;
  if v_e.cierra_en is not null and v_e.cierra_en <= now() then
    raise exception 'La encuesta ya está cerrada.' using hint = 'JAU100';
  end if;
  if exists (select 1 from unnest(coalesce(p_opciones, '{}')) o where o < 1 or o > cardinality(v_e.opciones)) then
    raise exception 'Esa opción no existe en la encuesta.' using hint = 'JAU101';
  end if;
  if not v_e.varias and cardinality(coalesce(p_opciones, '{}')) > 1 then
    raise exception 'En esta encuesta solo se elige una opción.' using hint = 'JAU102';
  end if;
  delete from public.encuesta_votos v where v.encuesta_id = p_encuesta and v.usuario_id = v_yo;
  insert into public.encuesta_votos (encuesta_id, usuario_id, opcion)
  select p_encuesta, v_yo, o from (select distinct unnest(coalesce(p_opciones, '{}')) as o) d;
end
$$;
revoke all on function public.votar_encuesta(uuid, int[]) from public, anon;
grant execute on function public.votar_encuesta(uuid, int[]) to authenticated;

-- Recuento de una encuesta: votos por opción, si la he votado yo y cuántas personas han votado.
create function public.resultados_encuesta(p_encuesta uuid)
returns table (opcion int, votos int, mio boolean, votantes int)
language sql stable security definer set search_path = '' as $$
  with e as (
    select * from public.encuestas e where e.id = p_encuesta and private.puede('privado.ver', e.club_id)
  )
  select o.n::int,
         (select count(*) from public.encuesta_votos v where v.encuesta_id = e.id and v.opcion = o.n)::int,
         exists (select 1 from public.encuesta_votos v where v.encuesta_id = e.id and v.opcion = o.n and v.usuario_id = (select auth.uid())),
         (select count(distinct v.usuario_id) from public.encuesta_votos v where v.encuesta_id = e.id)::int
  from e, generate_series(1, cardinality(e.opciones)) o(n)
  order by o.n
$$;
revoke all on function public.resultados_encuesta(uuid) from public, anon;
grant execute on function public.resultados_encuesta(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Cuotas
-- ---------------------------------------------------------------------------------------------
create table public.cuotas (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  nombre text not null check (btrim(nombre) <> '' and length(nombre) <= 80),
  importe numeric(8, 2) not null check (importe >= 0),
  vence date,
  creada_en timestamptz not null default now()
);
comment on table public.cuotas is 'Cuotas del club (el cuaderno del tesorero). No se cobra desde la app.';
create index cuotas_club_idx on public.cuotas (club_id, creada_en desc);

alter table public.cuotas enable row level security;
revoke all on public.cuotas from anon, authenticated;
grant select, insert, update, delete on public.cuotas to authenticated;
create policy "las ven los del club" on public.cuotas for select to authenticated
  using (club_id = any (private.mis_clubes()) or private.puede('socios.gestionar', club_id));
create policy "las lleva la junta" on public.cuotas for all to authenticated
  using (private.puede('socios.gestionar', club_id)) with check (private.puede('socios.gestionar', club_id));

create table public.cuota_pagos (
  cuota_id uuid not null references public.cuotas (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  pagada_en timestamptz not null default now(),
  anotada_por uuid default auth.uid() references public.perfiles (id) on delete set null,
  primary key (cuota_id, usuario_id)
);
comment on table public.cuota_pagos is 'Quién ha pagado cada cuota. El club lo pone la base de datos.';
create index cuota_pagos_usuario_idx on public.cuota_pagos (usuario_id);

create function private.cuota_pagos_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select c.club_id into new.club_id from public.cuotas c where c.id = new.cuota_id;
  new.pagada_en := now();
  new.anotada_por := (select auth.uid());
  return new;
end
$$;
create trigger a0_reglas before insert on public.cuota_pagos for each row execute function private.cuota_pagos_reglas();

alter table public.cuota_pagos enable row level security;
revoke all on public.cuota_pagos from anon, authenticated;
grant select, insert, delete on public.cuota_pagos to authenticated;
create policy "los míos y, la junta, todos" on public.cuota_pagos for select to authenticated
  using (usuario_id = (select auth.uid()) or private.puede('socios.gestionar', club_id));
create policy "los apunta la junta" on public.cuota_pagos for insert to authenticated
  with check (private.puede('socios.gestionar', club_id)
              and exists (select 1 from public.miembros m where m.club_id = cuota_pagos.club_id and m.usuario_id = cuota_pagos.usuario_id));
create policy "los quita la junta" on public.cuota_pagos for delete to authenticated
  using (private.puede('socios.gestionar', club_id));

-- ---------------------------------------------------------------------------------------------
-- Carné digital
-- ---------------------------------------------------------------------------------------------
alter table public.miembros
  add column carne_token text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
create unique index miembros_carne_idx on public.miembros (carne_token);
comment on column public.miembros.carne_token is 'Enlace secreto del carné digital. Nadie lo lee de la tabla: cada uno pide el suyo con `mi_carne`.';
-- Lectura por columnas: todas menos el carné.
do $$
declare
  v_columnas text;
begin
  select string_agg(quote_ident(c.column_name), ', ') into v_columnas
  from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = 'miembros' and c.column_name <> 'carne_token';
  execute 'revoke select on public.miembros from authenticated';
  execute format('grant select (%s) on public.miembros to authenticated', v_columnas);
end
$$;

create function public.mi_carne(p_club uuid)
returns text language sql stable security definer set search_path = '' as $$
  select m.carne_token from public.miembros m
  where m.club_id = p_club and m.usuario_id = (select auth.uid()) and m.activo
$$;
revoke all on function public.mi_carne(uuid) from public, anon;
grant execute on function public.mi_carne(uuid) to authenticated;

-- Lo que enseña un carné a quien lo escanea (sin sesión). `al_dia`: no tiene cuotas vencidas sin pagar.
create function public.ver_carne(p_token text)
returns table (club_nombre text, club_slug text, club_color text, club_logo text, club_tipo text, nombre text, mote text,
               foto_ruta text, moto text, rol public.rol_club, cargo text, alta_en timestamptz, activo boolean, al_dia boolean)
language sql stable security definer set search_path = '' as $$
  select c.nombre, c.slug, c.color, c.logo_ruta, c.tipo, p.nombre, p.mote, p.foto_ruta, p.moto, m.rol, m.cargo, m.alta_en,
         m.activo and c.activo,
         not exists (select 1 from public.cuotas q
                     where q.club_id = c.id and q.vence is not null and q.vence < current_date
                       and not exists (select 1 from public.cuota_pagos pg where pg.cuota_id = q.id and pg.usuario_id = m.usuario_id))
  from public.miembros m
  join public.clubes c on c.id = m.club_id
  join public.perfiles p on p.id = m.usuario_id
  where length(p_token) = 64 and m.carne_token = p_token
$$;
revoke all on function public.ver_carne(text) from public;
grant execute on function public.ver_carne(text) to anon, authenticated;
