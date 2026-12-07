-- Jauría · peligros en la carretera (7/12/2026; punto 10 del estudio de moteros, encargado por Juanjo).
--
-- Un socio marca en el mapa un peligro que se ha encontrado: gravilla, obras, aceite, animales, un bache u otra cosa,
-- con una nota corta y, si quiere, una foto. Lo ven los del club (quien ve lo privado) en la pantalla de peligros, en
-- el mapa de las salidas y en el directo cuando la ruta pasa cerca.
--
-- - **Caduca solo:** 24, 48 (por defecto) o 72 horas. Pasado ese rato no lo ve nadie y se borra (la limpieza de la
--   app borra las que llevan foto y su fichero; las que no, un cron de aquí).
-- - **«Sigue ahí»** lo alarga (otra vez sus horas desde ahora; cada persona, una vez cada 12 horas) y **«Ya no está»**
--   lo quita cuando lo dicen dos personas (o al momento si lo dice quien lo puso).
-- - **Moderación:** se reporta con lo de siempre (`denuncias`, tipo nuevo `peligro`) y la junta (`socios.gestionar`)
--   lo retira. Como mucho 10 avisos por persona en 24 horas.
--
-- La foto va con el nombre de las de galería (`<club>/g.<socio>.<al azar>.webp`): así sirven las reglas de subida que
-- ya hay (la sube quien ve lo privado del club, con su cupo).
--
-- Errores nuevos (HINT):
--   JAU133  Demasiados avisos de peligro seguidos (10 en 24 horas)
--   JAU134  El aviso de peligro no está bien (qué es, dónde, nota de 140 letras, 24/48/72 h, foto tuya del club)
--   JAU135  Ese aviso de peligro ya no está (caducado, quitado o de otro club)

create table public.peligros (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  usuario_id uuid default auth.uid() references public.perfiles (id) on delete set null,
  tipo text not null check (tipo in ('gravilla', 'obras', 'aceite', 'animales', 'bache', 'otro')),
  nota text check (char_length(nota) <= 140),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  foto text unique,
  horas int not null default 48 check (horas in (24, 48, 72)),
  creado_en timestamptz not null default now(),
  caduca_en timestamptz not null default now() + interval '48 hours',
  sigue_en timestamptz,
  no_esta int not null default 0
);
comment on table public.peligros is 'Avisos de peligro en la carretera que ponen los socios en el mapa. Caducan solos (24-72 h).';
create index peligros_club_idx on public.peligros (club_id, caduca_en desc);
create index peligros_usuario_idx on public.peligros (usuario_id, creado_en desc);

-- Quién ha dicho «sigue ahí» o «ya no está» de cada aviso. Solo se escribe con `peligro_votar`.
create table public.peligro_votos (
  peligro_id uuid not null references public.peligros (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  sigue boolean not null,
  creado_en timestamptz not null default now(),
  primary key (peligro_id, usuario_id)
);
comment on table public.peligro_votos is '«Sigue ahí» o «Ya no está» de cada persona en cada aviso de peligro (solo por peligro_votar).';
create index peligro_votos_usuario_idx on public.peligro_votos (usuario_id);
create index peligro_votos_club_idx on public.peligro_votos (club_id);

-- ---------------------------------------------------------------------------------------------- Reglas
create function private.peligros_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
begin
  if tg_op = 'UPDATE' then
    if new.club_id <> old.club_id then
      raise exception 'Un aviso no pasa a otro club.' using hint = 'JAU010';
    end if;
    return new;
  end if;

  if v_yo is not null then
    new.usuario_id := v_yo;
  end if;
  new.nota := nullif(btrim(new.nota), '');
  new.creado_en := now();
  new.sigue_en := null;
  new.no_esta := 0;
  if new.tipo is null or new.tipo not in ('gravilla', 'obras', 'aceite', 'animales', 'bache', 'otro')
     or new.lat is null or new.lon is null or new.lat not between -90 and 90 or new.lon not between -180 and 180
     or char_length(coalesce(new.nota, '')) > 140 or new.horas is null or new.horas not in (24, 48, 72) then
    raise exception 'El aviso no está bien: elige qué hay, márcalo en el mapa y deja una nota corta (140 letras como mucho).'
      using hint = 'JAU134';
  end if;
  if new.foto is not null and not private.es_foto_de_galeria(new.foto, new.club_id, new.usuario_id) then
    raise exception 'La foto del aviso tiene que ser tuya y de este club.' using hint = 'JAU134';
  end if;
  new.caduca_en := now() + make_interval(hours => new.horas);
  if (select count(*) from public.peligros p
      where p.usuario_id = new.usuario_id and p.creado_en > now() - interval '24 hours') >= 10 then
    raise exception 'Ya has puesto 10 avisos de peligro hoy. Espera un poco para poner más.' using hint = 'JAU133';
  end if;
  return new;
end
$$;
revoke all on function private.peligros_reglas() from public;
create trigger a0_candado before insert on public.peligros
  for each row execute function private.candado_por_persona('usuario_id');
create trigger a_reglas before insert or update on public.peligros
  for each row execute function private.peligros_reglas();

-- ---------------------------------------------------------------------------------------------- Quién ve y toca qué
alter table public.peligros enable row level security;
alter table public.peligro_votos enable row level security;
grant select on public.peligros to authenticated;
grant insert (club_id, tipo, nota, lat, lon, foto, horas) on public.peligros to authenticated;
grant delete on public.peligros to authenticated;
grant select on public.peligro_votos to authenticated;

create policy "los ven los del club" on public.peligros for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]) or (select private.es_admin()));
create policy "los pone quien es del club" on public.peligros for insert to authenticated
  with check (usuario_id = (select auth.uid()) and club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "los quita quien lo puso o la junta" on public.peligros for delete to authenticated
  using (usuario_id = (select auth.uid()) or club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
         or (select private.es_admin()));
-- Cada uno ve solo lo que dijo él (para marcar el botón); el recuento va en `peligros.no_esta`.
create policy "los míos" on public.peligro_votos for select to authenticated
  using (usuario_id = (select auth.uid()));

-- Lo que la administración retira dentro de un club, anotado.
create trigger zz_registro_admin after insert or delete on public.peligros
  for each row execute function private.anotar_admin_en_club('aviso de peligro', 'socios.gestionar');

-- ---------------------------------------------------------------------------------------------- «Sigue ahí» / «Ya no está»
-- Devuelve qué ha pasado ('alargado', 'ya', 'anotado' o 'quitado') y, si se ha quitado, la foto que hay que borrar.
create function public.peligro_votar(p_peligro uuid, p_sigue boolean)
returns table (estado text, foto text)
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_p public.peligros;
  v_antes public.peligro_votos;
  v_no int;
begin
  select * into v_p from public.peligros p where p.id = p_peligro for update;
  if v_yo is null or v_p.id is null or v_p.caduca_en <= now() or p_sigue is null
     or not private.puede('privado.ver', v_p.club_id) then
    raise exception 'Ese aviso ya no está: ha caducado o lo han quitado.' using hint = 'JAU135';
  end if;

  -- Si lo dice quien lo puso, se quita al momento.
  if not p_sigue and v_p.usuario_id = v_yo then
    delete from public.peligros p where p.id = v_p.id;
    return query select 'quitado'::text, v_p.foto;
    return;
  end if;

  select * into v_antes from public.peligro_votos v where v.peligro_id = v_p.id and v.usuario_id = v_yo;

  if p_sigue then
    -- Cada persona lo alarga una vez cada 12 horas (si no, uno solo lo tendría puesto para siempre).
    if v_antes.sigue and v_antes.creado_en > now() - interval '12 hours' then
      return query select 'ya'::text, null::text;
      return;
    end if;
    insert into public.peligro_votos (peligro_id, usuario_id, club_id, sigue) values (v_p.id, v_yo, v_p.club_id, true)
      on conflict (peligro_id, usuario_id) do update set sigue = true, creado_en = now();
    v_no := (select count(*) from public.peligro_votos v where v.peligro_id = v_p.id and not v.sigue);
    update public.peligros p
      set caduca_en = greatest(p.caduca_en, now() + make_interval(hours => p.horas)), sigue_en = now(), no_esta = v_no
      where p.id = v_p.id;
    return query select 'alargado'::text, null::text;
    return;
  end if;

  insert into public.peligro_votos (peligro_id, usuario_id, club_id, sigue) values (v_p.id, v_yo, v_p.club_id, false)
    on conflict (peligro_id, usuario_id) do update set sigue = false, creado_en = now();
  v_no := (select count(*) from public.peligro_votos v where v.peligro_id = v_p.id and not v.sigue);
  if v_no >= 2 then
    delete from public.peligros p where p.id = v_p.id;
    return query select 'quitado'::text, v_p.foto;
    return;
  end if;
  update public.peligros p set no_esta = v_no where p.id = v_p.id;
  return query select 'anotado'::text, null::text;
end
$$;
revoke execute on function public.peligro_votar(uuid, boolean) from public, anon;
grant execute on function public.peligro_votar(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------------------------- Reportes
alter table public.denuncias drop constraint denuncias_tipo_check;
alter table public.denuncias add constraint denuncias_tipo_check
  check (tipo in ('mensaje', 'foto', 'perfil', 'salida', 'noticia', 'encuesta', 'peligro'));

-- ---------------------------------------------------------------------------------------------- Limpieza
-- Los caducados sin foto, a los dos días (los que llevan foto los borra la limpieza diaria de la app, con el fichero).
select cron.schedule('jauria-borrar-peligros', '40 3 * * *',
  $c$delete from public.peligros where caduca_en < now() - interval '2 days' and foto is null$c$);

-- ---------------------------------------------------------------------------------------------- Llévate tus datos
create or replace function public.mis_datos()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.mis_datos_base() || jsonb_build_object('antirrobo', coalesce((
    select jsonb_agg(jsonb_build_object('moto', m.nombre, 'bastidor', a.bastidor, 'color', a.color, 'senas', a.senas,
                                        'robada_en', a.robada_en, 'robada_donde', a.robada_donde, 'contacto', a.contacto))
    from public.motos_antirrobo a join public.motos m on m.id = a.moto_id
    where a.usuario_id = (select auth.uid())), '[]'::jsonb))
  || jsonb_build_object('peligros', coalesce((
    select jsonb_agg(jsonb_build_object('club', c.nombre, 'tipo', p.tipo, 'nota', p.nota, 'lat', p.lat, 'lon', p.lon,
                                        'foto', p.foto, 'creado_en', p.creado_en, 'caduca_en', p.caduca_en)
                     order by p.creado_en desc)
    from public.peligros p join public.clubes c on c.id = p.club_id
    where p.usuario_id = (select auth.uid())), '[]'::jsonb))
$$;
revoke execute on function public.mis_datos() from public, anon;
grant execute on function public.mis_datos() to authenticated;
